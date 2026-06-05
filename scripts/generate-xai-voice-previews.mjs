#!/usr/bin/env node
/**
 * Türkçe örnek metin + xAI Grok TTS (POST /v1/tts) ile built-in sesler için MP3 önizleme üretir.
 * OpenAI `generate-openai-voice-previews.mjs` ile aynı metinler ve modlar.
 *
 * Gerekli: XAI_API_KEY (xAI Console → API keys)
 *
 * Kısa (5 ses):     node scripts/generate-xai-voice-previews.mjs
 * Uzun (4 ses):     … --long
 * Masal (3 ses):    … --fairytale  → ara, eve, leo + duygusal uzun Türkçe metin
 *
 * Sesler: https://docs.x.ai/developers/model-capabilities/audio/text-to-speech#voices
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'assets', 'sounds', 'xai_voice_previews');

const LONG_MODE = process.argv.includes('--long');
const FAIRYTALE_MODE = process.argv.includes('--fairytale');

const TTS_URL = 'https://api.x.ai/v1/tts';

/** xAI built-in TTS voice_id değerleri (dokümantasyon). */
const VOICES_ALL = ['eve', 'ara', 'rex', 'sal', 'leo'];

/** OpenAI uzun modundaki 4 ses ile aynı deneme sayısı: çeşitli karakterler. */
const VOICES_LONG_DEFAULT = ['eve', 'ara', 'leo', 'sal'];

/** Masal / duygusal uzun deneme: sıcak (ara), canlı (eve), güçlü anlatım (leo). */
const VOICES_FAIRYTALE = ['ara', 'eve', 'leo'];

/**
 * Türkçe telaffuzu zorlayan sesler + çocuk hikâyesi ritmi (kısa).
 * — generate-openai-voice-previews.mjs ile aynı
 */
const SAMPLE_TEXT_TR_SHORT =
  'Merhaba küçük dostum. Bu gece gökyüzünde yıldızlar nazikçe parlıyor—sıcacık bir örtünün altında güvenle uyuyabilirsin. ' +
  'Yarın sabah kuşlar şarkı söyleyecek; güneş de yumuşakça doğacak. İyi geceler.';

/**
 * Uzun önizleme — generate-openai-voice-previews.mjs ile aynı metin.
 */
const SAMPLE_TEXT_TR_LONG = [
  'Uzun zaman önce, küçük bir köyün hemen yanı başındaki çayırda yaşayan cesur bir kızıl tilki vardı. Köy çocukları ona sıcak bir isim takmıştı: Pırıl. Pırıl, sabah olduğunda çiğ tanelerinin üstünden yumuşak adımlarla geçer, öğle vakti gölgesinde serinleyen bağrı deliği ağacının altına uzanırdı.',
  'Bir gece gökyüzü mora boyanmış, rüzgâr ısıtılmış bir atkı misali yumuşayıp durmuştu. Pırıl burnunu kaldırdı; uzaktan üç yıldızın bir sıra oluşturduğunu seçti—Işık sanki düşük bir sesle fısıldıyordu: Sakin ol, yarın daha aydınlık bir şafak gelecek.',
  'Ertesi sabah güneş yedi yüz adım ötedeki tepenin arkasından doğdu. Büyükanne Leyla, bağda bağır çürük topluyordu. Pırıl yanından geçtiğinde büyükanneciği gülümseyerek, “Haydi birazcık su içelim; sıcaktan sonra serin su en güzel ikramdır,” dedi. Tilki kulaklarını iki yana açıp rahatça nefes aldı.',
  'Öğleden sonra yağmur inceden çiselemeye başladı. Çocuklar avluda bir, iki, üç diye sıçrayarak su birikintilerine dokundu—hiçbir şey abartılı değildi; sadece yağmurun melodisi evlerin bacasından yükselerek uzağa doğru yayılıyordu. Köy bekçisi Mehmet çıngırağını hafifçe sallayıp güven mesajını tekrarladı.',
  'Akşam olunca Pırıl, çınarın kökünde kıvrıldı ve burnunu patilerinin arasına gömdü. Uyku, rüzgârla gelen sıcak bir öpücük gibi yavaşça çöktü göz kapaklarına. Son cümlesi yıldızlar kadar sakindi: İyi ki bu köyün yanı başındayım—iyi geceler, küçük dünya.',
].join('\n\n');

/**
 * Daha uzun, duygusal ve masalsı anlatım — Grok TTS’te yumuşak duraklar ve nağme için.
 * Nağme benzeri dönüş: üç kez, her seferinde bağlam değişir.
 * Kurallar: tırnak yok, sayılar sözlü, TTS’e uygun noktalama.
 */
const SAMPLE_TEXT_TR_FAIRYTALE = [
  'Bir varmış bir yokmuş, yedi tepenin ötesinde, ay ışığının ipek gibi süzüldüğü Yumuşak Orman varmış. Ormanın kalbinde, kökleri birbirine sarılmış üç yaşlı ağaç, küçük yolculara sessizce yol gösterirmiş. Kimi onları rüzgârın fısıltısından tanır, kimi de ilk adımını attığı anda—içinde sıcak bir ürperti hisseder.',
  'O gece, ormanın üstünden geçen bulutlar gümüş tül gibi yırtılar, gökyüzüne ince bir parıltı serpmiş. İnsanların unuttuğu küçük dilekler, yaprakların arasında yavaşça dans edermiş; kötülük değil, merhamet misali, yere hafifçe kararmış.',
  'Yıldızlar usulca bakar, rüyalar yumuşakça söyler… diye bir ezgi, taşların üstünde yankılanırmış. Dinleyen, kalbinin kapısını usulca aralarsa, o ezginin kendine özel bir dizi söylediğini duyarmış: Sanki geçmişin acıları değil, yarının davetiyesiymiş gibi.',
  'Ormanda yaşayan tilki Düşa, her akşam burnunu ıslatarak eve dönermiş. Kimi zaman ayakları çamura bulaşır, kimi zaman yapraklar gözlerine konar—ama göğsünde hep aynı sıcacık his kalırmış: Buraya aitim, burası beni tanır. Orman da onu tanır, dallar hafifçe eğilir, su içten bir sesle akar.',
  'Bir gece Düşa, küçük bir ışık izi bulmuş; iz, göle kadar uzanıyor, göle vardığında parıltı dağılıp halka halka yayılırmış. Düşa ürpermiş—korkusu keskin değil, merakı yumuşakmış. Çünkü korku bazen kapıyı sıkı kapatır, merak ise kapıyı nazikçe iter. Düşa itmiş: Ne varmış orada?',
  'Göle vardığında ay suya inmiş, iki hilal gibi durmuş. Suya dokunmak, eski bir dostun elini tutmak gibiymiş. Düşa başını eğmiş, nefesini yavaşlatmış; su ona fısıldamış: Sen yeterince iyi geldin, sen yeterince yoruldun—şimdi biraz dinlenebilirsin. Düşa’nın gözleri ısınmış, tıpkı sıcacık çorba içmiş gibi.',
  'Yıldızlar usulca bakar, rüyalar yumuşakça söyler… ezgisini bu kez uzak bir baykuş taşımış; baykuş bilge bir dede gibi tekrar etmiş, ama ürkütmeden. Düşa gülümsemiş—gülümsemek bazen cesarettir, bazen de teselli.',
  'Sabah olunca sis ince bir örtü gibi kalkmış; çiğ damlaları yapraklardan düşmüş, her düşüş küçük bir alkış gibiymiş. Orman uyanmış ama acele etmemiş; her şey yavaş, her şey nazik. Düşa yoluna devam etmiş, iz bırakmadan değil, iz bırakarak—çünkü bazı izler sevgidir, kaybolması gereken değil.',
  'Derken üç yaşlı ağaç bir gölge gibi önüne dikilmiş gibi görünmüş; dalları gökyüzüne uzanır, kökleri derinlere inmiş. Ağaçların arasından geçen ışık, çocukların elindeki fener gibi—karanlığı yok eder değil, karanlığı küçültür. Düşa içten bir soluk almış ve demiş ki—ben de kendi fenerimi yanımda taşıyorum; nefesim.',
  'Yıldızlar usulca bakar, rüyalar yumuşakça söyler… Bu son kez duyulduğunda, ezgi daha da yumuşamış; sanki gece son kılıfını çıkarıp battaniyeyi seriyormuş. Düşa gözlerini kapamış, kulaklarında hâlâ suyun, yaprakların, uzağın huzursuz olmayan sessizliği varmış.',
  'Ve sen, bu masalı dinleyen küçük yolcu, kendi yolunu da böyle nazikçe bulacaksın. Gece seni kucaklar—korkma, acele etme. Nefes al… bırak omuzların iner… bırak dünya biraz daha yumuşasın… İyi geceler, sevgili dinleyici… rüyanda da yıldızlar usulca baksın…',
].join('\n\n');

async function synthMp3(apiKey, voiceId, input) {
  const res = await fetch(TTS_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      text: input,
      voice_id: voiceId,
      language: 'tr',
      text_normalization: true,
      output_format: {
        codec: 'mp3',
        sample_rate: 44100,
        bit_rate: 128000,
      },
    }),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`${voiceId}: HTTP ${res.status} ${errText}`);
  }
  return Buffer.from(await res.arrayBuffer());
}

async function main() {
  const apiKey = process.env.XAI_API_KEY;
  if (!apiKey || !apiKey.trim()) {
    console.error(
      'XAI_API_KEY tanımlı değil. Örnek: npm run tts:xai-previews veya .env + node --env-file=python_files/.env … [--long|--fairytale]',
    );
    process.exit(1);
  }

  fs.mkdirSync(OUT_DIR, { recursive: true });

  if (FAIRYTALE_MODE && LONG_MODE) {
    console.warn('Not: hem --fairytale hem --long verildi; masal metni ve ara/eve/leo kullanılıyor (--fairytale öncelikli).');
  }

  let voices;
  let sample;
  let suffix;
  let modeLabel;

  if (FAIRYTALE_MODE) {
    voices = VOICES_FAIRYTALE;
    sample = SAMPLE_TEXT_TR_FAIRYTALE;
    suffix = '_preview_fairytale.mp3';
    modeLabel = 'masal (ara, eve, leo)';
  } else if (LONG_MODE) {
    voices = VOICES_LONG_DEFAULT;
    sample = SAMPLE_TEXT_TR_LONG;
    suffix = '_preview_long.mp3';
    modeLabel = 'uzun';
  } else {
    voices = VOICES_ALL;
    sample = SAMPLE_TEXT_TR_SHORT;
    suffix = '_preview.mp3';
    modeLabel = 'kısa';
  }

  let ok = 0;
  for (const voice of voices) {
    try {
      const buf = await synthMp3(apiKey.trim(), voice, sample);
      const filePath = path.join(OUT_DIR, `${voice}${suffix}`);
      fs.writeFileSync(filePath, buf);
      console.log(`OK ${voice} → ${filePath} (${buf.length} bytes)`);
      ok += 1;
    } catch (e) {
      console.error(String(e.message ?? e));
    }
  }

  console.log(`\nTamamlandı: ${ok}/${voices.length} dosya (${modeLabel}).`);
  if (ok === 0) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
