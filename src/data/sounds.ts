/**
 * Catalog of background sounds shown on `SoundsScreen`.
 *
 * `asset` is `null` for items whose mp3 has not been dropped into
 * `assets/sounds/{noise,lullabies}/` yet. When the file is added, flip this
 * to `require('../../assets/sounds/<kind>/<file>.mp3')` — no other code
 * changes are needed for playback to start working.
 *
 * Noise and lullaby rows may bundle a muted loop in `assets/sounds/thumbs/<Name>.mp4`
 * (same basename as the mp3) for the list / fullscreen thumbnail video.
 */

export type SoundKind = 'noise' | 'lullaby';

export type NoiseCategory = 'white' | 'pink' | 'brown' | 'nature';
export type LullabyLanguage = 'classical' | 'tr' | 'de' | 'en' | 'es';

export type AgeGroup = '0-2' | '2-5';

export type SoundItem = {
  id: string;
  kind: SoundKind;
  /** i18n key under `sounds.item.*` */
  titleKey: string;
  /** Primary tag — drives tile color and main badge. */
  category: NoiseCategory | LullabyLanguage;
  /** Optional secondary tag — participates in chip filtering and shows as a
   *  second badge on the card. Only used for noise (multi-tag table). */
  secondaryCategory?: NoiseCategory;
  age: AgeGroup[];
  tile: { bg: string; fg: string };
  asset: number | null;
  /** Silent H.264 loop for list thumbnail (`assets/sounds/thumbs/*.mp4`). */
  thumbVideo: number | null;
  durationSec?: number;
  /** Skip this many ms from the start of the file (loop restarts here when set). */
  startOffsetMs?: number;
};

/** Brand-aligned tile palette; fg always teal for legibility. */
export const CATEGORY_TILE: Record<NoiseCategory | LullabyLanguage, { bg: string; fg: string }> = {
  white: { bg: '#E6F3FF', fg: '#03594D' },
  pink: { bg: '#FCCDDC', fg: '#03594D' },
  brown: { bg: '#E8D9C8', fg: '#03594D' },
  nature: { bg: '#D6F1DE', fg: '#03594D' },
  classical: { bg: '#FFF3C2', fg: '#03594D' },
  tr: { bg: '#FFE0B2', fg: '#03594D' },
  de: { bg: '#E0E7FF', fg: '#03594D' },
  en: { bg: '#E7F0FF', fg: '#03594D' },
  es: { bg: '#FFE2CF', fg: '#03594D' },
};

const noise = (
  id: string,
  titleKey: string,
  category: NoiseCategory,
  age: AgeGroup[],
  asset: number | null,
  secondaryCategory?: NoiseCategory,
  thumbVideo?: number | null
): SoundItem => ({
  id,
  kind: 'noise',
  titleKey,
  category,
  secondaryCategory,
  age,
  tile: CATEGORY_TILE[category],
  asset,
  thumbVideo: thumbVideo ?? null,
});

const lullaby = (
  id: string,
  titleKey: string,
  category: LullabyLanguage,
  age: AgeGroup[],
  extra?: { asset?: number | null; startOffsetMs?: number; thumbVideo?: number | null }
): SoundItem => ({
  id,
  kind: 'lullaby',
  titleKey,
  category,
  age,
  tile: CATEGORY_TILE[category],
  asset: extra?.asset ?? null,
  thumbVideo: extra?.thumbVideo ?? null,
  ...(extra?.startOffsetMs != null && extra.startOffsetMs > 0
    ? { startOffsetMs: extra.startOffsetMs }
    : {}),
});

export const SOUND_CATALOG: SoundItem[] = [
  // ── Nature (Tag-1 = Natural) ──
  noise(
    'heart_beat',
    'sounds.item.heart_beat',
    'nature',
    ['0-2', '2-5'],
    require('../../assets/sounds/noise/HeartBeat.mp3'),
    undefined,
    require('../../assets/sounds/thumbs/HeartBeat.mp4')
  ),
  noise(
    'campfire',
    'sounds.item.campfire',
    'nature',
    ['0-2', '2-5'],
    require('../../assets/sounds/noise/Campfire.mp3'),
    undefined,
    require('../../assets/sounds/thumbs/Campfire.mp4')
  ),
  noise(
    'bird_forest',
    'sounds.item.bird_forest',
    'nature',
    ['0-2', '2-5'],
    require('../../assets/sounds/noise/Bird_Forest.mp3'),
    undefined,
    require('../../assets/sounds/thumbs/Bird_Forest.mp4')
  ),
  noise(
    'waves',
    'sounds.item.waves',
    'nature',
    ['0-2', '2-5'],
    require('../../assets/sounds/noise/Waves.mp3'),
    undefined,
    require('../../assets/sounds/thumbs/Waves.mp4')
  ),
  noise(
    'rain_window',
    'sounds.item.rain_window',
    'nature',
    ['0-2', '2-5'],
    require('../../assets/sounds/noise/Rain_Window.mp3'),
    'pink',
    require('../../assets/sounds/thumbs/Rain_Window.mp4')
  ),
  noise(
    'deep_ocean',
    'sounds.item.deep_ocean',
    'nature',
    ['0-2', '2-5'],
    require('../../assets/sounds/noise/Deep_Ocean.mp3'),
    'brown',
    require('../../assets/sounds/thumbs/Deep_Ocean.mp4')
  ),
  noise(
    'wind',
    'sounds.item.wind',
    'nature',
    ['0-2', '2-5'],
    require('../../assets/sounds/noise/Wind.mp3'),
    'pink',
    require('../../assets/sounds/thumbs/Wind.mp4')
  ),
  noise(
    'waterfall',
    'sounds.item.waterfall',
    'nature',
    ['0-2', '2-5'],
    require('../../assets/sounds/noise/Waterfall.mp3'),
    'pink',
    require('../../assets/sounds/thumbs/Waterfall.mp4')
  ),

  // ── Brown noise ──
  noise(
    'highway',
    'sounds.item.highway',
    'brown',
    ['0-2', '2-5'],
    require('../../assets/sounds/noise/Highway.mp3'),
    undefined,
    require('../../assets/sounds/thumbs/Highway.mp4')
  ),
  noise(
    'brown_noise',
    'sounds.item.brown_noise',
    'brown',
    ['0-2', '2-5'],
    require('../../assets/sounds/noise/Brown_Noise.mp3'),
    undefined,
    require('../../assets/sounds/thumbs/Brown_Noise.mp4')
  ),
  noise(
    'urban',
    'sounds.item.urban',
    'brown',
    ['0-2', '2-5'],
    require('../../assets/sounds/noise/Urban.mp3'),
    undefined,
    require('../../assets/sounds/thumbs/Urban.mp4')
  ),

  // ── Pink noise ──
  noise(
    'rain',
    'sounds.item.rain',
    'pink',
    ['0-2', '2-5'],
    require('../../assets/sounds/noise/Rain.mp3'),
    undefined,
    require('../../assets/sounds/thumbs/Rain.mp4')
  ),

  // ── White noise ──
  noise(
    'tv_static',
    'sounds.item.tv_static',
    'white',
    ['0-2', '2-5'],
    require('../../assets/sounds/noise/TV_Static.mp3'),
    undefined,
    require('../../assets/sounds/thumbs/TV_Static.mp4')
  ),
  noise(
    'hair_dryer',
    'sounds.item.hair_dryer',
    'white',
    ['0-2', '2-5'],
    require('../../assets/sounds/noise/Hair_Dryer.mp3'),
    undefined,
    require('../../assets/sounds/thumbs/Hair_Dryer.mp4')
  ),
  noise(
    'vacuum_cleaner',
    'sounds.item.vacuum_cleaner',
    'white',
    ['0-2', '2-5'],
    require('../../assets/sounds/noise/Vacuum_Cleaner.mp3'),
    undefined,
    require('../../assets/sounds/thumbs/Vacuum_Cleaner.mp4')
  ),

  // ── Lullabies (only rows with bundled mp3 in assets/sounds/lullabies/) ──
  lullaby('lullaby_twinkle', 'sounds.item.lullaby_twinkle', 'en', ['0-2', '2-5'], {
    asset: require('../../assets/sounds/lullabies/Lullaby_Twinkle.mp3'),
    thumbVideo: require('../../assets/sounds/thumbs/Lullaby_Twinkle.mp4'),
  }),
  lullaby('lullaby_classic_piano', 'sounds.item.lullaby_classic_piano', 'classical', ['0-2', '2-5'], {
    asset: require('../../assets/sounds/lullabies/Lullaby_PianoRainfall.mp3'),
    thumbVideo: require('../../assets/sounds/thumbs/Lullaby_PianoRainfall.mp4'),
  }),
  lullaby('lullaby_music_box', 'sounds.item.lullaby_music_box', 'classical', ['0-2', '2-5'], {
    asset: require('../../assets/sounds/lullabies/Lullaby_ClassWiegenlied.mp3'),
    thumbVideo: require('../../assets/sounds/thumbs/Lullaby_ClassWiegenlied.mp4'),
  }),
  lullaby('lullaby_dandini', 'sounds.item.lullaby_dandini', 'tr', ['0-2', '2-5'], {
    asset: require('../../assets/sounds/lullabies/Lullaby_DandiniDandini.mp3'),
    startOffsetMs: 2000,
    thumbVideo: require('../../assets/sounds/thumbs/Lullaby_DandiniDandini.mp4'),
  }),
  lullaby('lullaby_fis_fis', 'sounds.item.lullaby_fis_fis', 'tr', ['0-2', '2-5'], {
    asset: require('../../assets/sounds/lullabies/Lullaby_Fis.mp3'),
    thumbVideo: require('../../assets/sounds/thumbs/Lullaby_Fis.mp4'),
  }),
  lullaby('lullaby_guten_abend', 'sounds.item.lullaby_guten_abend', 'de', ['0-2', '2-5'], {
    asset: require('../../assets/sounds/lullabies/Lullaby_GutenAbend.mp3'),
    thumbVideo: require('../../assets/sounds/thumbs/Lullaby_GutenAbend.mp4'),
  }),
  lullaby('lullaby_hush', 'sounds.item.lullaby_hush', 'en', ['0-2', '2-5'], {
    asset: require('../../assets/sounds/lullabies/Lullaby_Hush.mp3'),
    thumbVideo: require('../../assets/sounds/thumbs/Lullaby_Hush.mp4'),
  }),
  lullaby('lullaby_arrorro', 'sounds.item.lullaby_arrorro', 'es', ['0-2', '2-5'], {
    asset: require('../../assets/sounds/lullabies/Lullaby_Arrorro.mp3'),
    thumbVideo: require('../../assets/sounds/thumbs/Lullaby_Arrorro.mp4'),
  }),
  lullaby('lullaby_duermete', 'sounds.item.lullaby_duermete', 'es', ['0-2'], {
    asset: require('../../assets/sounds/lullabies/Lullaby_Duermete.mp3'),
    thumbVideo: require('../../assets/sounds/thumbs/Lullaby_Duermete.mp4'),
  }),
];
