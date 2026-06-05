/**
 * ElevenLabs pronunciation dictionary helper (Phase 5).
 *
 * For a given (profile_id, child_name, name_locale) triple:
 *   1. Looks up `profiles.pronunciation_dictionary_locator` JSON cache.
 *   2. If absent or stale (different name/locale), builds a small dictionary
 *      with a single IPA rule for the name and uploads it to ElevenLabs.
 *   3. Returns `{ pronunciation_dictionary_id, version_id }` to be attached
 *      to TTS calls via `pronunciation_dictionary_locators`.
 *
 * Designed to be best-effort: any failure (missing API key, network) is
 * swallowed and resolves to `null`, so synthesis falls back to default
 * pronunciation without breaking the pipeline.
 */

import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2';

const ELEVENLABS_API_BASE = 'https://api.elevenlabs.io';

export type PronunciationLocale = 'tr' | 'en' | 'de' | 'es';

export interface PronunciationLocator {
  pronunciation_dictionary_id: string;
  version_id: string;
}

interface CacheEntry extends PronunciationLocator {
  name: string;
  locale: PronunciationLocale;
  phoneme: string;
  updated_at: string;
}

const LOCALE_NAME: Record<PronunciationLocale, string> = {
  tr: 'Turkish',
  en: 'English',
  de: 'German',
  es: 'Spanish',
};

function getElevenLabsApiKey(): string | null {
  return Deno.env.get('ELEVENLABS_API_KEY') ?? null;
}

function getOpenAiKey(): string | null {
  return Deno.env.get('OPENAI_API_KEY') ?? null;
}

/**
 * Asks GPT for a single IPA transcription of a name in the given locale.
 * Returns null on any failure (caller should treat as best-effort).
 */
async function fetchIpaForName(
  name: string,
  locale: PronunciationLocale,
): Promise<string | null> {
  const key = getOpenAiKey();
  if (!key) return null;
  const localeName = LOCALE_NAME[locale] ?? 'Turkish';
  const prompt =
    `Provide ONLY the IPA transcription (no slashes, no extra text) of the ${localeName} ` +
    `proper noun "${name}" as it would be pronounced by a native ${localeName} speaker. ` +
    `Return a single line containing only IPA symbols.`;
  try {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        max_tokens: 32,
        temperature: 0,
        messages: [{ role: 'user', content: prompt }],
      }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const text = data?.choices?.[0]?.message?.content;
    if (typeof text !== 'string') return null;
    const ipa = text.trim().replace(/^\/+|\/+$/g, '').trim();
    return ipa || null;
  } catch (err) {
    console.warn('fetchIpaForName failed:', err);
    return null;
  }
}

interface CreateDictionaryResponse {
  id?: string;
  pronunciation_dictionary_id?: string;
  latest_version_id?: string;
  version_id?: string;
}

/**
 * Creates a new ElevenLabs pronunciation dictionary with a single phoneme
 * rule for `name` → `ipa`. Uses the JSON variant so the helper does not
 * have to construct PLS XML.
 */
async function createDictionary(
  apiKey: string,
  name: string,
  ipa: string,
  locale: PronunciationLocale,
): Promise<PronunciationLocator | null> {
  try {
    const dictName = `kaka_name_${locale}_${name}`.slice(0, 100);
    const body = {
      name: dictName,
      description: `Auto-generated pronunciation dictionary for child name "${name}" (${locale}).`,
      rules: [
        {
          type: 'phoneme',
          alphabet: 'ipa',
          string_to_replace: name,
          phoneme: ipa,
        },
      ],
    };
    const res = await fetch(`${ELEVENLABS_API_BASE}/v1/pronunciation-dictionaries/add-from-rules`, {
      method: 'POST',
      headers: {
        'xi-api-key': apiKey,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      console.warn('ElevenLabs createDictionary failed:', res.status, text.slice(0, 400));
      return null;
    }
    const data = (await res.json()) as CreateDictionaryResponse;
    const dictId = data.id ?? data.pronunciation_dictionary_id ?? null;
    const versionId = data.latest_version_id ?? data.version_id ?? null;
    if (!dictId || !versionId) return null;
    return { pronunciation_dictionary_id: dictId, version_id: versionId };
  } catch (err) {
    console.warn('createDictionary error:', err);
    return null;
  }
}

export interface EnsureDictionaryArgs {
  supabase: SupabaseClient;
  profileId: string | null | undefined;
  childName: string | null | undefined;
  nameLocale: PronunciationLocale | null | undefined;
}

/**
 * Best-effort: ensures a pronunciation locator for the given profile.
 * Returns null when feature is unavailable, when inputs are missing, or
 * when any external call fails. Never throws.
 */
export async function ensurePronunciationLocator(
  args: EnsureDictionaryArgs,
): Promise<PronunciationLocator | null> {
  const apiKey = getElevenLabsApiKey();
  if (!apiKey) return null;

  const name = (args.childName ?? '').trim();
  const locale = args.nameLocale ?? null;
  const profileId = args.profileId ?? null;
  if (!name || !locale || !profileId) return null;

  try {
    const { data: profile, error } = await args.supabase
      .from('profiles')
      .select('pronunciation_dictionary_locator')
      .eq('id', profileId)
      .maybeSingle();
    if (error) {
      console.warn('ensurePronunciationLocator: profile fetch failed', error);
    }
    const cached = profile?.pronunciation_dictionary_locator as CacheEntry | null | undefined;
    if (
      cached &&
      cached.name === name &&
      cached.locale === locale &&
      cached.pronunciation_dictionary_id &&
      cached.version_id
    ) {
      return {
        pronunciation_dictionary_id: cached.pronunciation_dictionary_id,
        version_id: cached.version_id,
      };
    }

    const ipa = await fetchIpaForName(name, locale);
    if (!ipa) return null;

    const created = await createDictionary(apiKey, name, ipa, locale);
    if (!created) return null;

    const entry: CacheEntry = {
      ...created,
      name,
      locale,
      phoneme: ipa,
      updated_at: new Date().toISOString(),
    };
    await args.supabase
      .from('profiles')
      .update({ pronunciation_dictionary_locator: entry })
      .eq('id', profileId);

    return {
      pronunciation_dictionary_id: created.pronunciation_dictionary_id,
      version_id: created.version_id,
    };
  } catch (err) {
    console.warn('ensurePronunciationLocator failed:', err);
    return null;
  }
}
