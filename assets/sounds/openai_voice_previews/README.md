# OpenAI TTS ses önizlemeleri (`gpt-4o-mini-tts`)

MP3 dosyaları `scripts/generate-openai-voice-previews.mjs` ile üretilir.

## Kısa önizleme (13 ses)

```bash
OPENAI_API_KEY=sk-... npm run tts:openai-previews
```

Dosyalar: `<ses>_preview.mp3`

## Uzun önizleme (`alloy`, `fable`, `nova`, `shimmer`)

```bash
OPENAI_API_KEY=sk-... npm run tts:openai-previews:long
```

Dosyalar: `<ses>_preview_long.mp3`

Uzun Türkçe metin paragraflı hikâye formatındadır (script içinde tanımlı).
