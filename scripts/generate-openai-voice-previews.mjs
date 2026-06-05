#!/usr/bin/env node
/**
 * Türkçe örnek metin + gpt-4o-mini-tts ile OpenAI built-in sesler için MP3 önizleme üretir.
 *
 * Gerekli: OPENAI_API_KEY
 *
 * Kısa (tüm 13 ses):  OPENAI_API_KEY=sk-... node scripts/generate-openai-voice-previews.mjs
 * Uzun (alloy,fable,nova,shimmer):  OPENAI_API_KEY=sk-... node scripts/generate-openai-voice-previews.mjs --long
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'assets', 'sounds', 'openai_voice_previews');

const LONG_MODE = process.argv.includes('--long');

/** gpt-4o-mini-tts ile kullanılabilen built-in ses id’leri (API dokümantasyonu). */
const VOICES_ALL = [
  'alloy',
  'ash',
  'ballad',
  'coral',
  'echo',
  'fable',
  'nova',
  'onyx',
  'sage',
  'shimmer',
  'verse',
  'marin',
  'cedar',
];

const VOICES_LONG_DEFAULT = ['alloy', 'fable', 'nova', 'shimmer'];

const MODEL = 'gpt-4o-mini-tts';

/**
 * Türkçe telaffuzu zorlayan sesler + çocuk hikâyesi ritmi (kısa).
 */
const SAMPLE_TEXT_TR_SHORT =
  'Merhaba küçük dostum. Bu gece gökyüzünde yıldızlar nazikçe parlıyor—sıcacık bir örtünün altında güvenle uyuyabilirsin. ' +
  'Yarın sabah kuşlar şarkı söyleyecek; güneş de yumuşakça doğacak. İyi geceler.';

/**
 * Uzun önizleme — paragraflı anlatım, doğal rakamlar,isim,sohbet tadı,Türkçe harfleri bol.
 * (gpt-4o-mini-tts input uyumu için ~birkaç bin karakter altında.)
 */
const SAMPLE_TEXT_TR_LONG = [
  'Uzun zaman önce, küçük bir köyün hemen yanı başındaki çayırda yaşayan cesur bir kızıl tilki vardı. Köy çocukları ona sıcak bir isim takmıştı: Pırıl. Pırıl, sabah olduğunda çiğ tanelerinin üstünden yumuşak adımlarla geçer, öğle vakti gölgesinde serinleyen bağrı deliği ağacının altına uzanırdı.',
  'Bir gece gökyüzü mora boyanmış, rüzgâr ısıtılmış bir atkı misali yumuşayıp durmuştu. Pırıl burnunu kaldırdı; uzaktan üç yıldızın bir sıra oluşturduğunu seçti—Işık sanki düşük bir sesle fısıldıyordu: Sakin ol, yarın daha aydınlık bir şafak gelecek.',
  'Ertesi sabah güneş yedi yüz adım ötedeki tepenin arkasından doğdu. Büyükanne Leyla, bağda bağır çürük topluyordu. Pırıl yanından geçtiğinde büyükanneciği gülümseyerek, “Haydi birazcık su içelim; sıcaktan sonra serin su en güzel ikramdır,” dedi. Tilki kulaklarını iki yana açıp rahatça nefes aldı.',
  'Öğleden sonra yağmur inceden çiselemeye başladı. Çocuklar avluda bir, iki, üç diye sıçrayarak su birikintilerine dokundu—hiçbir şey abartılı değildi; sadece yağmurun melodisi evlerin bacasından yükselerek uzağa doğru yayılıyordu. Köy bekçisi Mehmet çıngırağını hafifçe sallayıp güven mesajını tekrarladı.',
  'Akşam olunca Pırıl, çınarın kökünde kıvrıldı ve burnunu patilerinin arasına gömdü. Uyku, rüzgârla gelen sıcak bir öpücük gibi yavaşça çöktü göz kapaklarına. Son cümlesi yıldızlar kadar sakindi: İyi ki bu köyün yanı başındayım—iyi geceler, küçük dünya.',
].join('\n\n');

async function synthMp3(apiKey, voice, input) {
  const res = await fetch('https://api.openai.com/v1/audio/speech', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: MODEL,
      voice,
      input,
      response_format: 'mp3',
    }),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`${voice}: HTTP ${res.status} ${errText}`);
  }
  return Buffer.from(await res.arrayBuffer());
}

async function main() {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey || !apiKey.trim()) {
    console.error(
      'OPENAI_API_KEY tanımlı değil. Örnek: OPENAI_API_KEY=sk-... node scripts/generate-openai-voice-previews.mjs [--long]',
    );
    process.exit(1);
  }

  fs.mkdirSync(OUT_DIR, { recursive: true });

  const voices = LONG_MODE ? VOICES_LONG_DEFAULT : VOICES_ALL;
  const sample = LONG_MODE ? SAMPLE_TEXT_TR_LONG : SAMPLE_TEXT_TR_SHORT;
  const suffix = LONG_MODE ? '_preview_long.mp3' : '_preview.mp3';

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

  console.log(`\nTamamlandı: ${ok}/${voices.length} dosya (${LONG_MODE ? 'uzun mod' : 'kısa mod'}).`);
  if (ok === 0) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
