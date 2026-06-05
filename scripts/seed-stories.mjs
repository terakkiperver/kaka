import { createClient } from "@supabase/supabase-js";
import { readFileSync, readdirSync } from "fs";
import { join } from "path";

const SUPABASE_URL = "https://uaoceliprdmaenpamfzl.supabase.co";
const SERVICE_ROLE_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVhb2NlbGlwcmRtYWVucGFtZnpsIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3NTU2NDMwMSwiZXhwIjoyMDkxMTQwMzAxfQ.-CCc7n5WVonBhB5fwbE80opoqyVTGRcxtqiubocyx0k";

const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const STATIC_DIR = join(
  new URL(".", import.meta.url).pathname,
  "..",
  "python_files",
  "static"
);

const CUTOFF = new Date("2026-04-04T00:00:00Z");

const SEED_EMAIL = "seed@kaka.app";
const SEED_PASSWORD = "SeedUser2026!";

async function getOrCreateSeedUser() {
  const { data: list } = await supabase.auth.admin.listUsers();
  const existing = list?.users?.find((u) => u.email === SEED_EMAIL);
  if (existing) {
    console.log(`  Using existing seed user: ${existing.id}`);
    return existing.id;
  }

  const { data, error } = await supabase.auth.admin.createUser({
    email: SEED_EMAIL,
    password: SEED_PASSWORD,
    email_confirm: true,
  });
  if (error) throw new Error(`Failed to create seed user: ${error.message}`);
  console.log(`  Created seed user: ${data.user.id}`);
  return data.user.id;
}

function getStoryIds() {
  const storiesDir = join(STATIC_DIR, "stories");
  return readdirSync(storiesDir)
    .filter((f) => f.endsWith(".json"))
    .map((f) => f.replace(".json", ""))
    .filter((stem) => {
      const dateStr = stem.slice(0, 8);
      const y = dateStr.slice(0, 4);
      const m = dateStr.slice(4, 6);
      const d = dateStr.slice(6, 8);
      const fileDate = new Date(`${y}-${m}-${d}T00:00:00Z`);
      return fileDate >= CUTOFF;
    })
    .sort();
}

async function uploadFile(bucket, path, filePath, contentType) {
  const fileBuffer = readFileSync(filePath);
  const { error } = await supabase.storage
    .from(bucket)
    .upload(path, fileBuffer, { contentType, upsert: true });
  if (error) {
    console.error(`  WARN: upload ${bucket}/${path} failed: ${error.message}`);
    return null;
  }
  return path;
}

async function importStory(stem, userId) {
  const jsonPath = join(STATIC_DIR, "stories", `${stem}.json`);
  const meta = JSON.parse(readFileSync(jsonPath, "utf-8"));

  const audioFile = join(STATIC_DIR, "audio", `${stem}.mp3`);
  const imageExt = meta.cover_image_filename?.split(".").pop() || "jpg";
  const imageFile = join(STATIC_DIR, "images", `${stem}.${imageExt}`);

  const audioStoragePath = `${userId}/${stem}.mp3`;
  const imageStoragePath = `${userId}/${stem}.${imageExt}`;

  console.log(`  Uploading audio: ${stem}.mp3`);
  const audioPath = await uploadFile(
    "story-audio",
    audioStoragePath,
    audioFile,
    "audio/mpeg"
  );

  console.log(`  Uploading image: ${stem}.${imageExt}`);
  const imagePath = await uploadFile(
    "story-images",
    imageStoragePath,
    imageFile,
    `image/${imageExt === "png" ? "png" : "jpeg"}`
  );

  const { error } = await supabase.from("stories").insert({
    id: meta.story_id,
    user_id: userId,
    profile_id: null,
    title: meta.title,
    story_text: meta.story_text,
    cover_image_path: imagePath,
    audio_path: audioPath,
    audio_timeline: meta.audio_timeline,
    audio_duration_ms: meta.audio_duration_ms,
    preference_snapshot: meta.preference_snapshot,
    is_favorite: meta.is_favorite || false,
    generation_origin: meta.generation_origin,
    media_status: "ready",
    audio_skipped: false,
    content_language: "tr",
    created_at: meta.created_at,
  });

  if (error) {
    console.error(`  ERROR inserting story ${stem}: ${error.message}`);
    return false;
  }
  return true;
}

async function main() {
  console.log("=== Seed Stories Import ===\n");

  console.log("1. Setting up seed user...");
  const userId = await getOrCreateSeedUser();

  const stems = getStoryIds();
  console.log(`\n2. Found ${stems.length} stories after ${CUTOFF.toISOString().slice(0, 10)}:\n`);
  stems.forEach((s) => console.log(`   - ${s}`));

  let success = 0;
  let failed = 0;

  for (const stem of stems) {
    console.log(`\n3. Importing: ${stem}`);
    const ok = await importStory(stem, userId);
    if (ok) success++;
    else failed++;
  }

  console.log(`\n=== Done: ${success} imported, ${failed} failed ===`);
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
