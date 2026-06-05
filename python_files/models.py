from enum import Enum
from typing import Literal

from pydantic import BaseModel


class ForeignWordsLevel(str, Enum):
    """Level of foreign words in the story."""
    NONE = "none"
    FEW = "few"
    SOME = "some"
    PHRASES = "phrases"


class Perspective(str, Enum):
    """Story perspective/narrative point of view."""
    FIRST_PERSON = "first_person"
    THIRD_PERSON = "third_person"


class StoryLength(str, Enum):
    """Story length preference."""
    SHORT = "short"
    MEDIUM = "medium"
    LONG = "long"


class StoryTone(str, Enum):
    """Story tone preference."""
    VERY_SOFT = "very_soft"
    FUN = "fun"
    ADVENTURE_SAFE = "adventure_safe"


class FearLevel(str, Enum):
    """Fear/tension level preference."""
    NONE = "none"
    VERY_LIGHT = "very_light"
    FAIRY_TALE_SAFE = "fairy_tale_safe"


StoryLangCode = Literal["tr", "en", "de", "es"]
PrimaryStoryLangCode = Literal["tr", "en", "de", "es"]


class StoryPreferences(BaseModel):
    """Preferences for story generation."""
    main_purpose: str  # "bedtime", "emotional growth", etc.
    content_language: PrimaryStoryLangCode = "tr"
    """Language of the narrative text."""
    foreign_target_language: StoryLangCode = "en"
    """Language to sprinkle when foreign_words is not none; must differ from content_language in valid requests."""
    foreign_words: ForeignWordsLevel
    special_words: list[str] | None = None  # optional: words child struggles with or loves
    favorites: list[str] | None = None  # optional: animals, toys, characters
    concept_value: str | None = None  # optional: "Sharing", "Patience", "Protecting Nature"
    perspective: Perspective
    length: StoryLength
    child_name: str | None = None  # optional: child's name to include in the story
    child_age: int | None = None  # optional: age in years for vocabulary/sentence tuning
    fantasy_level: int | None = None  # optional: 1 realistic, 2 mild fantasy, 3 full fantasy
    tone: StoryTone | None = None  # optional: for customization path
    fear_level: FearLevel | None = None  # optional: for customization path
    image_style: str | None = None  # optional: visual style key (e.g. popup_book, 3d_toy)
    story_setting: str | None = None  # optional: nature | home | fantasy | city

    class Config:
        use_enum_values = True

