import * as SQLite from 'expo-sqlite';

const DB_NAME = 'kaka_cache.db';

let db: SQLite.SQLiteDatabase | null = null;

export async function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!db) {
    db = await SQLite.openDatabaseAsync(DB_NAME);
    await initSchema(db);
  }
  return db;
}

async function initSchema(database: SQLite.SQLiteDatabase) {
  await database.execAsync(`
    CREATE TABLE IF NOT EXISTS cached_stories (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      profile_id TEXT,
      title TEXT,
      story_text TEXT NOT NULL,
      audio_timeline TEXT,
      audio_duration_ms INTEGER,
      preference_snapshot TEXT,
      is_favorite INTEGER DEFAULT 0,
      generation_origin TEXT,
      media_status TEXT,
      audio_skipped INTEGER DEFAULT 0,
      content_language TEXT DEFAULT 'tr',
      created_at TEXT,
      updated_at TEXT,
      cover_image_local_path TEXT,
      audio_local_path TEXT,
      last_synced_at TEXT
    );
    CREATE TABLE IF NOT EXISTS sync_meta (
      key TEXT PRIMARY KEY,
      value TEXT
    );
  `);
  try {
    await database.execAsync('ALTER TABLE cached_stories ADD COLUMN story_text_tts TEXT;');
  } catch {
    /* column already exists */
  }
  try {
    await database.execAsync('ALTER TABLE cached_stories ADD COLUMN generation_prompts TEXT;');
  } catch {
    /* column already exists */
  }
  try {
    await database.execAsync('ALTER TABLE cached_stories ADD COLUMN story_text_fish_tts TEXT;');
  } catch {
    /* column already exists */
  }
}

export async function upsertLocalStory(story: any): Promise<void> {
  const database = await getDb();
  await database.runAsync(
    `INSERT OR REPLACE INTO cached_stories (
      id, user_id, profile_id, title, story_text, story_text_tts, story_text_fish_tts, audio_timeline,
      audio_duration_ms, preference_snapshot, generation_prompts, is_favorite, generation_origin,
      media_status, audio_skipped, content_language, created_at, updated_at, last_synced_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      story.id ?? story.story_id,
      story.user_id,
      story.profile_id ?? null,
      story.title ?? null,
      story.story_text,
      story.story_text_tts ?? null,
      story.story_text_fish_tts ?? null,
      story.audio_timeline ? JSON.stringify(story.audio_timeline) : null,
      story.audio_duration_ms ?? null,
      story.preference_snapshot ? JSON.stringify(story.preference_snapshot) : null,
      story.generation_prompts ? JSON.stringify(story.generation_prompts) : null,
      story.is_favorite ? 1 : 0,
      story.generation_origin ?? null,
      story.media_status ?? null,
      story.audio_skipped ? 1 : 0,
      story.content_language ?? 'tr',
      story.created_at ?? new Date().toISOString(),
      story.updated_at ?? new Date().toISOString(),
      new Date().toISOString(),
    ]
  );
}

export async function getLocalStory(storyId: string): Promise<any | null> {
  const database = await getDb();
  const row = await database.getFirstAsync(
    'SELECT * FROM cached_stories WHERE id = ?',
    [storyId]
  );
  if (!row) return null;
  return deserializeStoryRow(row);
}

export async function getAllLocalStories(params?: {
  profileId?: string;
  isFavorite?: boolean;
  limit?: number;
  offset?: number;
}): Promise<{ stories: any[]; total: number }> {
  const database = await getDb();
  let where = 'WHERE 1=1';
  const args: any[] = [];
  if (params?.profileId) { where += ' AND profile_id = ?'; args.push(params.profileId); }
  if (params?.isFavorite !== undefined) { where += ' AND is_favorite = ?'; args.push(params.isFavorite ? 1 : 0); }

  const countRow = await database.getFirstAsync(`SELECT COUNT(*) as cnt FROM cached_stories ${where}`, args);
  const total = (countRow as any)?.cnt ?? 0;

  const limit = params?.limit ?? 20;
  const offset = params?.offset ?? 0;
  const rows = await database.getAllAsync(
    `SELECT * FROM cached_stories ${where} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
    [...args, limit, offset]
  );
  return { stories: rows.map(deserializeStoryRow), total };
}

export async function getAllLocalStoryIds(): Promise<string[]> {
  const database = await getDb();
  const rows = await database.getAllAsync('SELECT id FROM cached_stories');
  return rows.map((r: any) => r.id);
}

export async function deleteLocalStory(storyId: string): Promise<void> {
  const database = await getDb();
  await database.runAsync('DELETE FROM cached_stories WHERE id = ?', [storyId]);
}

export async function updateLocalStoryField(storyId: string, field: string, value: any): Promise<void> {
  const database = await getDb();
  await database.runAsync(`UPDATE cached_stories SET ${field} = ? WHERE id = ?`, [value, storyId]);
}

export async function updateLocalStoryMediaPath(storyId: string, type: 'audio' | 'image', localPath: string): Promise<void> {
  const field = type === 'audio' ? 'audio_local_path' : 'cover_image_local_path';
  await updateLocalStoryField(storyId, field, localPath);
}

export async function clearAllLocalMediaPaths(): Promise<void> {
  const database = await getDb();
  await database.runAsync('UPDATE cached_stories SET audio_local_path = NULL, cover_image_local_path = NULL');
}

export async function getLastSyncTimestamp(): Promise<string | null> {
  const database = await getDb();
  const row = await database.getFirstAsync(
    "SELECT value FROM sync_meta WHERE key = 'last_sync_timestamp'"
  );
  return (row as any)?.value ?? null;
}

export async function setLastSyncTimestamp(ts: string): Promise<void> {
  const database = await getDb();
  await database.runAsync(
    "INSERT OR REPLACE INTO sync_meta (key, value) VALUES ('last_sync_timestamp', ?)",
    [ts]
  );
}

function deserializeStoryRow(row: any): any {
  return {
    ...row,
    story_id: row.id,
    audio_timeline: row.audio_timeline ? JSON.parse(row.audio_timeline) : null,
    preference_snapshot: row.preference_snapshot ? JSON.parse(row.preference_snapshot) : null,
    generation_prompts: row.generation_prompts ? JSON.parse(row.generation_prompts) : null,
    is_favorite: Boolean(row.is_favorite),
    audio_skipped: Boolean(row.audio_skipped),
  };
}
