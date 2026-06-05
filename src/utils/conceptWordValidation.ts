/**
 * "Kendi kelimeniz" — onaylı değer sözlüğü ile doğrulama.
 * ~50 çocuk dostu kavram; TR/EN eş anlamlılar; çok kelimeli girişler desteklenir.
 * Eşleşen girişler canonical İngilizce anahtara çevrilir (prompt'ta kullanılır).
 */

export type ConceptWordValidationResult =
  | { valid: true; canonicalForApi: string }
  | { valid: false; messageKey: string };

const LETTER_SPACE_RE = /^[\p{L}\s]+$/u;

type AllowlistEntry = { canonical: string; synonyms: readonly string[] };

export const CONCEPT_ALLOWLIST: readonly AllowlistEntry[] = [
  // ── Preset pill'lerdeki değerler (StoryForm CONCEPT_OPTIONS ile aynı sırada) ──
  { canonical: 'Love', synonyms: ['love', 'sevgi', 'aşk', 'ask', 'muhabbet'] },
  { canonical: 'Sharing', synonyms: ['sharing', 'paylaşma', 'paylasma', 'paylaşım', 'paylasim'] },
  { canonical: 'Kindness', synonyms: ['kindness', 'nezaket', 'kibarlık', 'kibarlik', 'iyilik'] },
  { canonical: 'Patience', synonyms: ['patience', 'sabır', 'sabir'] },
  { canonical: 'Courage', synonyms: ['courage', 'cesaret', 'yüreklilik', 'yureklilik', 'yiğitlik', 'yigitlik'] },
  { canonical: 'Honesty', synonyms: ['honesty', 'dürüstlük', 'durustluk', 'doğruluk', 'dogruluk'] },
  { canonical: 'Friendship', synonyms: ['friendship', 'arkadaşlık', 'arkadaslik', 'dostluk'] },
  { canonical: 'Responsibility', synonyms: ['responsibility', 'sorumluluk'] },

  // ── Genişletilmiş değerler ───────────────────────────────────────
  { canonical: 'Empathy', synonyms: ['empathy', 'empati', 'şefkat', 'sefkat'] },
  { canonical: 'Respect', synonyms: ['respect', 'saygı', 'saygi', 'hürmet', 'hurmet'] },
  { canonical: 'Gratitude', synonyms: ['gratitude', 'şükran', 'sukran', 'minnettarlık', 'minnettarlik', 'teşekkür', 'tesekkur'] },
  { canonical: 'Generosity', synonyms: ['generosity', 'cömertlik', 'comertlik'] },
  { canonical: 'Cooperation', synonyms: ['cooperation', 'işbirliği', 'isbirligi', 'birlikte çalışma', 'birlikte calisma'] },
  { canonical: 'Tolerance', synonyms: ['tolerance', 'hoşgörü', 'hosgoru', 'tolerans'] },
  { canonical: 'Forgiveness', synonyms: ['forgiveness', 'affetme', 'bağışlama', 'bagislama', 'af'] },
  { canonical: 'Helpfulness', synonyms: ['helpfulness', 'yardımseverlik', 'yardimseverlik', 'yardımlaşma', 'yardimlasma'] },
  { canonical: 'Trust', synonyms: ['trust', 'güven', 'guven', 'itimat'] },
  { canonical: 'Self-confidence', synonyms: ['self-confidence', 'confidence', 'özgüven', 'ozguven'] },
  { canonical: 'Loyalty', synonyms: ['loyalty', 'sadakat', 'vefa', 'bağlılık', 'baglilik'] },
  { canonical: 'Humility', synonyms: ['humility', 'alçakgönüllülük', 'alcakgonulluluk', 'tevazu'] },
  { canonical: 'Compassion', synonyms: ['compassion', 'merhamet', 'acıma', 'acima'] },
  { canonical: 'Fairness', synonyms: ['fairness', 'justice', 'adalet', 'hakkaniyet'] },
  { canonical: 'Creativity', synonyms: ['creativity', 'yaratıcılık', 'yaraticilik', 'hayal gücü', 'hayal gucu'] },
  { canonical: 'Curiosity', synonyms: ['curiosity', 'merak', 'meraklılık', 'meraklilik'] },
  { canonical: 'Determination', synonyms: ['determination', 'perseverance', 'kararlılık', 'kararlilik', 'azim', 'sebat'] },
  { canonical: 'Cleanliness', synonyms: ['cleanliness', 'temizlik', 'hijyen'] },
  { canonical: 'Love of nature', synonyms: ['love of nature', 'doğa sevgisi', 'doga sevgisi', 'doğa', 'doga'] },
  { canonical: 'Respect for elders', synonyms: ['respect for elders', 'büyüklere saygı', 'buyuklere saygi'] },
  { canonical: 'Optimism', synonyms: ['optimism', 'iyimserlik', 'pozitiflik'] },
  { canonical: 'Hard work', synonyms: ['hard work', 'diligence', 'çalışkanlık', 'caliskanlik'] },
  { canonical: 'Self-discipline', synonyms: ['self-discipline', 'discipline', 'özdisiplin', 'ozdisiplin', 'disiplin'] },
  { canonical: 'Caring', synonyms: ['caring', 'özen', 'ozen', 'ilgi'] },
  { canonical: 'Independence', synonyms: ['independence', 'bağımsızlık', 'bagimsizlik'] },
  { canonical: 'Adaptability', synonyms: ['adaptability', 'uyum', 'esneklik'] },
  { canonical: 'Environmental awareness', synonyms: ['environmental awareness', 'çevre bilinci', 'cevre bilinci', 'çevrecilik', 'cevrecilik'] },
  { canonical: 'Love of animals', synonyms: ['love of animals', 'hayvan sevgisi', 'hayvanseverlik'] },
  { canonical: 'Solidarity', synonyms: ['solidarity', 'dayanışma', 'dayanisma'] },
  { canonical: 'Peace', synonyms: ['peace', 'barış', 'baris', 'huzur'] },
  { canonical: 'Acceptance', synonyms: ['acceptance', 'kabul', 'kabullenme'] },
  { canonical: 'Mindfulness', synonyms: ['mindfulness', 'farkındalık', 'farkindalik', 'bilinçlilik', 'bilinclilik'] },
  { canonical: 'Joy', synonyms: ['joy', 'happiness', 'neşe', 'nese', 'mutluluk'] },
  { canonical: 'Modesty', synonyms: ['modesty', 'mütevazılık', 'mutevazilik', 'sadelik'] },
  { canonical: 'Politeness', synonyms: ['politeness', 'görgü', 'gorgu', 'terbiye', 'edep'] },
  { canonical: 'Teamwork', synonyms: ['teamwork', 'takım çalışması', 'takim calismasi', 'ekip ruhu'] },
  { canonical: 'Obedience', synonyms: ['obedience', 'itaat', 'söz dinleme', 'soz dinleme'] },
  { canonical: 'Truthfulness', synonyms: ['truthfulness', 'açık sözlülük', 'acik sozluluk', 'samimiyet'] },
  { canonical: 'Problem solving', synonyms: ['problem solving', 'sorun çözme', 'sorun cozme', 'problem çözme', 'problem cozme'] },
  { canonical: 'Being thankful', synonyms: ['being thankful', 'thankfulness', 'şükretme', 'sukretme'] },
  { canonical: 'Good manners', synonyms: ['good manners', 'manners', 'görgü kuralları', 'gorgu kurallari', 'adab'] },
  { canonical: 'Protecting the weak', synonyms: ['protecting the weak', 'zayıfı koruma', 'zayifi koruma', 'korumacılık', 'korumacilik'] },
  { canonical: 'Listening', synonyms: ['listening', 'dinleme', 'dinlemek'] },
  { canonical: 'Apologizing', synonyms: ['apologizing', 'özür dileme', 'ozur dileme'] },

  // ── Ek değerler ──────────────────────────────────────────────────
  { canonical: 'Gentleness', synonyms: ['gentleness', 'naziklik', 'yumuşaklık', 'yumusaklik'] },
  { canonical: 'Sincerity', synonyms: ['sincerity', 'içtenlik', 'ictenlik', 'samimiyet'] },
  { canonical: 'Integrity', synonyms: ['integrity', 'dürüstlük', 'karakter', 'bütünlük', 'butunluk'] },
  { canonical: 'Resourcefulness', synonyms: ['resourcefulness', 'beceriklilik', 'çözüm bulma', 'cozum bulma'] },
  { canonical: 'Bravery', synonyms: ['bravery', 'yiğitlik', 'yigitlik', 'kahramanlık', 'kahramanlik'] },
  { canonical: 'Enthusiasm', synonyms: ['enthusiasm', 'heyecan', 'coşku', 'cosku', 'şevk', 'sevk'] },
  { canonical: 'Imagination', synonyms: ['imagination', 'hayal gücü', 'hayal gucu', 'imgelem'] },
  { canonical: 'Thoughtfulness', synonyms: ['thoughtfulness', 'düşüncelilik', 'dusuncelilik', 'özenli davranma', 'ozenli davranma'] },
  { canonical: 'Orderliness', synonyms: ['orderliness', 'düzenlilik', 'duzenlilik', 'tertiplilik', 'düzen', 'duzen'] },
  { canonical: 'Punctuality', synonyms: ['punctuality', 'dakiklik', 'zamanında olma', 'zamaninda olma'] },
  { canonical: 'Saving', synonyms: ['saving', 'tasarruf', 'tutumlu olma', 'israf etmeme'] },
  { canonical: 'Hygiene', synonyms: ['hygiene', 'hijyen', 'temizlik'] },
  { canonical: 'Healthy eating', synonyms: ['healthy eating', 'sağlıklı beslenme', 'saglikli beslenme'] },
  { canonical: 'Being a good friend', synonyms: ['being a good friend', 'iyi arkadaş olma', 'iyi arkadas olma'] },
  { canonical: 'Respecting differences', synonyms: ['respecting differences', 'farklılıklara saygı', 'farklilikara saygi'] },
  { canonical: 'Overcoming fears', synonyms: ['overcoming fears', 'korkuları yenme', 'korkulari yenme', 'korkusuzluk'] },
  { canonical: 'Perseverance', synonyms: ['perseverance', 'sebat', 'azim', 'pes etmeme'] },
  { canonical: 'Selflessness', synonyms: ['selflessness', 'fedakarlık', 'fedakarlik', 'özgecilik', 'ozgecilik'] },
  { canonical: 'Gratefulness', synonyms: ['gratefulness', 'şükür', 'sukur', 'nimetlere şükür'] },
  { canonical: 'Positive attitude', synonyms: ['positive attitude', 'olumlu bakış', 'olumlu bakis', 'pozitif düşünme', 'pozitif dusunme'] },
  { canonical: 'Emotional awareness', synonyms: ['emotional awareness', 'duygusal farkındalık', 'duygusal farkindalik'] },
  { canonical: 'Inner strength', synonyms: ['inner strength', 'iç güç', 'ic guc', 'manevi güç', 'manevi guc'] },
  { canonical: 'Warmth', synonyms: ['warmth', 'sıcakkanlılık', 'sicakkanlilik', 'sıcaklık', 'sicaklik'] },
  { canonical: 'Wonder', synonyms: ['wonder', 'hayranlık', 'hayranlik', 'hayret'] },
  { canonical: 'Self-expression', synonyms: ['self-expression', 'kendini ifade etme', 'öz ifade', 'oz ifade'] },
  { canonical: 'Consistency', synonyms: ['consistency', 'tutarlılık', 'tutarlilik', 'istikrar'] },
  { canonical: 'Willpower', synonyms: ['willpower', 'irade', 'güçlü irade', 'guclu irade'] },
  { canonical: 'Good communication', synonyms: ['good communication', 'iletişim', 'iletisim', 'iyi iletişim', 'iyi iletisim'] },
  { canonical: 'Sharing feelings', synonyms: ['sharing feelings', 'duygularını paylaşma', 'duygularini paylasma'] },
  { canonical: 'Welcoming newcomers', synonyms: ['welcoming newcomers', 'yeni gelenleri karşılama', 'yeni gelenleri karsilama', 'misafirperverlik'] },
] as const;

function normalizeForMatch(s: string): string {
  return s.trim().toLocaleLowerCase('tr-TR').replace(/\s+/g, ' ');
}

const NORMALIZED_SYNONYM_TO_CANONICAL: Map<string, string> = (() => {
  const m = new Map<string, string>();
  for (const row of CONCEPT_ALLOWLIST) {
    for (const syn of row.synonyms) {
      m.set(normalizeForMatch(syn), row.canonical);
    }
  }
  return m;
})();

export function resolveCanonicalConcept(input: string): string | null {
  const key = normalizeForMatch(input);
  return NORMALIZED_SYNONYM_TO_CANONICAL.get(key) ?? null;
}

export type ConceptAutocompleteItem = { label: string; canonical: string };

/**
 * UI label for autocomplete rows: Turkish uses a Turkish synonym when available;
 * other app languages use the English canonical (API prompt language).
 */
function displayLabelForLocale(row: AllowlistEntry, locale: string): string {
  const lang = locale.split(/[-_]/)[0]?.toLowerCase() ?? 'en';
  if (lang === 'tr') {
    const withTrLetters = row.synonyms.find((s) => /[çğıöşüÇĞIİÖŞÜ]/u.test(s));
    if (withTrLetters) return withTrLetters.trim();
    const canonNorm = normalizeForMatch(row.canonical);
    const alternatives = row.synonyms.filter((s) => normalizeForMatch(s) !== canonNorm);
    if (alternatives.length > 0) {
      const single = alternatives.find((s) => !/\s/.test(s.trim()));
      return (single ?? alternatives[0]).trim();
    }
  }
  return row.canonical;
}

/**
 * Filter allowlist synonyms for inline autocomplete (StoryForm custom concept field).
 * Matching uses all synonyms; displayed labels follow `locale` (e.g. Turkish vs English).
 * Prefers prefix matches, then substring matches; at most one row per canonical value.
 */
export function getConceptAutocompleteSuggestions(
  rawQuery: string,
  maxResults = 8,
  locale = 'en'
): ConceptAutocompleteItem[] {
  const q = normalizeForMatch(rawQuery);
  if (q.length < 1) return [];

  type Scored = { row: AllowlistEntry; score: number };

  const scored: Scored[] = [];

  for (const row of CONCEPT_ALLOWLIST) {
    let bestScore = Number.NEGATIVE_INFINITY;
    for (const syn of row.synonyms) {
      const n = normalizeForMatch(syn);
      if (!n.includes(q)) continue;
      let score = 0;
      if (n.startsWith(q)) score += 120;
      if (n === q) score += 80;
      score -= n.length * 0.02;
      if (score > bestScore) bestScore = score;
    }
    if (bestScore > Number.NEGATIVE_INFINITY) {
      scored.push({ row, score: bestScore });
    }
  }

  scored.sort((a, b) => b.score - a.score);

  const seen = new Set<string>();
  const out: ConceptAutocompleteItem[] = [];
  for (const s of scored) {
    const canonical = s.row.canonical;
    if (seen.has(canonical)) continue;
    seen.add(canonical);
    out.push({
      label: displayLabelForLocale(s.row, locale),
      canonical,
    });
    if (out.length >= maxResults) break;
  }
  return out;
}

export function validateConceptWord(input: string): ConceptWordValidationResult {
  const w = input.trim();
  if (w.length === 0) {
    return { valid: true, canonicalForApi: '' };
  }
  if (w.length < 2) {
    return { valid: false, messageKey: 'storyForm.conceptWordTooShort' };
  }
  if (w.length > 60) {
    return { valid: false, messageKey: 'storyForm.conceptWordTooLong' };
  }
  if (!LETTER_SPACE_RE.test(w)) {
    return { valid: false, messageKey: 'storyForm.conceptWordInvalidChars' };
  }
  if (/(.)\1{3,}/u.test(w)) {
    return { valid: false, messageKey: 'storyForm.conceptWordRepeats' };
  }

  const canonical = resolveCanonicalConcept(w);
  if (!canonical) {
    return { valid: false, messageKey: 'storyForm.conceptWordNotInAllowlist' };
  }

  return { valid: true, canonicalForApi: canonical };
}
