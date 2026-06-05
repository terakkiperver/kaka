# Voice clone outputs (dev)

Ses klonlama üretimleri varsayılan olarak **cihaz önbelleğinde** tutulur (`expo-file-system` cache). Bu klasör, geliştirici makinesinde:

- API’den indirilen örnek MP3’leri arşivlemek
- İsterseniz küçük bir Python script ile Supabase Edge `clone-voice` çıktılarını yeniden oluşturmak için buraya referans çıktılarını koymak

için ayrılmıştır. **API anahtarını** repoya koymayın; `env.example` ve kök `.env` kullanın.
