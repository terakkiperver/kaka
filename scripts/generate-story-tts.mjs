#!/usr/bin/env node
/**
 * generate-story-tts — Reads a casting.json (from story-tts-cast.mjs), synthesises
 * one mp3 clip per script segment via the ElevenLabs TTS API, then concatenates them
 * (with a configurable silence gap) into a single story mp3 using ffmpeg.
 *
 * When casting.meta.mode === "single_narrator", all script segments are merged into
 * one text block and sent as a single ElevenLabs request (no per-segment gaps).
 *
 * Usage:
 *   node scripts/generate-story-tts.mjs <casting.json> [--force]
 *
 *   --force   re-generate clips even if a valid (>1KB) clip already exists
 *
 * Requires: ELEVENLABS_API_KEY (read from .env or environment) and ffmpeg on PATH.
 * Idempotent: existing valid clips are skipped, so a rerun only fills the gaps.
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawnSync } from 'child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');

const ELEVEN_BASE = 'https://api.elevenlabs.io/v1/text-to-speech';
const OUTPUT_FORMAT = 'mp3_44100_128';
const MIN_CLIP_BYTES = 1024;
/** Per-request text limits (ElevenLabs docs). */
const MODEL_CHAR_LIMIT = {
  eleven_v3: 5000,
  eleven_multilingual_v2: 10000,
  eleven_flash_v2_5: 40000,
};

// ── args ───────────────────────────────────────────────────────────────────
const argv = process.argv.slice(2);
const FORCE = argv.includes('--force');
const castingPath = argv.find((a) => !a.startsWith('--'));
if (!castingPath) {
  console.error('Kullanım: node scripts/generate-story-tts.mjs <casting.json> [--force]');
  process.exit(1);
}
const castingAbs = path.isAbsolute(castingPath) ? castingPath : path.join(process.cwd(), castingPath);
if (!fs.existsSync(castingAbs)) {
  console.error(`casting.json bulunamadı: ${castingAbs}`);
  process.exit(1);
}

// ── .env loader (ELEVENLABS_API_KEY) ─────────────────────────────────────────
function loadEnvKey(key) {
  if (process.env[key]) return process.env[key];
  const envPath = path.join(ROOT, '.env');
  if (!fs.existsSync(envPath)) return null;
  for (const line of fs.readFileSync(envPath, 'utf8').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq < 0) continue;
    if (trimmed.slice(0, eq).trim() === key) {
      return trimmed.slice(eq + 1).trim().replace(/^['"]|['"]$/g, '');
    }
  }
  return null;
}

const API_KEY = loadEnvKey('ELEVENLABS_API_KEY');
if (!API_KEY) {
  console.error('ELEVENLABS_API_KEY tanımlı değil (.env veya ortam değişkeni).');
  process.exit(1);
}

function hasFfmpeg() {
  const r = spawnSync('ffmpeg', ['-version'], { stdio: 'ignore' });
  return r.status === 0;
}

// ── load casting ─────────────────────────────────────────────────────────────
const casting = JSON.parse(fs.readFileSync(castingAbs, 'utf8'));
const meta = casting.meta || {};
const voices = casting.voices || {};
const script = casting.script || [];
const langCode = meta.language_code || 'tr';
const modelId = meta.model_id || 'eleven_multilingual_v2';
const gapMs = Number(meta.gap_ms ?? 350);
const concurrency = Math.max(1, Number(meta.concurrency ?? 4));

if (script.length === 0) {
  console.error('casting.json içinde script segmenti yok.');
  process.exit(1);
}
for (const seg of script) {
  if (!voices[seg.speaker]) {
    console.error(`Segment ${seg.idx}: "${seg.speaker}" için voices girişi yok.`);
    process.exit(1);
  }
}

const baseDir = path.dirname(castingAbs);
const clipsDir = path.join(baseDir, 'clips');
fs.mkdirSync(clipsDir, { recursive: true });

const finalOut = path.join(baseDir, path.basename(meta.output || 'story.mp3'));
const isSingleNarrator = meta.mode === 'single_narrator';
const singleClipPath = path.join(clipsDir, '_single_narrator_full.mp3');

function safe(s) {
  return String(s).replace(/[^\p{L}\p{N}_-]+/gu, '_');
}
function clipPath(seg) {
  return path.join(clipsDir, `${String(seg.idx).padStart(4, '0')}_${safe(seg.speaker)}.mp3`);
}
function isValidClip(p) {
  try {
    return fs.statSync(p).size > MIN_CLIP_BYTES;
  } catch {
    return false;
  }
}

function charLimitForModel(model) {
  return MODEL_CHAR_LIMIT[model] ?? 10000;
}

/** Split on paragraph breaks so each chunk stays under the model limit. */
function splitTextIntoChunks(text, limit) {
  const trimmed = text.trim();
  if (trimmed.length <= limit) return [trimmed];

  const paragraphs = trimmed.split(/\n\n+/).map((p) => p.trim()).filter(Boolean);
  const chunks = [];
  let current = '';

  for (const para of paragraphs) {
    const candidate = current ? `${current}\n\n${para}` : para;
    if (candidate.length <= limit) {
      current = candidate;
      continue;
    }
    if (current) chunks.push(current);
    if (para.length <= limit) {
      current = para;
      continue;
    }
    // Rare: single paragraph exceeds limit — split on sentence boundaries.
    const sentences = para.match(/[^.!?…]+[.!?…]+[\s"]*|[^.!?…]+$/g) ?? [para];
    current = '';
    for (const sent of sentences.map((s) => s.trim()).filter(Boolean)) {
      const next = current ? `${current} ${sent}` : sent;
      if (next.length <= limit) {
        current = next;
      } else {
        if (current) chunks.push(current);
        current = sent.length <= limit ? sent : sent.slice(0, limit);
      }
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

function contextSnippet(text, maxLen = 400) {
  const t = text.trim();
  if (t.length <= maxLen) return t;
  return t.slice(-maxLen);
}

async function callTts({ voiceId, voiceSettings, text, previousText, nextText }) {
  const body = {
    text,
    language_code: langCode,
    model_id: modelId,
    voice_settings: voiceSettings,
  };
  // eleven_v3 does not support previous_text / next_text (API validation_error).
  if (modelId !== 'eleven_v3') {
    if (previousText) body.previous_text = previousText;
    if (nextText) body.next_text = nextText;
  }

  const url = `${ELEVEN_BASE}/${encodeURIComponent(voiceId)}?output_format=${OUTPUT_FORMAT}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'xi-api-key': API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const txt = await res.text().catch(() => '');
    return { ok: false, status: res.status, detail: txt.slice(0, 2000) };
  }
  const buf = Buffer.from(await res.arrayBuffer());
  return { ok: true, buf };
}

async function synthOne(seg) {
  const out = clipPath(seg);
  if (!FORCE && isValidClip(out)) return { seg, status: 'skip' };

  const v = voices[seg.speaker];
  const body = {
    text: seg.text,
    language_code: langCode,
    model_id: modelId,
    voice_settings: v.voice_settings,
  };
  const url = `${ELEVEN_BASE}/${encodeURIComponent(v.voice_id)}?output_format=${OUTPUT_FORMAT}`;
  let res;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'xi-api-key': API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch (err) {
    return { seg, status: 'error', detail: `fetch: ${err?.message ?? err}` };
  }
  if (!res.ok) {
    const txt = await res.text().catch(() => '');
    const errFile = out.replace(/\.mp3$/, `.http_${res.status}.txt`);
    fs.writeFileSync(errFile, txt.slice(0, 2000), 'utf8');
    return { seg, status: 'error', detail: `HTTP ${res.status} (${path.basename(errFile)})` };
  }
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(out, buf);
  return { seg, status: 'ok', bytes: buf.length };
}

// ── bounded-concurrency runner ──────────────────────────────────────────────
async function runPool(items, limit, worker) {
  const results = new Array(items.length);
  let next = 0;
  async function lane() {
    while (true) {
      const i = next++;
      if (i >= items.length) return;
      results[i] = await worker(items[i]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, lane));
  return results;
}

async function synthSingleNarrator() {
  if (!FORCE && isValidClip(finalOut)) {
    return { status: 'skip', detail: 'final mp3 already exists' };
  }

  const fullText = script.map((seg) => seg.text.trim()).filter(Boolean).join('\n\n');
  if (!fullText) {
    return { status: 'error', detail: 'empty merged text' };
  }

  const speaker = script[0].speaker;
  const v = voices[speaker];
  const limit = charLimitForModel(modelId);
  const chunks = splitTextIntoChunks(fullText, limit);
  const partPaths = [];

  for (let i = 0; i < chunks.length; i++) {
    const partPath =
      chunks.length === 1
        ? singleClipPath
        : path.join(clipsDir, `_single_narrator_part_${String(i + 1).padStart(2, '0')}.mp3`);

    if (!FORCE && isValidClip(partPath)) {
      partPaths.push(partPath);
      continue;
    }

    const previousText = i > 0 ? contextSnippet(chunks[i - 1]) : undefined;
    const nextText = i + 1 < chunks.length ? chunks[i + 1].slice(0, 400) : undefined;

    let result;
    try {
      result = await callTts({
        voiceId: v.voice_id,
        voiceSettings: v.voice_settings,
        text: chunks[i],
        previousText,
        nextText,
      });
    } catch (err) {
      return { status: 'error', detail: `fetch part ${i + 1}: ${err?.message ?? err}` };
    }

    if (!result.ok) {
      const errFile = partPath.replace(/\.mp3$/, `.http_${result.status}.txt`);
      fs.writeFileSync(errFile, result.detail, 'utf8');
      return {
        status: 'error',
        detail: `part ${i + 1}/${chunks.length} HTTP ${result.status} (${path.basename(errFile)})`,
      };
    }
    fs.writeFileSync(partPath, result.buf);
    partPaths.push(partPath);
    if (chunks.length > 1) {
      console.log(`  parça ${i + 1}/${chunks.length} — ${chunks[i].length} karakter, ${Math.round(result.buf.length / 1024)} KB`);
    }
  }

  if (partPaths.length === 1) {
    fs.copyFileSync(partPaths[0], finalOut);
    return { status: 'ok', bytes: fs.statSync(finalOut).size, chars: fullText.length, parts: 1 };
  }

  if (!hasFfmpeg()) {
    return { status: 'error', detail: 'ffmpeg gerekli (v3 parça birleştirme)' };
  }

  const listPath = path.join(clipsDir, '_single_concat.txt');
  const listLines = partPaths.map((p) => `file '${p.replace(/'/g, "'\\''")}'`);
  fs.writeFileSync(listPath, listLines.join('\n') + '\n', 'utf8');

  const r = spawnSync(
    'ffmpeg',
    ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', listPath,
      '-c:a', 'libmp3lame', '-b:a', '128k', '-ar', '44100', '-ac', '1', finalOut],
    { stdio: 'inherit' },
  );
  fs.rmSync(listPath, { force: true });
  if (r.status !== 0) {
    return { status: 'error', detail: 'ffmpeg concat failed' };
  }

  return { status: 'ok', bytes: fs.statSync(finalOut).size, chars: fullText.length, parts: chunks.length };
}

async function main() {
  if (isSingleNarrator) {
    const speaker = script[0]?.speaker;
    const v = voices[speaker];
    const limit = charLimitForModel(modelId);
    const mergedLen = script.map((s) => s.text.trim()).join('\n\n').length;
    const estParts = mergedLen > limit ? Math.ceil(mergedLen / limit) : 1;
    console.log(
      `Mod: single_narrator | metin: ${mergedLen} karakter` +
        (estParts > 1 ? ` → ~${estParts} parça (limit ${limit})` : ' → 1 istek') +
        ` | dil: ${langCode} | model: ${modelId} | voice: ${v?.voice_id ?? '?'}`,
    );
    const result = await synthSingleNarrator();
    if (result.status === 'skip') {
      console.log('Atlandı — final mp3 zaten var (--force ile yeniden üret).');
      console.log(`Teslim: ${path.relative(ROOT, finalOut)}`);
      return;
    }
    if (result.status === 'error') {
      console.error(`HATA: ${result.detail}`);
      process.exit(2);
    }
    const sizeKb = Math.round(fs.statSync(finalOut).size / 1024);
    console.log(
      `TTS bitti — ${result.chars} karakter` +
        (result.parts > 1 ? `, ${result.parts} parça birleştirildi` : '') +
        `, ${sizeKb} KB`,
    );
    console.log(`\nTeslim: ${path.relative(ROOT, finalOut)} (${sizeKb} KB)`);
    return;
  }

  console.log(`Segment: ${script.length} | dil: ${langCode} | model: ${modelId} | paralel: ${concurrency}`);
  const results = await runPool(script, concurrency, synthOne);

  let ok = 0;
  let skip = 0;
  const failures = [];
  for (const r of results) {
    if (r.status === 'ok') ok++;
    else if (r.status === 'skip') skip++;
    else {
      failures.push(r);
      console.error(`  HATA [${r.seg.idx}] ${r.seg.speaker} (${voices[r.seg.speaker].voice_id}): ${r.detail}`);
    }
  }
  console.log(`TTS bitti — yeni: ${ok}, atlanan: ${skip}, hata: ${failures.length}`);

  if (failures.length > 0) {
    const badVoices = [...new Set(failures.map((f) => `${f.seg.speaker}=${voices[f.seg.speaker].voice_id}`))];
    console.error('\nBazı segmentler üretilemedi. Eksik sesleri casting.json içinde değiştirip tekrar çalıştır (idempotent).');
    console.error('Sorunlu konuşmacı=voice_id: ' + badVoices.join(', '));
    process.exit(2);
  }

  // ── concat with silence gap ───────────────────────────────────────────────
  if (!hasFfmpeg()) {
    console.warn('\nffmpeg bulunamadı; klipler üretildi ama birleştirilemedi.');
    console.warn(`Klipler: ${path.relative(ROOT, clipsDir)}`);
    return;
  }

  const silencePath = path.join(clipsDir, `_silence_${gapMs}ms.mp3`);
  if (!isValidClip(silencePath)) {
    const sec = (gapMs / 1000).toFixed(3);
    const r = spawnSync(
      'ffmpeg',
      ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=mono',
        '-t', sec, '-c:a', 'libmp3lame', '-b:a', '128k', '-ar', '44100', '-ac', '1', silencePath],
      { stdio: 'inherit' },
    );
    if (r.status !== 0) {
      console.error('Sessizlik klibi üretilemedi.');
      process.exit(3);
    }
  }

  const listLines = [];
  script.forEach((seg, i) => {
    if (i > 0 && gapMs > 0) listLines.push(`file '${silencePath.replace(/'/g, "'\\''")}'`);
    listLines.push(`file '${clipPath(seg).replace(/'/g, "'\\''")}'`);
  });
  const listPath = path.join(clipsDir, '_concat.txt');
  fs.writeFileSync(listPath, listLines.join('\n') + '\n', 'utf8');

  const r = spawnSync(
    'ffmpeg',
    ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', listPath,
      '-c:a', 'libmp3lame', '-b:a', '128k', '-ar', '44100', '-ac', '1', finalOut],
    { stdio: 'inherit' },
  );
  fs.rmSync(listPath, { force: true });
  if (r.status !== 0) {
    console.error('Birleştirme (ffmpeg concat) başarısız.');
    process.exit(3);
  }

  const sizeKb = Math.round(fs.statSync(finalOut).size / 1024);
  console.log(`\nTeslim: ${path.relative(ROOT, finalOut)} (${sizeKb} KB)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
