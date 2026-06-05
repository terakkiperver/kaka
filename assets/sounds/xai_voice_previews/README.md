# xAI Grok TTS ses önizlemeleri (`POST https://api.x.ai/v1/tts`)

MP3 dosyaları `scripts/generate-xai-voice-previews.mjs` ile üretilir. Metinler OpenAI önizleme script’i ile aynıdır.

## Gerekli

- `XAI_API_KEY` — [xAI Console](https://console.x.ai/) API anahtarı  
  Projede `python_files/.env` içine `XAI_API_KEY=...` ekleyip **dosyayı kaydet**.  
  `npm run tts:xai-previews` komutu `node --env-file=python_files/.env` ile bu dosyayı yükler.

## Kısa önizleme (5 built-in ses: eve, ara, rex, sal, leo)

```bash
npm run tts:xai-previews
```

Dosyalar: `<ses>_preview.mp3`

## Uzun önizleme (eve, ara, leo, sal — OpenAI uzun modundaki 4 ses ile aynı sayı)

```bash
npm run tts:xai-previews:long
```

Dosyalar: `<ses>_preview_long.mp3`

## Masal / duygusal uzun metin (sadece ara, eve, leo)

Daha uzun, nağmeli Türkçe anlatım; Grok TTS’te yumuşatılmış duraklar ve tekrarlayan ezgi.

```bash
npm run tts:xai-previews:fairytale
```

Dosyalar: `ara_preview_fairytale.mp3`, `eve_preview_fairytale.mp3`, `leo_preview_fairytale.mp3`

## Mevcut sesleri API’den listelemek

```bash
curl -s https://api.x.ai/v1/tts/voices -H "Authorization: Bearer $XAI_API_KEY"
```
