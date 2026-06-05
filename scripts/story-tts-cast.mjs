#!/usr/bin/env node
/**
 * story-tts-cast — Parses a [Tag]-labelled story script and produces an editable
 * `casting.json` (speakers → role + language-pool voice + voice_settings, plus the
 * ordered script). Reusable for any text in the supported languages (tr/en/de/es).
 *
 * Usage:
 *   node scripts/story-tts-cast.mjs <input.txt> [options]
 *
 * Options:
 *   --lang   tr|en|de|es     (default: tr)
 *   --style  calm|playful|adventure   (default: calm)
 *   --model  <eleven model id>        (default: eleven_multilingual_v2)
 *   --gap    <ms between turns>       (default: 350)
 *   --name   <story folder name>      (default: input filename without extension)
 *   --out    <casting.json path>      (default: story_tts/<name>/casting.json)
 *   --male   "A,B"           force these speakers male
 *   --female "C,D"           force these speakers female
 *   --role   "Name=role,..." force a role per speaker
 *   --speed  <0.7..1.2>      override speed for all voice_settings
 *   --single-narrator        read every segment with one premade narrator voice
 *   --voice    <displayName> single-narrator voice by name (e.g. Maya)
 *   --voice-id <id>          single-narrator voice by ElevenLabs voice_id
 *
 * Input format: blocks like "[Anlatıcı] text..." — consecutive blocks become ordered
 * segments. A character with no spoken line never appears and gets no voice.
 */

import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { fileURLToPath } from 'url';
import {
  loadVoiceCastDefaults,
  resolveVoice,
  voiceSettingsForRole,
  VOICE_ROLE_WHITELIST,
} from './lib/voice-cast.mjs';
import { resolvePremadeVoice } from './lib/premade-narrators.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');

// ── arg parsing ──────────────────────────────────────────────────────────
function parseArgs(argv) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const key = a.slice(2);
      const val = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : 'true';
      out[key] = val;
    } else {
      out._.push(a);
    }
  }
  return out;
}

const args = parseArgs(process.argv.slice(2));
const inputPath = args._[0];
if (!inputPath) {
  console.error('Kullanım: node scripts/story-tts-cast.mjs <input.txt> [--lang tr] [--style calm] ...');
  process.exit(1);
}
if (!fs.existsSync(inputPath)) {
  console.error(`Girdi bulunamadı: ${inputPath}`);
  process.exit(1);
}

const LANG = (args.lang || 'tr').toLowerCase();
const STYLE = args.style || 'calm';
const MODEL = args.model || 'eleven_multilingual_v2';
const GAP_MS = Number(args.gap || 350);
const NAME = sanitizeName(args.name || path.basename(inputPath).replace(/\.[^.]+$/, ''));
const SINGLE_NARRATOR = args['single-narrator'] === 'true' || args['single-narrator'] === true;
const SPEED_OVERRIDE = args.speed && args.speed !== 'true' ? Number(args.speed) : null;

const inputAbs = path.isAbsolute(inputPath) ? inputPath : path.join(ROOT, inputPath);
const inputDir = path.dirname(inputAbs);
const storyTtsRoot = path.join(ROOT, 'story_tts');
const relFromStoryTts = path.relative(storyTtsRoot, inputDir);
const inStoryFolder = !relFromStoryTts.startsWith('..') && relFromStoryTts !== '';
const outputDirRel = inStoryFolder ? path.relative(ROOT, inputDir) : path.join('story_tts', NAME);

const OUT =
  args.out ||
  path.join(
    outputDirRel,
    SINGLE_NARRATOR ? `casting.${NAME}.single.json` : 'casting.json',
  );

function sanitizeName(s) {
  return String(s)
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '_')
    .replace(/^_+|_+$/g, '') || 'story';
}

function csvSet(v) {
  return new Set(
    String(v || '')
      .split(',')
      .map((x) => x.trim())
      .filter(Boolean),
  );
}

const forcedMale = csvSet(args.male);
const forcedFemale = csvSet(args.female);
const forcedRoles = {};
if (args.role && args.role !== 'true') {
  for (const pair of String(args.role).split(',')) {
    const [name, role] = pair.split('=').map((x) => x.trim());
    if (name && role) forcedRoles[name] = role;
  }
}

// ── role / gender inference dictionaries ───────────────────────────────────
const NARRATOR_ALIASES = new Set([
  'anlatıcı', 'anlatici', 'narrator', 'erzähler', 'erzahler', 'narrador', 'voiceover', 'vo',
]);
const CAREGIVER_ALIASES = new Set([
  'anne', 'baba', 'anneanne', 'babaanne', 'dede', 'nine', 'teyze', 'amca', 'hala', 'dayı', 'dayi',
  'mother', 'father', 'mom', 'mum', 'mommy', 'dad', 'daddy', 'grandma', 'grandpa', 'granny',
  'mutter', 'vater', 'oma', 'opa', 'mama', 'papa',
  'madre', 'padre', 'mamá', 'mama', 'papá', 'abuela', 'abuelo',
]);
// Large animals (kaplumbağa, fil, ayı, …) — animal_large cast pool
const ANIMAL_LARGE_KEYWORDS = [
  'kaplumbağa', 'kaplumbaga', 'turtle', 'tortoise', 'tortuga', 'elephant', 'fil', 'bear', 'ayı', 'ayi',
  'lion', 'aslan', 'whale', 'balina', 'horse', 'at',
];
// Wise guide / mentor (not large-animal roles above)
const GUIDE_KEYWORDS = [
  'bilge', 'usta', 'öğretmen', 'ogretmen', 'baykuş', 'baykus',
  'mentor', 'wizard', 'sage', 'owl', 'professor', 'meister', 'eule',
  'sabio', 'búho', 'buho', 'maestro',
];
const MALE_NAME_HINTS = new Set([
  'baba', 'dede', 'amca', 'dayı', 'dayi', 'father', 'dad', 'daddy', 'grandpa', 'opa', 'vater', 'padre', 'papá', 'papa', 'abuelo',
]);
const FEMALE_NAME_HINTS = new Set([
  'anne', 'anneanne', 'babaanne', 'nine', 'teyze', 'hala', 'mother', 'mom', 'mum', 'mommy', 'grandma', 'granny', 'oma', 'mutter', 'madre', 'mamá', 'mama', 'abuela',
]);

function inferRole(label) {
  if (forcedRoles[label] && VOICE_ROLE_WHITELIST.includes(forcedRoles[label])) {
    return forcedRoles[label];
  }
  const l = label.toLowerCase();
  if (NARRATOR_ALIASES.has(l)) return 'narrator';
  if (CAREGIVER_ALIASES.has(l)) return 'caregiver';
  for (const kw of ANIMAL_LARGE_KEYWORDS) {
    if (l.includes(kw)) return 'animal_large';
  }
  for (const kw of GUIDE_KEYWORDS) {
    if (l.includes(kw)) return 'guide_mentor';
  }
  return 'child_hero';
}

function inferGender(label, role) {
  if (forcedMale.has(label)) return 'male';
  if (forcedFemale.has(label)) return 'female';
  const l = label.toLowerCase();
  if (MALE_NAME_HINTS.has(l)) return 'male';
  if (FEMALE_NAME_HINTS.has(l)) return 'female';
  if (role === 'narrator') return 'female';
  if (role === 'caregiver') return 'female';
  if (role === 'guide_mentor') return 'male';
  if (role === 'animal_large') return 'male';
  return 'neutral';
}

// ── parse [Tag] blocks ─────────────────────────────────────────────────────
function parseScript(text) {
  const re = /\[([^\]\n]+)\]\s*/g;
  const marks = [];
  let m;
  while ((m = re.exec(text)) !== null) {
    marks.push({ label: m[1].trim(), contentStart: re.lastIndex, tagStart: m.index });
  }
  const segments = [];
  for (let i = 0; i < marks.length; i++) {
    const end = i + 1 < marks.length ? marks[i + 1].tagStart : text.length;
    const body = text.slice(marks[i].contentStart, end).replace(/\s+/g, ' ').trim();
    if (!body) continue;
    segments.push({ idx: segments.length + 1, speaker: marks[i].label, text: body });
  }
  return segments;
}

function loadInputText(filePath) {
  const abs = path.isAbsolute(filePath) ? filePath : path.join(ROOT, filePath);
  const ext = path.extname(abs).toLowerCase();
  if (ext === '.rtf') {
    return execSync(`textutil -convert txt -stdout ${JSON.stringify(abs)}`, {
      encoding: 'utf8',
    }).trim();
  }
  return fs.readFileSync(abs, 'utf8');
}

const raw = loadInputText(inputPath);
const V3_TAGGED_NARRATION = SINGLE_NARRATOR && MODEL === 'eleven_v3';

let script;
if (V3_TAGGED_NARRATION) {
  const body = raw.replace(/\r\n/g, '\n').trim();
  if (!body) {
    console.error('Girdi boş.');
    process.exit(1);
  }
  script = [{ idx: 1, speaker: 'Anlatıcı', text: body }];
} else {
  script = parseScript(raw);
  if (script.length === 0) {
    if (SINGLE_NARRATOR) {
      const body = raw.replace(/\r\n/g, '\n').trim();
      if (!body) {
        console.error('Girdi boş.');
        process.exit(1);
      }
      script = [{ idx: 1, speaker: 'Anlatıcı', text: body }];
    } else {
      console.error('Hiç [Etiket] bloğu bulunamadı. Format: "[Konuşmacı] metin..."');
      process.exit(1);
    }
  }
}

// unique speakers in first-appearance order
const speakerOrder = [];
const seen = new Set();
for (const seg of script) {
  if (!seen.has(seg.speaker)) {
    seen.add(seg.speaker);
    speakerOrder.push(seg.speaker);
  }
}

function applySpeed(settings) {
  if (SPEED_OVERRIDE == null || Number.isNaN(SPEED_OVERRIDE)) return settings;
  return { ...settings, speed: SPEED_OVERRIDE };
}

// ── assign voices ──────────────────────────────────────────────────────────
const voices = {};

if (SINGLE_NARRATOR) {
  // One premade narrator voice for every speaker; segments/gaps stay intact.
  const picked = resolvePremadeVoice(LANG, { voiceId: args['voice-id'], displayName: args.voice });
  const settings = applySpeed(voiceSettingsForRole('narrator', STYLE));
  for (const speaker of speakerOrder) {
    voices[speaker] = {
      role: 'narrator',
      gender: picked.gender,
      voice_id: picked.voiceId,
      source_key: `PREMADE_NARRATOR_${LANG.toUpperCase()}_${picked.displayName.toUpperCase()}`,
      voice_settings: settings,
    };
  }
} else {
  const castDefaults = loadVoiceCastDefaults();
  const usedVoiceIds = new Set();
  for (const speaker of speakerOrder) {
    const role = inferRole(speaker);
    const gender = inferGender(speaker, role);
    const resolved = resolveVoice({ castDefaults, lang: LANG, role, gender, speaker, usedVoiceIds });
    usedVoiceIds.add(resolved.voice_id);
    voices[speaker] = {
      role,
      gender,
      voice_id: resolved.voice_id,
      source_key: resolved.source_key,
      voice_settings: applySpeed(voiceSettingsForRole(role, STYLE)),
    };
  }
}

const casting = {
  meta: {
    language_code: LANG,
    model_id: MODEL,
    read_aloud_style: STYLE,
    gap_ms: GAP_MS,
    concurrency: 4,
    ...(SINGLE_NARRATOR ? { mode: 'single_narrator' } : {}),
    output: path.join(
      outputDirRel,
      SINGLE_NARRATOR ? `${NAME}_single_narrator.mp3` : `${NAME}.mp3`,
    ),
  },
  voices,
  script,
};

const outAbs = path.isAbsolute(OUT) ? OUT : path.join(ROOT, OUT);
fs.mkdirSync(path.dirname(outAbs), { recursive: true });
fs.writeFileSync(outAbs, JSON.stringify(casting, null, 2) + '\n', 'utf8');

console.log(`casting.json yazıldı: ${path.relative(ROOT, outAbs)}`);
console.log(
  `Dil: ${LANG} | Stil: ${STYLE} | Model: ${MODEL} | Segment: ${script.length}` +
    (SINGLE_NARRATOR ? ' | Mod: tek narrator' : '') +
    (SPEED_OVERRIDE != null ? ` | Hız: ${SPEED_OVERRIDE}` : ''),
);
console.log('Konuşmacı → rol / cinsiyet / voice_id:');
for (const sp of speakerOrder) {
  const v = voices[sp];
  console.log(`  ${sp.padEnd(14)} ${v.role.padEnd(14)} ${v.gender.padEnd(8)} ${v.voice_id}`);
}
console.log('\nİncele/düzenle, sonra: node scripts/generate-story-tts.mjs ' + path.relative(ROOT, outAbs));
