# Yerel API (Flask + Expo)

## `EXPO_PUBLIC_API_URL` nerede?

Proje kökünde **`.env`** (git’e commit etmeyin). Yoksa `src/config/environment.ts` içindeki varsayılan (`https://api.kaka.app/api/v1`) kullanılır.

Şablon: **`.env.example`**

## Simülatör / emülatör

**Önemli:** Expo Metro varsayılanı **8082**’dir; Flask bu repoda varsayılan **8083** kullanır. `EXPO_PUBLIC_API_URL`’ü Metro’ya (`:8082`) vermeyin — API istekleri Flask’a gitmeli.

| Ortam | Örnek `EXPO_PUBLIC_API_URL` |
|--------|------------------------------|
| iOS Simulator (Mac) | `http://127.0.0.1:8083/api/v1` |
| Android Emulator | `http://10.0.2.2:8083/api/v1` |
| Fiziksel telefon (aynı Wi‑Fi) | `http://<Mac_LAN_IP>:8083/api/v1` |

Port Flask’ta `APP_PORT` ile değişir; varsayılan bu repoda **8083**.

## Hikaye üretimi çok uzun sürerse / timeout

Asıl gecikme çoğunlukla **iki ardışık OpenAI çağrısı** (prompt optimize + hikaye) veya **yanlış API URL / model** kaynaklıdır; sadece timeout’u uzatmak kök nedeni çözmez.

- Mobil istemci: varsayılan **10 dk** (`src/config/environment.ts` → `EXPO_PUBLIC_STORY_GENERATE_TIMEOUT_MS` ile değişir; iki LLM turu yavaşsa artırın).
- Sunucu: tek HTTP çağrısı için **`OPENAI_TIMEOUT_SEC`** (varsayılan **120** sn). Takılı isteği keser.
- Hikaye modeli: **`OPENAI_STORY_MODEL`** (varsayılan `gpt-4o`). Hesabınızda uygunsa `gpt-5.1` vb. verebilirsiniz.
- İkinci LLM turu (optimize): geliştirmede varsayılan **kapalı**; production’da açmak için **`APP_SKIP_PROMPT_OPTIMIZE=false`**.

`.env` değişince Expo’yu yeniden başlatın (`npx expo start --clear`).

## Liste endpoint’i kontrolü

Flask çalışırken:

```bash
curl -sS "http://127.0.0.1:8083/api/v1/stories?limit=5"
```

Beklenen: HTTP **200** ve gövdede `stories`, `total`, `limit`, `offset`.

## Metro’da hata log’u

Geliştirme modunda kütüphane yüklenemezse konsolda **`[fetchStories]`** satırında `status`, `url`, `data` görünür.
