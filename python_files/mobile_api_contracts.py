from __future__ import annotations

from datetime import datetime, timezone
from typing import Any
from uuid import uuid4

from pydantic import BaseModel

from models import ForeignWordsLevel, Perspective, StoryLength, StoryPreferences, StoryLangCode


def story_preferences_to_snapshot(prefs: StoryPreferences) -> dict[str, Any]:
    """JSON-serializable snapshot aligned with mobile `Story.preference_snapshot`."""
    fw = prefs.foreign_words
    fw_str = fw.value if isinstance(fw, ForeignWordsLevel) else str(fw)
    pers = prefs.perspective
    p_str = pers.value if isinstance(pers, Perspective) else str(pers)
    ln = prefs.length
    length_str = ln.value if isinstance(ln, StoryLength) else str(ln)
    return {
        "main_purpose": prefs.main_purpose,
        "concept_value": prefs.concept_value,
        "foreign_words": fw_str,
        "favorites": list(prefs.favorites or []),
        "perspective": p_str,
        "length": length_str,
        "story_setting": prefs.story_setting,
    }


class GoalsPayload(BaseModel):
    main_goal: str
    concept: str | None = None


class PreferencesPayload(BaseModel):
    foreign_words: str
    songs: bool | None = None
    special_words: list[str] | None = None
    interests: list[str] | None = None
    story_participation: str
    length: str | None = None
    include_child_name: bool = True
    image_style: str | None = None
    fantasy_level: int | None = None
    story_setting: str | None = None
    # When False, API skips TTS. Default True for older clients without this field.
    include_narration: bool = True


class EmotionalPayload(BaseModel):
    fears: list[str] | None = None
    recent_events: str | None = None


class MobileStoryGenerateRequest(BaseModel):
    profile_id: str | None = None
    goals: GoalsPayload
    preferences: PreferencesPayload
    emotional: EmotionalPayload | None = None
    child_name: str | None = None
    child_age: int | None = None
    content_language: StoryLangCode | None = "tr"
    foreign_target_language: StoryLangCode | None = None


def infer_generation_origin(main_goal: str) -> str:
    return "modifiye" if (main_goal or "").lower().startswith("customize:") else "sifirdan"


_STORY_LANGS: tuple[StoryLangCode, ...] = ("tr", "en", "de", "es")
_PRIMARY_MAIN_LANGS: tuple[StoryLangCode, ...] = ("tr", "en", "de", "es")

_DEFAULT_FOREIGN_FOR_MAIN: dict[str, StoryLangCode] = {
    "tr": "en",
    "en": "tr",
    "de": "en",
    "es": "en",
}


def _coerce_foreign_target(main: StoryLangCode, foreign_raw: str | None) -> StoryLangCode:
    if foreign_raw in _STORY_LANGS and foreign_raw != main:
        return foreign_raw
    return _DEFAULT_FOREIGN_FOR_MAIN.get(main, "en")


def _coerce_fantasy_level(raw: int | None) -> int:
    """UI scale 1-3: realistic / mild / full. Default mild (2)."""
    if raw is None:
        return 2
    return max(1, min(3, int(raw)))


def to_story_preferences(payload: MobileStoryGenerateRequest) -> StoryPreferences:
    perspective = (
        Perspective.FIRST_PERSON
        if payload.preferences.story_participation == "inside"
        else Perspective.THIRD_PERSON
    )

    length_value = payload.preferences.length or StoryLength.MEDIUM.value
    include_child_name = bool(payload.preferences.include_child_name)
    child_name = (payload.child_name or "").strip() or None
    final_child_name = child_name if include_child_name else None

    raw_lang = payload.content_language or "tr"
    lang: StoryLangCode = raw_lang if raw_lang in _PRIMARY_MAIN_LANGS else "tr"
    foreign_tgt = _coerce_foreign_target(lang, payload.foreign_target_language)

    child_age = payload.child_age
    if child_age is not None:
        child_age = max(0, min(18, int(child_age)))

    fantasy_level = _coerce_fantasy_level(payload.preferences.fantasy_level)

    return StoryPreferences(
        main_purpose=payload.goals.main_goal.strip(),
        content_language=lang,
        foreign_target_language=foreign_tgt,
        foreign_words=ForeignWordsLevel(payload.preferences.foreign_words),
        special_words=payload.preferences.special_words or [],
        favorites=payload.preferences.interests or [],
        concept_value=payload.goals.concept,
        perspective=perspective,
        length=StoryLength(length_value),
        child_name=final_child_name,
        child_age=child_age,
        fantasy_level=fantasy_level,
        # Match app default (AccountScreen) when client omits field or AsyncStorage empty
        image_style=(payload.preferences.image_style or "popup_book").strip() or "popup_book",
        story_setting=payload.preferences.story_setting,
    )


def make_story_response(
    *,
    story_id: str | None = None,
    story_text: str,
    title: str | None = None,
    cover_image_url: str | None,
    audio_url: str | None,
    profile_id: str | None,
    generation_origin: str,
) -> dict[str, Any]:
    out: dict[str, Any] = {
        "story_id": story_id or str(uuid4()),
        "profile_id": profile_id,
        "story_text": story_text,
        "cover_image_url": cover_image_url,
        "audio_url": audio_url,
        "is_favorite": False,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "generation_origin": generation_origin,
    }
    if title is not None:
        out["title"] = title
    return out
