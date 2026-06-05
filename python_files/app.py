#!/usr/bin/env python3
# -*- coding: utf-8 -*-
from __future__ import annotations

from typing import Any, Optional
from flask import Flask, render_template, request, redirect, url_for, flash, send_from_directory, Response, stream_with_context, jsonify, has_request_context
from openai import OpenAI
import anthropic as anthropic_sdk
from models import StoryPreferences, ForeignWordsLevel, Perspective, StoryLength, StoryTone, FearLevel
from story_service import generate_story_sync, build_prompt, generate_story_image, generate_story_audio, generate_story_audio_incremental, generate_story_stream, generate_customized_story, build_customization_prompt, get_audio_duration_ms, build_sentence_timeline
from story_blueprints import get_all_blueprints, get_blueprint_by_id
from dotenv import load_dotenv
from pydantic import ValidationError
from config import get_config
from mobile_api_contracts import (
    MobileStoryGenerateRequest,
    infer_generation_origin,
    make_story_response,
    story_preferences_to_snapshot,
    to_story_preferences,
)
import os
import io
import threading
import json
import uuid
import re
import traceback
import shutil
import ssl
import glob
import base64
import urllib.request
import time
from datetime import datetime
from urllib.parse import urlparse

from PIL import Image

load_dotenv()
config = get_config()

app = Flask(__name__)
app.secret_key = config.secret_key

# Initialize OpenAI client (bounded HTTP timeout — see OPENAI_TIMEOUT_SEC)
client = OpenAI(timeout=config.openai_timeout_sec)

# Anthropic client for story text generation
anthropic_client = anthropic_sdk.Anthropic(api_key=config.anthropic_api_key)

# Create static/audio directory if it doesn't exist
os.makedirs("static/audio", exist_ok=True)
os.makedirs("static/images", exist_ok=True)
os.makedirs("static/stories", exist_ok=True)
os.makedirs("static/prompts", exist_ok=True)

# Audio generation configuration
AUDIO_INITIAL_CHUNKS = 10  # Start first audio after this many chunks
AUDIO_UPDATE_INTERVAL = 20  # Regenerate audio every N chunks
AUDIO_MIN_CHARS = 200  # Minimum characters before generating audio

# Background music configuration
BACKGROUND_MUSIC_FILE = "static/audio/1812_Overture.mp3"


def api_error(code, message, status_code=400, details=None, diagnostic_id=None):
    """JSON API error response. Types: str, str, int, Any, Optional[str]."""
    payload = {"error": {"code": code, "message": message}}
    if details is not None:
        payload["error"]["details"] = details
    if diagnostic_id:
        payload["error"]["diagnostic_id"] = diagnostic_id
    return jsonify(payload), status_code


def build_audio_url(audio_filename: Optional[str]) -> Optional[str]:
    if not audio_filename:
        return None
    return request.url_root.rstrip("/") + url_for("serve_audio", filename=audio_filename)


def build_image_url(image_filename: Optional[str]) -> Optional[str]:
    if not image_filename:
        return None
    return request.url_root.rstrip("/") + url_for("serve_image", filename=image_filename)


def build_story_text_url(text_filename: Optional[str]) -> Optional[str]:
    if not text_filename:
        return None
    return request.url_root.rstrip("/") + url_for("serve_story_text", filename=text_filename)


def _compress_and_resize_image(image_bytes: bytes, max_width: int = 1200, quality: int = 85) -> bytes:
    """Resize and compress image for story reader display."""
    img = Image.open(io.BytesIO(image_bytes))
    if img.mode in ("RGBA", "P"):
        img = img.convert("RGB")
    w, h = img.size
    if w > max_width:
        ratio = max_width / w
        new_h = int(h * ratio)
        img = img.resize((max_width, new_h), Image.Resampling.LANCZOS)
    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=quality, optimize=True)
    return buf.getvalue()


def _safe_image_extension(image_url: str) -> str:
    if image_url.startswith("data:image/"):
        media = image_url.split(";", 1)[0]
        ext = media.replace("data:image/", "").strip().lower()
        if ext == "jpeg":
            ext = "jpg"
        if ext in {"png", "jpg", "webp", "gif"}:
            return f".{ext}"
        return ".png"
    parsed = urlparse(image_url)
    ext = os.path.splitext(parsed.path)[1].lower()
    if ext not in {".png", ".jpg", ".jpeg", ".webp", ".gif"}:
        return ".png"
    return ext


def _make_static_stem(story_id: str) -> str:
    # Prefix with UTC timestamp so files are sortable and unique.
    return f"{datetime.utcnow().strftime('%Y%m%d-%H%M%S')}-{story_id}"


def persist_story_text(story_id: str, story_text: str, static_stem: Optional[str] = None) -> str:
    stem = static_stem or _make_static_stem(story_id)
    filename = f"{stem}.txt"
    filepath = os.path.join("static/stories", filename)
    with open(filepath, "w", encoding="utf-8") as f:
        f.write(story_text or "")
    return filename


def _story_prompt_path(story_id: str, static_stem: Optional[str] = None) -> str:
    stem = static_stem or _make_static_stem(story_id)
    return os.path.join("static/prompts", f"{stem}.json")


def persist_story_prompts(
    story_id: str,
    static_stem: Optional[str] = None,
    *,
    base_prompt: Optional[str] = None,
    image_prompt: Optional[str] = None,
) -> str:
    filepath = _story_prompt_path(story_id, static_stem=static_stem)
    payload: dict = {}
    if os.path.exists(filepath):
        try:
            with open(filepath, "r", encoding="utf-8") as f:
                payload = json.load(f)
        except Exception:
            payload = {}

    if base_prompt:
        payload["base_prompt"] = base_prompt
    if image_prompt:
        payload["image_prompt"] = image_prompt

    payload["story_id"] = story_id

    with open(filepath, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, indent=2)

    return os.path.basename(filepath)


def persist_story_image(story_id: str, image_url: str, static_stem: Optional[str] = None) -> str:
    stem = static_stem or _make_static_stem(story_id)
    filename = f"{stem}.jpg"
    filepath = os.path.join("static/images", filename)

    if image_url.startswith("data:image/"):
        try:
            encoded = image_url.split(",", 1)[1]
            image_bytes = base64.b64decode(encoded)
        except Exception as e:
            raise ValueError(f"Invalid base64 image payload: {e}")
    else:
        try:
            with urllib.request.urlopen(image_url, timeout=30) as resp:
                image_bytes = resp.read()
        except Exception:
            insecure_ctx = ssl._create_unverified_context()
            with urllib.request.urlopen(image_url, timeout=30, context=insecure_ctx) as resp:
                image_bytes = resp.read()

    compressed = _compress_and_resize_image(image_bytes)
    with open(filepath, "wb") as out:
        out.write(compressed)
    if not os.path.exists(filepath) or os.path.getsize(filepath) == 0:
        raise ValueError("Saved image file is missing or empty")
    return filename


def _find_story_record_path(story_id: str) -> Optional[str]:
    legacy = os.path.join("static/stories", f"{story_id}.json")
    if os.path.exists(legacy):
        return legacy

    matches = glob.glob(os.path.join("static/stories", f"*-{story_id}.json"))
    if not matches:
        return None
    matches.sort(key=lambda p: os.path.getmtime(p), reverse=True)
    return matches[0]


def persist_story_record(record: dict) -> None:
    story_id = record.get("story_id")
    if not story_id:
        raise ValueError("Missing story_id for story record")

    existing = load_story_record(story_id)
    static_stem = (
        record.get("static_file_stem")
        or (existing or {}).get("static_file_stem")
        or _make_static_stem(story_id)
    )
    record["static_file_stem"] = static_stem
    filepath = os.path.join("static/stories", f"{static_stem}.json")

    with open(filepath, "w", encoding="utf-8") as f:
        json.dump(record, f, ensure_ascii=False, indent=2)


def load_story_record(story_id: str) -> Optional[dict]:
    filepath = _find_story_record_path(story_id)
    if not filepath:
        return None
    with open(filepath, "r", encoding="utf-8") as f:
        return json.load(f)


def update_story_record(story_id: str, updates: dict) -> Optional[dict]:
    existing = load_story_record(story_id)
    if not existing:
        return None
    existing.update(updates)
    persist_story_record(existing)
    return existing


def _build_story_response_from_record(record: dict) -> dict:
    response = dict(record)
    image_filename = response.get("cover_image_filename")
    image_remote_url = response.get("cover_image_remote_url")
    audio_filename = response.get("audio_filename")
    text_filename = response.get("story_text_filename")

    response["cover_image_url"] = (
        build_image_url(image_filename) if image_filename else image_remote_url
    )
    response["audio_url"] = build_audio_url(audio_filename) if audio_filename else None
    response["story_text_url"] = build_story_text_url(text_filename) if text_filename else None

    response.pop("cover_image_filename", None)
    response.pop("audio_filename", None)
    response.pop("story_text_filename", None)
    response.pop("cover_image_remote_url", None)
    return response


def _collect_all_story_records() -> list[dict]:
    """Load all persisted story JSON files under static/stories; newest file per story_id wins."""
    by_id: dict[str, tuple[float, dict]] = {}
    pattern = os.path.join("static", "stories", "*.json")
    for filepath in glob.glob(pattern):
        try:
            mtime = os.path.getmtime(filepath)
            with open(filepath, "r", encoding="utf-8") as f:
                data = json.load(f)
        except (OSError, json.JSONDecodeError, TypeError, ValueError):
            continue
        if not isinstance(data, dict):
            continue
        sid = data.get("story_id")
        if not sid or not data.get("story_text"):
            continue
        prev = by_id.get(sid)
        if prev is None or mtime >= prev[0]:
            by_id[sid] = (mtime, data)
    return [by_id[k][1] for k in by_id]


def _generate_media_assets_async(
    story_id: str,
    story_text: str,
    preferences: StoryPreferences,
    diagnostic_id: str,
    static_stem: str,
    *,
    include_narration: bool = True,
):
    local_client = OpenAI(timeout=config.openai_timeout_sec)
    updates: dict = {}
    has_image = False
    has_audio = False

    image_started_at = time.time()
    image_started_at_iso = _now_iso_utc()
    log_diagnostic(
        diagnostic_id,
        "image_generate_started_async",
        extra={"story_id": story_id, "started_at": image_started_at_iso},
    )
    try:
        image_result = generate_story_image(
            story_text,
            preferences,
            client=local_client,
            model=config.image_model,
            image_size=config.image_size,
            image_quality=config.image_quality,
            image_style=preferences.image_style,
        )
        image_url = image_result[0]
        image_prompt = image_result[1] if len(image_result) > 1 else None
        updates["cover_image_remote_url"] = image_url
        has_image = True
        if image_prompt:
            try:
                persist_story_prompts(story_id, static_stem=static_stem, image_prompt=image_prompt)
            except Exception as e:
                log_diagnostic(diagnostic_id, "image_prompt_persist_failed_async", level="warn", exc=e)
        try:
            image_filename = persist_story_image(story_id, image_url, static_stem=static_stem)
            updates["cover_image_filename"] = image_filename
        except Exception as e:
            updates["image_error"] = str(e)
            log_diagnostic(diagnostic_id, "image_persist_failed_async", level="warn", exc=e)
        log_diagnostic(
            diagnostic_id,
            "image_generate_completed_async",
            extra={
                "story_id": story_id,
                "started_at": image_started_at_iso,
                "duration_ms": _elapsed_ms(image_started_at),
                "has_image": has_image,
            },
        )
    except Exception as e:
        updates["image_error"] = str(e)
        log_diagnostic(diagnostic_id, "image_generate_failed_async", level="warn", exc=e)
        log_diagnostic(
            diagnostic_id,
            "image_generate_completed_async",
            level="warn",
            extra={
                "story_id": story_id,
                "started_at": image_started_at_iso,
                "duration_ms": _elapsed_ms(image_started_at),
                "has_image": has_image,
            },
        )

    # Persist image result immediately so StoryReader can show it
    # while audio is still processing.
    if updates:
        update_story_record(story_id, updates)

    if config.enable_audio and include_narration:
        audio_started_at = time.time()
        audio_started_at_iso = _now_iso_utc()
        log_diagnostic(
            diagnostic_id,
            "audio_generate_started_async",
            extra={"story_id": story_id, "started_at": audio_started_at_iso},
        )
        try:
            audio_filename = f"{static_stem}.mp3"
            generate_story_audio_incremental(
                story_text,
                audio_filename,
                client=local_client,
            )
            updates["audio_filename"] = audio_filename
            has_audio = True

            audio_filepath = os.path.join("static/audio", audio_filename)
            dur_ms = get_audio_duration_ms(audio_filepath)
            if dur_ms and dur_ms > 0:
                timeline = build_sentence_timeline(story_text, dur_ms)
                updates["audio_timeline"] = timeline
                updates["audio_duration_ms"] = dur_ms
                print(f"[timeline] Built {len(timeline)} sentence entries for {dur_ms}ms audio")
            else:
                print(f"[timeline] Could not determine audio duration for {audio_filepath}")
            log_diagnostic(
                diagnostic_id,
                "audio_generate_completed_async",
                extra={
                    "story_id": story_id,
                    "started_at": audio_started_at_iso,
                    "duration_ms": _elapsed_ms(audio_started_at),
                    "has_audio": has_audio,
                },
            )
        except Exception as e:
            updates["audio_error"] = str(e)
            print(f"[audio] Ses oluşturma başarısız: {e}")
            log_diagnostic(diagnostic_id, "audio_generate_failed_async", level="warn", exc=e)
            log_diagnostic(
                diagnostic_id,
                "audio_generate_completed_async",
                level="warn",
                extra={
                    "story_id": story_id,
                    "started_at": audio_started_at_iso,
                    "duration_ms": _elapsed_ms(audio_started_at),
                    "has_audio": has_audio,
                },
            )
    else:
        updates["audio_skipped"] = True

    if has_image and has_audio:
        updates["media_status"] = "ready"
    elif has_image or has_audio:
        updates["media_status"] = "partial"
    else:
        updates["media_status"] = "failed"

    update_story_record(story_id, updates)
    log_diagnostic(
        diagnostic_id,
        "async_media_complete",
        extra={"story_id": story_id, "has_image": has_image, "has_audio": has_audio},
    )


def _redact_sensitive(text: str) -> str:
    if not text:
        return text
    # Redact probable OpenAI-style keys and generic bearer fragments.
    text = re.sub(r"sk-[A-Za-z0-9_\-]+", "sk-***REDACTED***", text)
    text = re.sub(r"Bearer\s+[A-Za-z0-9._\-]+", "Bearer ***REDACTED***", text, flags=re.IGNORECASE)
    return text


def _now_iso_utc() -> str:
    return datetime.utcnow().isoformat(timespec="milliseconds") + "Z"


def _elapsed_ms(start_ts: float) -> int:
    return int((time.time() - start_ts) * 1000)


def log_diagnostic(diagnostic_id: str, stage: str, *, level: str = "info", exc: Optional[Exception] = None, extra: Optional[dict] = None):
    if not config.safe_diagnostics:
        return
    if has_request_context():
        path = request.path
        method = request.method
    else:
        path = None
        method = None
    payload = {
        "diagnostic_id": diagnostic_id,
        "stage": stage,
        "level": level,
        "path": path,
        "method": method,
    }
    if extra:
        payload["extra"] = extra
    if exc is not None:
        payload["error_type"] = exc.__class__.__name__
        payload["error_message"] = _redact_sensitive(str(exc))
        payload["traceback"] = _redact_sensitive("".join(traceback.format_exception(type(exc), exc, exc.__traceback__)))
    print(json.dumps(payload, ensure_ascii=False))


def _log_generate_exception(
    diagnostic_id: str,
    stage: str,
    exc: BaseException,
    *,
    route_label: str = "[api/v1/stories/generate]",
    validation_errors: Optional[list[Any]] = None,
) -> None:
    """
    Always print failures to the server console (not gated by APP_SAFE_DIAGNOSTICS).
    Use this so story generation errors are visible during local dev when diagnostics are off.
    """
    print(
        f"{route_label} FAILED diagnostic_id={diagnostic_id} stage={stage} "
        f"{exc.__class__.__name__}: {exc}",
        flush=True,
    )
    if validation_errors:
        print(f"{route_label} validation_errors={json.dumps(validation_errors, ensure_ascii=False)}", flush=True)
    traceback.print_exception(type(exc), exc, exc.__traceback__)


@app.route("/")
def index():
    """Display the story preferences form with choice screen."""
    return render_template("form.html", background_music_file=BACKGROUND_MUSIC_FILE)


@app.route("/customize")
def customize():
    """Display the fairy tale selection page."""
    blueprints = get_all_blueprints()
    if not blueprints:
        flash("Henüz masal şablonu eklenmemiş. Lütfen daha sonra tekrar deneyin.", "error")
        return redirect(url_for("index"))
    return render_template("select_tale.html", tales=blueprints)


@app.route("/customize/<tale_id>")
def customize_tale(tale_id):
    """Display the customization form for a selected fairy tale."""
    blueprint = get_blueprint_by_id(tale_id)
    if not blueprint:
        flash(f"Masal bulunamadı: {tale_id}", "error")
        return redirect(url_for("customize"))
    return render_template("customize_form.html", tale=blueprint)


@app.route("/generate-custom", methods=["POST"])
def generate_custom():
    """Generate a customized story from a fairy tale blueprint."""
    try:
        # Parse form data
        tale_id, preferences = _parse_customization_form_data(request.form)
        
        if not tale_id:
            flash("Masal seçimi bulunamadı", "error")
            return redirect(url_for("customize"))
        
        # Validate required fields
        if not preferences.main_purpose:
            flash("Ana amaç gereklidir", "error")
            return redirect(url_for("customize_tale", tale_id=tale_id))
        if not preferences.foreign_words:
            flash("Yabancı kelime tercihi gereklidir", "error")
            return redirect(url_for("customize_tale", tale_id=tale_id))
        if not preferences.perspective:
            flash("Bakış açısı gereklidir", "error")
            return redirect(url_for("customize_tale", tale_id=tale_id))
        if not preferences.length:
            flash("Hikaye uzunluğu gereklidir", "error")
            return redirect(url_for("customize_tale", tale_id=tale_id))
        if not preferences.tone:
            flash("Hikaye tonu gereklidir", "error")
            return redirect(url_for("customize_tale", tale_id=tale_id))
        if not preferences.fear_level:
            flash("Korku seviyesi gereklidir", "error")
            return redirect(url_for("customize_tale", tale_id=tale_id))
        
        # Get blueprint
        blueprint = get_blueprint_by_id(tale_id)
        if not blueprint:
            flash(f"Masal bulunamadı: {tale_id}", "error")
            return redirect(url_for("customize"))
        
        # Generate story
        gen_result = generate_customized_story(tale_id, preferences, client=anthropic_client, model=config.anthropic_story_model)
        story = gen_result.story_text
        base_prompt = build_customization_prompt(blueprint, preferences)
        
        # Generate image based on the story
        image_url = None
        image_prompt = None
        try:
            result = generate_story_image(
                story,
                preferences,
                client=client,
                model=config.image_model,
                image_size=config.image_size,
                image_quality=config.image_quality,
                image_style=preferences.image_style,
            )
            image_url = result[0]
            image_prompt = result[1]
        except Exception as e:
            print(f"Görsel oluşturma başarısız: {str(e)}")
        
        story_id = str(uuid.uuid4())
        static_stem = _make_static_stem(story_id)

        # Generate audio from story text
        audio_filename = None
        if config.enable_audio:
            try:
                audio_filename = generate_story_audio(story, client=client, filename=f"{static_stem}.mp3")
            except Exception as e:
                print(f"Ses oluşturma başarısız: {str(e)}")
        
        # Render story page
        return render_template(
            "story.html",
            story=story,
            preferences=preferences,
            base_prompt=base_prompt,
            image_url=image_url,
            image_prompt=image_prompt,
            audio_filename=audio_filename,
        )
        
    except ValueError as e:
        flash(f"Geçersiz giriş: {str(e)}", "error")
        return redirect(url_for("customize"))
    except Exception as e:
        flash(f"Hikaye oluşturulurken hata: {str(e)}", "error")
        return redirect(url_for("customize"))


@app.route("/audio/<filename>")
def serve_audio(filename):
    """Serve audio files from the static/audio directory."""
    return send_from_directory("static/audio", filename)


@app.route("/images/<filename>")
def serve_image(filename):
    """Serve generated image files from static/images."""
    return send_from_directory("static/images", filename)


@app.route("/story-text/<filename>")
def serve_story_text(filename):
    """Serve generated story text files from static/stories."""
    return send_from_directory("static/stories", filename)


@app.route("/api/v1/stories/generate", methods=["POST"])
def generate_story_api():
    """Mobile JSON API for story generation with async media generation."""
    diagnostic_id = str(uuid.uuid4())[:8]
    stage = "request_parse"
    try:
        payload = request.get_json(silent=True) or {}
        log_diagnostic(diagnostic_id, stage, extra={"payload_keys": sorted(list(payload.keys())) if isinstance(payload, dict) else []})

        req_model = MobileStoryGenerateRequest.parse_obj(payload)
        stage = "map_preferences"
        preferences = to_story_preferences(req_model)

        stage = "prompt_build"
        base_prompt = build_prompt(preferences)

        stage = "story_generate"
        story_started_at = time.time()
        story_started_at_iso = _now_iso_utc()
        log_diagnostic(
            diagnostic_id,
            "story_generate_started",
            extra={"started_at": story_started_at_iso},
        )
        gen_result = generate_story_sync(
            preferences,
            client=anthropic_client,
            model=config.anthropic_story_model,
        )
        story_text = gen_result.story_text
        story_title = gen_result.title
        log_diagnostic(
            diagnostic_id,
            stage,
            extra={
                "story_chars": len(story_text or ""),
                "started_at": story_started_at_iso,
                "duration_ms": _elapsed_ms(story_started_at),
            },
        )

        stage = "response_build"
        response_payload = make_story_response(
            story_text=story_text,
            title=story_title,
            cover_image_url=None,
            audio_url=None,
            profile_id=req_model.profile_id,
            generation_origin=infer_generation_origin(req_model.goals.main_goal),
        )
        response_payload["preference_snapshot"] = story_preferences_to_snapshot(preferences)
        response_payload["diagnostic_id"] = diagnostic_id
        stage = "asset_persist"
        story_id = response_payload.get("story_id")
        if story_id:
            static_stem = _make_static_stem(story_id)
            response_payload["static_file_stem"] = static_stem
            try:
                text_filename = persist_story_text(story_id, story_text, static_stem=static_stem)
                response_payload["story_text_url"] = build_story_text_url(text_filename)
                response_payload["story_text_filename"] = text_filename
            except Exception as e:
                log_diagnostic(diagnostic_id, "story_text_persist_failed", level="warn", exc=e)
            try:
                prompt_filename = persist_story_prompts(
                    story_id,
                    static_stem=static_stem,
                    base_prompt=base_prompt,
                )
                response_payload["prompt_filename"] = prompt_filename
            except Exception as e:
                log_diagnostic(diagnostic_id, "prompt_persist_failed", level="warn", exc=e)

            response_payload["media_status"] = "processing"
            response_payload["cover_image_filename"] = None
            response_payload["audio_filename"] = None
            persist_story_record(response_payload)

            threading.Thread(
                target=_generate_media_assets_async,
                args=(story_id, story_text, preferences, diagnostic_id, static_stem),
                kwargs={"include_narration": bool(req_model.preferences.include_narration)},
                daemon=True,
            ).start()

        log_diagnostic(
            diagnostic_id,
            "complete",
            extra={
                "has_image": False,
                "has_audio": False,
                "media_status": response_payload.get("media_status"),
                "story_id": response_payload.get("story_id"),
            },
        )
        return jsonify(response_payload), 200

    except ValidationError as e:
        log_diagnostic(diagnostic_id, "validation_failed", level="warn", exc=e)
        _log_generate_exception(diagnostic_id, stage, e, validation_errors=e.errors())
        return api_error(
            "invalid_request",
            "Request payload validation failed.",
            422,
            {"stage": stage, "errors": e.errors()},
            diagnostic_id=diagnostic_id,
        )
    except ValueError as e:
        log_diagnostic(diagnostic_id, "value_error", level="warn", exc=e)
        _log_generate_exception(diagnostic_id, stage, e)
        return api_error(
            "invalid_request",
            str(e),
            400,
            {"stage": stage, "error_type": e.__class__.__name__},
            diagnostic_id=diagnostic_id,
        )
    except Exception as e:
        log_diagnostic(diagnostic_id, "generation_failed", level="error", exc=e)
        _log_generate_exception(diagnostic_id, stage, e)
        return api_error(
            "generation_failed",
            "Story generation failed.",
            500,
            {"stage": stage, "error_type": e.__class__.__name__},
            diagnostic_id=diagnostic_id,
        )


@app.route("/api/v1/stories", methods=["GET"])
def list_stories_api():
    """List generated stories from persisted JSON records (mobile library)."""
    profile_id = request.args.get("profile_id") or None
    if profile_id == "":
        profile_id = None
    is_favorite_raw = request.args.get("is_favorite")
    try:
        limit = max(1, min(100, int(request.args.get("limit", 20))))
    except (TypeError, ValueError):
        limit = 20
    try:
        offset = max(0, int(request.args.get("offset", 0)))
    except (TypeError, ValueError):
        offset = 0

    records = _collect_all_story_records()
    if profile_id is not None:
        records = [r for r in records if (r.get("profile_id") or "") == profile_id]
    if is_favorite_raw is not None:
        want_fav = str(is_favorite_raw).lower() in ("1", "true", "yes")
        records = [r for r in records if bool(r.get("is_favorite")) == want_fav]

    records.sort(key=lambda r: (r.get("created_at") or ""), reverse=True)
    total = len(records)
    page = records[offset : offset + limit]
    stories = [_build_story_response_from_record(dict(r)) for r in page]
    return (
        jsonify(
            {
                "stories": stories,
                "total": total,
                "limit": limit,
                "offset": offset,
            }
        ),
        200,
    )


@app.route("/api/v1/stories/<story_id>", methods=["GET"])
def get_story_api(story_id):
    """Get a generated story and latest media URLs by story id."""
    record = load_story_record(story_id)
    if not record:
        return api_error("not_found", "Story not found.", 404)
    return jsonify(_build_story_response_from_record(record)), 200


@app.route("/api/v1/stories/<story_id>/favorite", methods=["POST"])
def toggle_story_favorite_api(story_id: str):
    """Toggle is_favorite on the persisted JSON record (mobile library)."""
    record = load_story_record(story_id)
    if not record:
        return api_error("not_found", "Story not found.", 404)
    next_fav = not bool(record.get("is_favorite"))
    updated = update_story_record(story_id, {"is_favorite": next_fav})
    if not updated:
        return api_error("not_found", "Story not found.", 404)
    return jsonify({"story_id": story_id, "is_favorite": bool(updated.get("is_favorite"))}), 200


@app.route("/api/v1/stories/generate-stream", methods=["POST"])
def generate_story_api_stream():
    """Mobile SSE API for incremental story generation."""
    diagnostic_id = str(uuid.uuid4())[:8]
    payload = request.get_json(silent=True) or {}
    try:
        req_model = MobileStoryGenerateRequest.parse_obj(payload)
        preferences = to_story_preferences(req_model)
    except ValidationError as e:
        log_diagnostic(diagnostic_id, "stream_validation_failed", level="warn", exc=e)
        _log_generate_exception(
            diagnostic_id,
            "request_parse",
            e,
            route_label="[api/v1/stories/generate-stream]",
            validation_errors=e.errors(),
        )
        return api_error("invalid_request", "Request payload validation failed.", 422, e.errors(), diagnostic_id=diagnostic_id)
    except ValueError as e:
        log_diagnostic(diagnostic_id, "stream_value_error", level="warn", exc=e)
        _log_generate_exception(diagnostic_id, "request_parse", e, route_label="[api/v1/stories/generate-stream]")
        return api_error("invalid_request", str(e), 400, diagnostic_id=diagnostic_id)

    def generate():
        story_text = ""
        try:
            log_diagnostic(diagnostic_id, "stream_start")
            stream_story_started_at = time.time()
            stream_story_started_at_iso = _now_iso_utc()
            log_diagnostic(
                diagnostic_id,
                "stream_story_generate_started",
                extra={"started_at": stream_story_started_at_iso},
            )
            stream_titles: list[str] = []
            for chunk in generate_story_stream(
                preferences,
                client=anthropic_client,
                model=config.anthropic_story_model,
                title_out=stream_titles,
            ):
                story_text += chunk
                yield f"event: story_chunk\ndata: {json.dumps({'chunk': chunk})}\n\n"
            log_diagnostic(
                diagnostic_id,
                "stream_story_generate_completed",
                extra={
                    "started_at": stream_story_started_at_iso,
                    "duration_ms": _elapsed_ms(stream_story_started_at),
                    "story_chars": len(story_text or ""),
                },
            )

            response_payload = make_story_response(
                story_id=str(uuid.uuid4()),
                story_text=story_text,
                title=stream_titles[0] if stream_titles else None,
                cover_image_url=None,
                audio_url=None,
                profile_id=req_model.profile_id,
                generation_origin=infer_generation_origin(req_model.goals.main_goal),
            )
            response_payload["preference_snapshot"] = story_preferences_to_snapshot(preferences)
            story_id = response_payload.get("story_id")
            static_stem = _make_static_stem(story_id) if story_id else None
            if static_stem:
                response_payload["static_file_stem"] = static_stem

            image_url = None
            image_started_at = time.time()
            image_started_at_iso = _now_iso_utc()
            log_diagnostic(
                diagnostic_id,
                "stream_image_generate_started",
                extra={"started_at": image_started_at_iso, "story_id": story_id},
            )
            try:
                image_result = generate_story_image(
                    story_text,
                    preferences,
                    client=client,
                    model=config.image_model,
                    image_size=config.image_size,
                    image_quality=config.image_quality,
                    image_style=preferences.image_style,
                )
                image_url = image_result[0]
                yield f"event: image_ready\ndata: {json.dumps({'image_url': image_url})}\n\n"
                log_diagnostic(
                    diagnostic_id,
                    "stream_image_generate_completed",
                    extra={
                        "started_at": image_started_at_iso,
                        "duration_ms": _elapsed_ms(image_started_at),
                        "story_id": story_id,
                        "has_image": bool(image_url),
                    },
                )
            except Exception as e:
                yield f"event: image_error\ndata: {json.dumps({'error': {'code': 'image_generation_failed', 'message': str(e)}})}\n\n"
                log_diagnostic(
                    diagnostic_id,
                    "stream_image_generate_completed",
                    level="warn",
                    extra={
                        "started_at": image_started_at_iso,
                        "duration_ms": _elapsed_ms(image_started_at),
                        "story_id": story_id,
                        "has_image": False,
                    },
                )

            audio_filename = None
            if config.enable_audio:
                audio_started_at = time.time()
                audio_started_at_iso = _now_iso_utc()
                log_diagnostic(
                    diagnostic_id,
                    "stream_audio_generate_started",
                    extra={"started_at": audio_started_at_iso, "story_id": story_id},
                )
                try:
                    audio_filename = generate_story_audio(
                        story_text,
                        client=client,
                        filename=f"{static_stem}.mp3" if static_stem else None,
                    )
                    yield f"event: audio_ready\ndata: {json.dumps({'audio_url': build_audio_url(audio_filename)})}\n\n"
                    log_diagnostic(
                        diagnostic_id,
                        "stream_audio_generate_completed",
                        extra={
                            "started_at": audio_started_at_iso,
                            "duration_ms": _elapsed_ms(audio_started_at),
                            "story_id": story_id,
                            "has_audio": bool(audio_filename),
                        },
                    )
                except Exception as e:
                    yield f"event: audio_error\ndata: {json.dumps({'error': {'code': 'audio_generation_failed', 'message': str(e)}})}\n\n"
                    log_diagnostic(
                        diagnostic_id,
                        "stream_audio_generate_completed",
                        level="warn",
                        extra={
                            "started_at": audio_started_at_iso,
                            "duration_ms": _elapsed_ms(audio_started_at),
                            "story_id": story_id,
                            "has_audio": False,
                        },
                    )

            response_payload["cover_image_url"] = image_url
            response_payload["audio_url"] = build_audio_url(audio_filename)
            if story_id:
                try:
                    text_filename = persist_story_text(story_id, story_text, static_stem=static_stem)
                    response_payload["story_text_url"] = build_story_text_url(text_filename)
                except Exception as e:
                    log_diagnostic(diagnostic_id, "stream_story_text_persist_failed", level="warn", exc=e)

                if image_url:
                    try:
                        image_filename = persist_story_image(story_id, image_url, static_stem=static_stem)
                        response_payload["cover_image_remote_url"] = image_url
                        response_payload["cover_image_url"] = build_image_url(image_filename)
                    except Exception as e:
                        log_diagnostic(diagnostic_id, "stream_image_persist_failed", level="warn", exc=e)

            response_payload["diagnostic_id"] = diagnostic_id
            yield f"event: complete\ndata: {json.dumps(response_payload)}\n\n"
        except Exception as e:
            log_diagnostic(diagnostic_id, "stream_generation_failed", level="error", exc=e)
            _log_generate_exception(
                diagnostic_id,
                "stream_generate",
                e,
                route_label="[api/v1/stories/generate-stream]",
            )
            yield f"event: error\ndata: {json.dumps({'error': {'code': 'generation_failed', 'message': str(e), 'diagnostic_id': diagnostic_id}})}\n\n"

    return Response(
        stream_with_context(generate()),
        mimetype="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


def _parse_form_data(form_data):
    """Helper function to parse form data and create StoryPreferences."""
    main_purpose = form_data.get("main_purpose", "").strip()
    foreign_words = form_data.get("foreign_words", "")
    special_words_str = form_data.get("special_words", "").strip()
    special_words = [w.strip() for w in special_words_str.split(",") if w.strip()] if special_words_str else None
    favorites_str = form_data.get("favorites", "").strip()
    favorites = [w.strip() for w in favorites_str.split(",") if w.strip()] if favorites_str else None
    concept_value = form_data.get("concept_value", "").strip() or None
    perspective = form_data.get("perspective", "")
    length = form_data.get("length", "")
    include_child_name = (form_data.get("include_child_name") or "yes").strip()
    child_name = form_data.get("child_name", "").strip() or None
    
    # Include child name by default; omit only when explicitly "no".
    final_child_name = child_name if include_child_name == "yes" else None
    
    # Create StoryPreferences object
    preferences = StoryPreferences(
        main_purpose=main_purpose,
        foreign_words=ForeignWordsLevel(foreign_words),
        special_words=special_words,
        favorites=favorites,
        concept_value=concept_value,
        perspective=Perspective(perspective),
        length=StoryLength(length),
        child_name=final_child_name,
    )
    
    return preferences


def _parse_customization_form_data(form_data):
    """Helper function to parse customization form data and create StoryPreferences with tone and fear_level."""
    tale_id = form_data.get("tale_id", "").strip()
    main_purpose = form_data.get("main_purpose", "").strip()
    foreign_words = form_data.get("foreign_words", "")
    special_words_str = form_data.get("special_words", "").strip()
    special_words = [w.strip() for w in special_words_str.split(",") if w.strip()] if special_words_str else None
    favorites_str = form_data.get("favorites", "").strip()
    favorites = [w.strip() for w in favorites_str.split(",") if w.strip()] if favorites_str else None
    concept_value = form_data.get("concept_value", "").strip() or None
    perspective = form_data.get("perspective", "")
    length = form_data.get("length", "")
    include_child_name = (form_data.get("include_child_name") or "yes").strip()
    child_name = form_data.get("child_name", "").strip() or None
    tone = form_data.get("tone", "").strip() or None
    fear_level = form_data.get("fear_level", "").strip() or None
    
    # Include child name by default; omit only when explicitly "no".
    final_child_name = child_name if include_child_name == "yes" else None
    
    # Map tone and fear_level to enums if provided
    tone_enum = None
    if tone:
        tone_enum = StoryTone(tone)
    
    fear_level_enum = None
    if fear_level:
        fear_level_enum = FearLevel(fear_level)
    
    # Create StoryPreferences object with new fields
    preferences = StoryPreferences(
        main_purpose=main_purpose,
        foreign_words=ForeignWordsLevel(foreign_words),
        special_words=special_words,
        favorites=favorites,
        concept_value=concept_value,
        perspective=Perspective(perspective),
        length=StoryLength(length),
        child_name=final_child_name,
        tone=tone_enum,
        fear_level=fear_level_enum,
    )
    
    return tale_id, preferences


@app.route("/generate-stream", methods=["POST"])
def generate_stream():
    """Generate story with streaming support using Server-Sent Events."""
    try:
        # Parse form data
        preferences = _parse_form_data(request.form)
        
        def generate():
            """Generator function for SSE streaming."""
            story_text = ""
            chunk_count = 0
            last_audio_chunk = 0
            audio_generation_in_progress = False
            audio_thread = None
            
            # Use story_id as media filename root so static names match by id
            story_id = str(uuid.uuid4())
            static_stem = _make_static_stem(story_id)
            current_audio_filename = None
            
            # Shared state for audio generation
            audio_result = {'filename': None, 'ready': False, 'error': None}
            
            def generate_audio_thread(text_to_use, filename):
                """Generate audio in background thread."""
                try:
                    print(f"Starting audio generation for story (length: {len(text_to_use)} chars, filename: {filename})")
                    result = generate_story_audio_incremental(text_to_use, filename, client=client)
                    audio_result['filename'] = result
                    audio_result['ready'] = True
                    print(f"Audio generation completed: {result}")
                except Exception as e:
                    audio_result['error'] = str(e)
                    audio_result['ready'] = True
                    print(f"Ses oluşturma başarısız: {str(e)}")
            
            try:
                stream_titles: list[str] = []
                for chunk in generate_story_stream(
                    preferences,
                    client=anthropic_client,
                    model=config.anthropic_story_model,
                    title_out=stream_titles,
                ):
                    story_text += chunk
                    chunk_count += 1
                    
                    # Show audio player container on first chunk
                    if chunk_count == 1:
                        yield f"event: audio_container_ready\ndata: {json.dumps({})}\n\n"
                    
                    # Check if previous audio generation completed and send event
                    if (audio_generation_in_progress and 
                        audio_thread and not audio_thread.is_alive() and 
                        audio_result['ready']):
                        # Previous generation completed - send event
                        if audio_result['filename']:
                            yield f"event: audio_ready\ndata: {json.dumps({'audio_filename': audio_result['filename']})}\n\n"
                        elif audio_result['error']:
                            yield f"event: audio_error\ndata: {json.dumps({'error': {'code': 'audio_generation_failed', 'message': audio_result['error']}})}\n\n"
                        # Reset ready flag to prevent duplicate events
                        audio_result['ready'] = False
                        audio_generation_in_progress = False
                    
                    # Start initial audio generation after threshold
                    if (chunk_count >= AUDIO_INITIAL_CHUNKS and 
                        not audio_generation_in_progress and 
                        len(story_text) >= AUDIO_MIN_CHARS):
                        audio_generation_in_progress = True
                        last_audio_chunk = chunk_count
                        filename = f"{static_stem}.mp3"
                        current_audio_filename = filename
                        audio_result['ready'] = False
                        audio_result['error'] = None
                        audio_thread = threading.Thread(target=generate_audio_thread, 
                                                       args=(story_text, filename))
                        audio_thread.start()
                    
                    # Regenerate audio periodically
                    elif (audio_generation_in_progress and 
                          chunk_count - last_audio_chunk >= AUDIO_UPDATE_INTERVAL):
                        # Only start new generation if previous one is complete
                        if audio_thread and not audio_thread.is_alive():
                            # Start new generation
                            last_audio_chunk = chunk_count
                            filename = f"{static_stem}.mp3"
                            current_audio_filename = filename
                            audio_result['ready'] = False
                            audio_result['error'] = None
                            audio_thread = threading.Thread(target=generate_audio_thread,
                                                           args=(story_text, filename))
                            audio_thread.start()
                    
                    # Send chunk as SSE event
                    yield f"event: story_chunk\ndata: {json.dumps({'chunk': chunk})}\n\n"
                
                # Story complete - ensure final audio is generated
                yield f"event: story_complete\ndata: {json.dumps({'story': story_text, 'title': stream_titles[0] if stream_titles else None})}\n\n"
                
                # Wait for any in-progress audio generation to complete (with timeout)
                if audio_thread and audio_thread.is_alive():
                    audio_thread.join(timeout=30)  # 30 second timeout to prevent indefinite blocking

                # If a previous incremental audio generation finished but we didn't emit it yet, emit it now.
                # (This keeps the "early preview audio" behavior intact.)
                if audio_result.get('ready') and audio_result.get('filename'):
                    yield f"event: audio_ready\ndata: {json.dumps({'audio_filename': audio_result['filename']})}\n\n"
                elif audio_result.get('ready') and audio_result.get('error'):
                    yield f"event: audio_error\ndata: {json.dumps({'error': {'code': 'audio_generation_failed', 'message': audio_result['error']}})}\n\n"

                # Start final audio generation in a separate thread (non-blocking)
                final_audio_result = {'filename': None, 'ready': False, 'error': None}
                final_audio_filename = audio_result.get('filename')  # fallback to best-known audio
                
                def generate_final_audio_thread():
                    """Generate final audio in background thread."""
                    try:
                        if story_text and story_text.strip():
                            final_filename = f"{static_stem}.mp3"
                            estimated_tokens = len(story_text) // 3
                            print(
                                f"Starting FINAL audio generation for story "
                                f"(length: {len(story_text)} chars, ~{estimated_tokens} tokens, filename: {final_filename})"
                            )
                            result = generate_story_audio_incremental(story_text, final_filename, client=client)
                            
                            # Verify the file was created and is not empty
                            final_filepath = os.path.join("static/audio", result)
                            if os.path.exists(final_filepath):
                                file_size = os.path.getsize(final_filepath)
                                if file_size == 0:
                                    raise Exception(f"Final audio file is empty: {final_filepath}")
                                
                                # Wait a moment to ensure file is fully written
                                import time
                                time.sleep(0.5)
                                
                                # Verify file size again (should be the same)
                                new_file_size = os.path.getsize(final_filepath)
                                if new_file_size != file_size:
                                    print(f"WARNING: File size changed from {file_size} to {new_file_size}, waiting more...")
                                    time.sleep(1)
                                    new_file_size = os.path.getsize(final_filepath)
                                
                                print(f"Final audio file created successfully: {result} ({new_file_size} bytes)")
                                final_audio_result['filename'] = result
                                final_audio_result['ready'] = True
                            else:
                                raise Exception(f"Final audio file was not created: {final_filepath}")
                    except Exception as e:
                        err = str(e)
                        print(f"ERROR: Final audio generation failed: {err}")
                        import traceback
                        traceback.print_exc()
                        print(f"Falling back to partial audio: {final_audio_filename}")
                        final_audio_result['error'] = err
                        final_audio_result['ready'] = True
                
                # Start final audio generation in background
                final_audio_thread = threading.Thread(target=generate_final_audio_thread)
                final_audio_thread.start()
                
                # Start image generation in parallel (non-blocking)
                image_url = None
                image_prompt = None
                image_result = {'url': None, 'prompt': None, 'error': None, 'ready': False}
                
                def generate_image_thread():
                    try:
                        print(f"Starting image generation for story (length: {len(story_text)} chars)")
                        result = generate_story_image(
                            story_text,
                            preferences,
                            client=client,
                            model=config.image_model,
                            image_size=config.image_size,
                            image_quality=config.image_quality,
                            image_style=preferences.image_style,
                        )
                        # result is now a tuple: (image_url, image_prompt)
                        image_result['url'] = result[0]
                        image_result['prompt'] = result[1]
                        image_result['ready'] = True
                        print(f"Image generation completed: {result[0]}")
                    except Exception as e:
                        image_result['error'] = str(e)
                        image_result['ready'] = True
                        print(f"Görsel oluşturma başarısız: {str(e)}")
                        import traceback
                        traceback.print_exc()
                
                # Start image generation
                image_thread = threading.Thread(target=generate_image_thread)
                image_thread.start()
                
                # Wait for image with timeout (don't block indefinitely)
                image_thread.join(timeout=60)  # 60 second timeout for image generation
                
                if image_result.get('ready'):
                    if image_result.get('url'):
                        yield f"event: image_ready\ndata: {json.dumps({'image_url': image_result['url'], 'image_prompt': image_result['prompt']})}\n\n"
                        image_url = image_result['url']
                        image_prompt = image_result['prompt']
                    elif image_result.get('error'):
                        yield f"event: image_error\ndata: {json.dumps({'error': {'code': 'image_generation_failed', 'message': image_result['error']}})}\n\n"
                        print(f"Image generation failed, error sent to frontend: {image_result['error']}")
                else:
                    # Image generation still in progress, send complete event anyway
                    print("Image generation still in progress, sending complete event...")
                
                # Send complete event immediately with current state (don't wait for final audio)
                # Final audio will be sent via audio_ready event when ready
                yield f"event: complete\ndata: {json.dumps({'story': story_text, 'image_url': image_url, 'image_prompt': image_prompt, 'audio_filename': final_audio_filename, 'preferences': {'main_purpose': preferences.main_purpose, 'foreign_words': str(preferences.foreign_words), 'favorites': preferences.favorites, 'perspective': str(preferences.perspective), 'length': str(preferences.length)}})}\n\n"
                
                # Wait for final audio to complete - use a longer timeout for very long stories
                # Calculate timeout based on story length (roughly 1 second per 100 characters, minimum 60s, maximum 600s)
                estimated_audio_time = max(60, min(600, len(story_text) // 100))
                print(f"Waiting for final audio generation (estimated {estimated_audio_time}s for {len(story_text)} chars)...")
                
                final_audio_thread.join(timeout=estimated_audio_time)
                
                # Check if thread is still running
                if final_audio_thread.is_alive():
                    print(f"WARNING: Final audio generation still in progress after {estimated_audio_time}s timeout")
                    print("Waiting additional time for audio to complete...")
                    # Wait a bit more
                    final_audio_thread.join(timeout=300)  # Additional 5 minutes
                
                # Send final audio when ready (if it completed)
                if final_audio_result.get('ready'):
                    if final_audio_result.get('filename'):
                        print(f"Sending final audio: {final_audio_result['filename']}")
                        yield f"event: audio_ready\ndata: {json.dumps({'audio_filename': final_audio_result['filename']})}\n\n"
                    elif final_audio_result.get('error'):
                        error_msg = f"Final audio generation failed: {final_audio_result['error']}"
                        print(f"ERROR: {error_msg}")
                        yield f"event: audio_error\ndata: {json.dumps({'error': {'code': 'audio_generation_failed', 'message': error_msg}})}\n\n"
                        # Still send partial audio if available
                        if final_audio_filename:
                            print(f"Falling back to partial audio: {final_audio_filename}")
                            yield f"event: audio_ready\ndata: {json.dumps({'audio_filename': final_audio_filename})}\n\n"
                elif final_audio_thread.is_alive():
                    # Thread is still running - this shouldn't happen but handle it
                    print("ERROR: Final audio generation thread is still running after extended wait")
                    print("This may indicate the audio generation is stuck or taking very long")
                    # Send a warning but still provide partial audio
                    if final_audio_filename:
                        yield f"event: audio_ready\ndata: {json.dumps({'audio_filename': final_audio_filename})}\n\n"
                        yield f"event: audio_error\ndata: {json.dumps({'error': {'code': 'audio_generation_timeout', 'message': 'Final audio generation is taking longer than expected. Using partial audio for now.'}})}\n\n"
                else:
                    # Thread finished but result not set - this is an error
                    print("ERROR: Final audio thread finished but result not set")
                    if final_audio_filename:
                        yield f"event: audio_ready\ndata: {json.dumps({'audio_filename': final_audio_filename})}\n\n"
                        yield f"event: audio_error\ndata: {json.dumps({'error': {'code': 'audio_generation_incomplete', 'message': 'Final audio generation completed but result was not captured. Using partial audio.'}})}\n\n"
                
            except Exception as e:
                # Send error event
                yield f"event: error\ndata: {json.dumps({'error': {'code': 'generation_failed', 'message': str(e)}})}\n\n"
        
        return Response(
            stream_with_context(generate()),
            mimetype='text/event-stream',
            headers={
                'Cache-Control': 'no-cache',
                'X-Accel-Buffering': 'no',
            }
        )
        
    except ValueError as e:
        def error_gen():
            yield f"event: error\ndata: {json.dumps({'error': {'code': 'invalid_request', 'message': f'Geçersiz giriş: {str(e)}'}})}\n\n"
        return Response(stream_with_context(error_gen()), mimetype='text/event-stream')
    except Exception as e:
        def error_gen():
            yield f"event: error\ndata: {json.dumps({'error': {'code': 'generation_failed', 'message': f'Hikaye oluşturulurken hata: {str(e)}'}})}\n\n"
        return Response(stream_with_context(error_gen()), mimetype='text/event-stream')


@app.route("/generate", methods=["POST"])
def generate():
    """Generate story from preferences (non-streaming version for backward compatibility)."""
    try:
        # Validate required fields
        main_purpose = request.form.get("main_purpose", "").strip()
        foreign_words = request.form.get("foreign_words", "")
        perspective = request.form.get("perspective", "")
        length = request.form.get("length", "")
        
        if not main_purpose:
            flash("Ana amaç gereklidir", "error")
            return redirect(url_for("index"))
        if not foreign_words:
            flash("Yabancı kelime tercihi gereklidir", "error")
            return redirect(url_for("index"))
        if not perspective:
            flash("Bakış açısı gereklidir", "error")
            return redirect(url_for("index"))
        if not length:
            flash("Hikaye uzunluğu gereklidir", "error")
            return redirect(url_for("index"))
        
        # Parse form data using helper
        preferences = _parse_form_data(request.form)
        
        # Generate story
        base_prompt = build_prompt(preferences)
        gen_result = generate_story_sync(preferences, client=anthropic_client, model=config.anthropic_story_model)
        story = gen_result.story_text
        
        # Generate image based on the story
        image_url = None
        image_prompt = None
        try:
            result = generate_story_image(
                story,
                preferences,
                client=client,
                model=config.image_model,
                image_size=config.image_size,
                image_quality=config.image_quality,
                image_style=preferences.image_style,
            )
            # result is now a tuple: (image_url, image_prompt)
            image_url = result[0]
            image_prompt = result[1]
        except Exception as e:
            # Log error but don't fail the request if image generation fails
            print(f"Görsel oluşturma başarısız: {str(e)}")
        
        story_id = str(uuid.uuid4())
        static_stem = _make_static_stem(story_id)

        # Generate audio from story text
        audio_filename = None
        if config.enable_audio:
            try:
                audio_filename = generate_story_audio(story, client=client, filename=f"{static_stem}.mp3")
            except Exception as e:
                # Log error but don't fail the request if audio generation fails
                print(f"Ses oluşturma başarısız: {str(e)}")
        
        return render_template(
            "story.html",
            story=story,
            preferences=preferences,
            base_prompt=base_prompt,
            image_url=image_url,
            image_prompt=image_prompt,
            audio_filename=audio_filename,
        )
        
    except ValueError as e:
        flash(f"Geçersiz giriş: {str(e)}", "error")
        return redirect(url_for("index"))
    except Exception as e:
        flash(f"Hikaye oluşturulurken hata: {str(e)}", "error")
        return redirect(url_for("index"))


if __name__ == "__main__":
    app.run(debug=config.debug, host=config.host, port=config.port)


