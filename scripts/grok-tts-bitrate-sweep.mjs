#!/usr/bin/env node
/**
 * xAI Grok TTS — aynı metin/ses ile farklı MP3 bit_rate (ve isteğe bağlı sample_rate) üretir.
 * Uygulama varsayılanı: mp3 @ 44100 Hz; bit_rate env ile 128000 (generate-audio-low / stream-tts-low).
 *
 * Gerekli: XAI_API_KEY
 *
 * Örnekler:
 *   npm run tts:grok-bitrate-sweep
 *   npm run tts:grok-bitrate-sweep -- --voice leo --bitrates 32000,64000,96000,128000,192000
 *   node --env-file=.env scripts/grok-tts-bitrate-sweep.mjs --text-file ./my-snippet.txt
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');
const DEFAULT_OUT = path.join(ROOT, 'grok_bitrate_tests');

const TTS_URL = 'https://api.x.ai/v1/tts';

const DEFAULT_BIT_RATES = [32000, 64000, 96000, 128000, 192000];
const DEFAULT_SAMPLE_RATE = 44100;

/** Kısa TR örnek (hızlı A/B). */
const SAMPLE_TEXT_TR_SHORT =
  '<slow>Arda, küçücük bulut tohumunu parmağıyla dürttü.</slow> <slow>"Hadi ama… Neden bu kadar yavaşsın?"</slow> ' +
  '<slow>Usta Elif yanına usulca yaklaştı.</slow> <slow><emphasis>Belki de dürtülmekten pek hoşlanmıyordur,</emphasis> dedi yumuşakça.</slow>';

function parseArgs(argv) {
  const opts = {
    voice: 'leo',
    language: 'tr',
    sampleRate: DEFAULT_SAMPLE_RATE,
    bitRates: [...DEFAULT_BIT_RATES],
    text: SAMPLE_TEXT_TR_SHORT,
    outDir: DEFAULT_OUT,
    speed: 1,
    textNormalization: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--voice' && argv[i + 1]) opts.voice = argv[++i].toLowerCase();
    else if (a === '--language' && argv[i + 1]) opts.language = argv[++i];
    else if (a === '--sample-rate' && argv[i + 1]) opts.sampleRate = Number(argv[++i]);
    else if (a === '--bitrates' && argv[i + 1]) {
      opts.bitRates = argv[++i].split(',').map((s) => Number(s.trim())).filter(Number.isFinite);
    }
    else if (a === '--out-dir' && argv[i + 1]) opts.outDir = path.resolve(argv[++i]);
    else if (a === '--text-file' && argv[i + 1]) {
      opts.text = fs.readFileSync(path.resolve(argv[++i]), 'utf8').trim();
    }
    else if (a === '--speed' && argv[i + 1]) opts.speed = Number(argv[++i]);
    else if (a === '--text-normalization') opts.textNormalization = true;
    else if (a === '--help' || a === '-h') {
      console.log(`
Usage: node scripts/grok-tts-bitrate-sweep.mjs [options]

  --voice leo              xAI voice_id (default: leo)
  --language tr            BCP-47 (default: tr)
  --sample-rate 44100      MP3 sample rate (default: 44100)
  --bitrates 32000,128000  Comma-separated bit rates (default: 32k–192k sweep)
  --text-file PATH         TTS input (e.g. console markup paste)
  --out-dir PATH           Output folder (default: grok_bitrate_tests/)
  --speed 1                xAI speed 0.7–1.5 (default: 1)
  --text-normalization     Enable xAI text_normalization (default: off, matches Edge)
`);
      process.exit(0);
    }
  }

  if (!opts.text) throw new Error('Empty text');
  if (!opts.bitRates.length) throw new Error('No bit rates');
  if (!Number.isFinite(opts.sampleRate)) throw new Error('Invalid --sample-rate');
  return opts;
}

async function synthMp3(apiKey, opts, bitRate) {
  const res = await fetch(TTS_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      text: opts.text,
      voice_id: opts.voice,
      language: opts.language,
      text_normalization: opts.textNormalization,
      speed: opts.speed,
      output_format: {
        codec: 'mp3',
        sample_rate: opts.sampleRate,
        bit_rate: bitRate,
      },
    }),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`HTTP ${res.status}: ${errText.slice(0, 400)}`);
  }
  return Buffer.from(await res.arrayBuffer());
}

function fileName(opts, bitRate) {
  return `${opts.voice}_${opts.language}_sr${opts.sampleRate}_br${bitRate}.mp3`;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const apiKey = process.env.XAI_API_KEY?.trim();
  if (!apiKey) {
    console.error('XAI_API_KEY gerekli. Örnek: node --env-file=.env scripts/grok-tts-bitrate-sweep.mjs');
    process.exit(1);
  }

  fs.mkdirSync(opts.outDir, { recursive: true });
  const manifest = {
    createdAt: new Date().toISOString(),
    voice: opts.voice,
    language: opts.language,
    sample_rate: opts.sampleRate,
    speed: opts.speed,
    text_normalization: opts.textNormalization,
    textChars: opts.text.length,
    bit_rates: [],
  };

  console.log(`Output: ${opts.outDir}`);
  console.log(`Voice: ${opts.voice}, language: ${opts.language}, sample_rate: ${opts.sampleRate}`);
  console.log(`Bit rates: ${opts.bitRates.join(', ')}`);
  console.log(`Text length: ${opts.text.length} chars\n`);

  for (const bitRate of opts.bitRates) {
    const name = fileName(opts, bitRate);
    const outPath = path.join(opts.outDir, name);
    try {
      const buf = await synthMp3(apiKey, opts, bitRate);
      fs.writeFileSync(outPath, buf);
      const kb = (buf.length / 1024).toFixed(1);
      console.log(`OK  ${bitRate} bps → ${name} (${kb} KB)`);
      manifest.bit_rates.push({
        bit_rate: bitRate,
        file: name,
        bytes: buf.length,
        kb: Number(kb),
      });
    } catch (e) {
      console.error(`FAIL ${bitRate} bps: ${e.message ?? e}`);
      manifest.bit_rates.push({ bit_rate: bitRate, error: String(e.message ?? e) });
    }
  }

  const manifestPath = path.join(opts.outDir, 'manifest.json');
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
  console.log(`\nManifest: ${manifestPath}`);
  console.log('Aynı metinle sırayla dinleyerek kalite / sıkıştırma farkını kıyaslayın.');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
