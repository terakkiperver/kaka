"""
VoxCPM2 TTS service on Modal.com

Endpoints:
  POST /tts        — plain text-to-speech (story narration)
  POST /tts-clone  — zero-shot voice cloning with reference audio

Deploy (needs local imports — install deploy deps first):
  python3 -m pip install -r modal_app/requirements-deploy.txt
  modal deploy modal_app/voxcpm_tts.py

Test locally:
  modal serve modal_app/voxcpm_tts.py
"""

from __future__ import annotations

# Before any torch import: VoxCPM uses torch.compile; Modal RPC threads break
# CUDA graph TLS (AssertionError in cudagraph_trees). Eager-only is fine here.
import os

os.environ.setdefault("TORCHDYNAMO_DISABLE", "1")

import base64
import io
import tempfile
import traceback
from typing import Optional

import modal
from fastapi import Header, HTTPException
from fastapi.responses import JSONResponse
from pydantic import BaseModel

# ---------------------------------------------------------------------------
# Modal image
# ---------------------------------------------------------------------------

voxcpm_image = (
    modal.Image.debian_slim(python_version="3.11")
    .apt_install("ffmpeg")
    .pip_install(
        "voxcpm",
        "soundfile",
        "numpy",
        "pydub",
        "fastapi",
        "torch>=2.5.0",
    )
    .env(
        {
            "TORCHINDUCTOR_DISABLE_CUDAGRAPHS": "1",
            "TORCHDYNAMO_DISABLE": "1",
        }
    )
)

model_cache = modal.Volume.from_name("voxcpm2-weights", create_if_missing=True)
# Persist Hugging Face hub cache + any markers on this volume.
MODEL_CACHE_DIR = "/cache/voxcpm2"
HF_HOME_ON_VOLUME = os.path.join(MODEL_CACHE_DIR, "hf_home")

app = modal.App("kaka-voxcpm-tts", image=voxcpm_image)

# ---------------------------------------------------------------------------
# Request schemas
# ---------------------------------------------------------------------------


class TtsRequest(BaseModel):
    text: str
    format: str = "mp3"


class TtsCloneRequest(BaseModel):
    text: str
    reference_audio_base64: str
    format: str = "mp3"


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------


def _wav_to_mp3(wav_array, sample_rate: int) -> bytes:
    """Convert a numpy WAV array to MP3 bytes via pydub (ffmpeg)."""
    import numpy as np
    from pydub import AudioSegment

    pcm_16 = (np.clip(wav_array, -1.0, 1.0) * 32767).astype(np.int16)
    seg = AudioSegment(
        data=pcm_16.tobytes(),
        sample_width=2,
        frame_rate=sample_rate,
        channels=1,
    )
    buf = io.BytesIO()
    seg.export(buf, format="mp3", bitrate="128k")
    return buf.getvalue()


def _verify_token(auth_header: Optional[str]) -> None:
    """401 if bearer token doesn't match MODAL_API_TOKEN (PermissionError → opaque 500 in FastAPI)."""
    expected = os.environ.get("MODAL_API_TOKEN", "")
    if not expected:
        return
    if not auth_header or not auth_header.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing bearer token")
    if auth_header.split(" ", 1)[1] != expected:
        raise HTTPException(status_code=401, detail="Invalid bearer token")


# ---------------------------------------------------------------------------
# TTS service class
# ---------------------------------------------------------------------------


@app.cls(
    gpu="a10g",
    scaledown_window=60 * 5,
    volumes={MODEL_CACHE_DIR: model_cache},
    secrets=[modal.Secret.from_name("voxcpm-auth")],
    # First pull + torch compile + VoxCPM warm-up can exceed 5 minutes.
    startup_timeout=900,
)
# Fewer concurrent calls reduces OOM risk on a single A10G with VoxCPM2.
@modal.concurrent(max_inputs=2)
class VoxCPMService:
    """GPU-accelerated VoxCPM2 inference."""

    @modal.enter()
    def load_model(self):
        """Load weights; HF cache lives on the attached volume (HF_HOME)."""
        import torch
        import torch._dynamo as _dynamo

        _dynamo.config.suppress_errors = True
        if hasattr(_dynamo.config, "disable"):
            _dynamo.config.disable = True

        from voxcpm import VoxCPM

        os.makedirs(HF_HOME_ON_VOLUME, exist_ok=True)
        os.environ.setdefault("HF_HOME", HF_HOME_ON_VOLUME)

        print("Loading VoxCPM2 (HF cache → volume) …")
        self.model = VoxCPM.from_pretrained(
            "openbmb/VoxCPM2",
            load_denoiser=False,
        )
        try:
            model_cache.commit()
        except Exception:
            pass

        self.sample_rate = self.model.tts_model.sample_rate
        print(f"VoxCPM2 ready — sample_rate={self.sample_rate}")

    def _render(self, wav, output_format: str) -> bytes:
        if output_format == "wav":
            import soundfile as sf

            buf = io.BytesIO()
            sf.write(buf, wav, self.sample_rate, format="WAV")
            return buf.getvalue()
        return _wav_to_mp3(wav, self.sample_rate)

    # ---- HTTP endpoints --------------------------------------------------

    @modal.fastapi_endpoint(docs=True, method="POST")
    def tts(self, req: TtsRequest, authorization: Optional[str] = Header(default=None)):
        """Plain text-to-speech. Returns audio bytes (MP3 or WAV)."""
        from fastapi.responses import Response

        try:
            _verify_token(authorization)
            if not req.text or not str(req.text).strip():
                raise HTTPException(status_code=400, detail="text is empty")

            wav = self.model.generate(text=req.text)
            audio_bytes = self._render(wav, req.format)
            media = "audio/wav" if req.format == "wav" else "audio/mpeg"
            return Response(content=audio_bytes, media_type=media)
        except HTTPException:
            raise
        except Exception as e:
            traceback.print_exc()
            return JSONResponse(
                status_code=500,
                content={
                    "error": "tts_failed",
                    "message": str(e),
                    "type": type(e).__name__,
                },
            )

    @modal.fastapi_endpoint(docs=True, method="POST")
    def tts_clone(self, req: TtsCloneRequest, authorization: Optional[str] = Header(default=None)):
        """Voice-cloning TTS. Returns audio bytes (MP3 or WAV)."""
        from fastapi.responses import Response

        try:
            _verify_token(authorization)
            if not req.text or not str(req.text).strip():
                raise HTTPException(status_code=400, detail="text is empty")

            ref_bytes = base64.b64decode(req.reference_audio_base64)

            with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
                tmp.write(ref_bytes)
                tmp_path = tmp.name

            try:
                wav = self.model.generate(text=req.text, reference_wav_path=tmp_path)
            finally:
                os.unlink(tmp_path)

            audio_bytes = self._render(wav, req.format)
            media = "audio/wav" if req.format == "wav" else "audio/mpeg"
            return Response(content=audio_bytes, media_type=media)
        except HTTPException:
            raise
        except Exception as e:
            traceback.print_exc()
            return JSONResponse(
                status_code=500,
                content={
                    "error": "tts_clone_failed",
                    "message": str(e),
                    "type": type(e).__name__,
                },
            )

    # ---- Internal method (callable from other Modal functions) -----------

    @modal.method()
    def generate_speech(
        self, text: str, reference_wav_bytes: bytes | None = None
    ) -> bytes:
        """Returns MP3 bytes."""
        if reference_wav_bytes:
            with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
                tmp.write(reference_wav_bytes)
                tmp_path = tmp.name
            try:
                wav = self.model.generate(text=text, reference_wav_path=tmp_path)
            finally:
                os.unlink(tmp_path)
        else:
            wav = self.model.generate(text=text)

        return _wav_to_mp3(wav, self.sample_rate)


# ---------------------------------------------------------------------------
# Local test entrypoint
# ---------------------------------------------------------------------------


@app.local_entrypoint()
def test(text: str = "Merhaba, ben VoxCPM. Hikayeni anlatmaya hazırım."):
    """Quick sanity check: generate a short MP3 and save locally."""
    from pathlib import Path

    svc = VoxCPMService()
    mp3 = svc.generate_speech.remote(text)
    out = Path("/tmp/voxcpm_test.mp3")
    out.write_bytes(mp3)
    print(f"Saved {len(mp3)} bytes → {out}")
