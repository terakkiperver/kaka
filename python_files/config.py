import os


class AppConfig:
    def __init__(self) -> None:
        self.env = (os.getenv("APP_ENV") or os.getenv("FLASK_ENV") or "development").lower()
        self.is_production = self.env == "production"
        self.host = os.getenv("APP_HOST", "127.0.0.1")
        # Default 8083 so Expo Metro (usually 8082) and Flask don't collide on the same machine.
        self.port = int(os.getenv("APP_PORT", "8083"))
        self.debug = os.getenv("APP_DEBUG", "false").lower() == "true"
        self.secret_key = os.getenv("FLASK_SECRET_KEY")

        if self.is_production and self.debug:
            raise RuntimeError("APP_DEBUG must be false in production.")

        if self.is_production and not self.secret_key:
            raise RuntimeError("FLASK_SECRET_KEY is required in production.")

        # Development convenience while keeping production strict.
        if not self.secret_key:
            self.secret_key = "dev-secret-key-local-only"

        # OpenAI Python SDK reads OPENAI_API_KEY from env.
        self.openai_api_key = os.getenv("OPENAI_API_KEY")
        if self.is_production and not self.openai_api_key:
            raise RuntimeError("OPENAI_API_KEY is required in production.")

        # Anthropic SDK for story text generation.
        self.anthropic_api_key = os.getenv("ANTHROPIC_API_KEY")
        if self.is_production and not self.anthropic_api_key:
            raise RuntimeError("ANTHROPIC_API_KEY is required in production.")
        self.anthropic_story_model = os.getenv("ANTHROPIC_STORY_MODEL", "claude-haiku-4-5")

        # Temporary diagnostics (safe, redacted) for migration period.
        # Keep enabled by default outside production.
        self.safe_diagnostics = os.getenv("APP_SAFE_DIAGNOSTICS", "true").lower() == "true"

        # Media generation toggles for testing.
        self.enable_audio = os.getenv("APP_ENABLE_AUDIO", "true").lower() == "true"
        self.tts_model = os.getenv("OPENAI_TTS_MODEL", "gpt-4o-mini-tts")
        self.tts_fallback_model = os.getenv("OPENAI_TTS_FALLBACK", "tts-1-hd")
        self.image_model = os.getenv("OPENAI_IMAGE_MODEL", "gpt-image-1-mini")
        self.image_size = os.getenv("OPENAI_IMAGE_SIZE", "1536x1024")
        self.image_quality = os.getenv("OPENAI_IMAGE_QUALITY", "low")
        self.fal_key = os.getenv("FAL_KEY")

        # Per-request HTTP timeout for OpenAI SDK (seconds). Fail fast if API stalls.
        self.openai_timeout_sec = float(os.getenv("OPENAI_TIMEOUT_SEC", "120"))

        # Main story text model (mobile /generate) — now served by Anthropic.
        # Kept for legacy web routes that still reference it.
        self.openai_story_model = os.getenv("OPENAI_STORY_MODEL", "gpt-4o")

def get_config() -> AppConfig:
    return AppConfig()
