import i18n from '../i18n';
import type { LullabyLanguage, SoundItem } from '../data/sounds';

/**
 * Lullaby list titles follow the lullaby’s language, not the app UI language.
 * Only `en` + `tr` bundles exist — non-`tr` lullabies use English strings as canonical spellings.
 */
const LULLABY_TITLE_LOCALE: Record<LullabyLanguage, 'en' | 'tr'> = {
  tr: 'tr',
  en: 'en',
  de: 'en',
  es: 'en',
  classical: 'en',
};

export function soundItemDisplayTitle(item: SoundItem): string {
  if (item.kind !== 'lullaby') {
    return i18n.t(item.titleKey);
  }
  const lng = LULLABY_TITLE_LOCALE[item.category as LullabyLanguage];
  return i18n.getFixedT(lng)(item.titleKey);
}
