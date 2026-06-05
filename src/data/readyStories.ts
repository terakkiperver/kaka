import { Story } from '../types';
import { hydrateReadyStory } from './readyStoryAssets';
import {
  DENIZ_KISKANCLIK_STORY_TEXT,
  ELEPHANTS_KINDNESS_STORY_TEXT,
  INVENTOR_PRINCESS_STORY_TEXT,
  SEVGININ_GUCU_STORY_TEXT,
} from './readyStoryContent';

/**
 * Curated catalog stories (no API yet). IDs use `ready-` prefix so UI can branch play/delete.
 * Bundled cover/audio: see `readyStoryAssets.ts`.
 */
export const READY_STORIES: Story[] = [
  {
    story_id: 'ready-deniz-kiskanclik',
    title: 'İçimdeki Ekşi His',
    story_text: DENIZ_KISKANCLIK_STORY_TEXT,
    cover_image_url: null,
    audio_url: null,
    audio_duration_ms: 411_559,
    media_status: 'ready',
    is_favorite: false,
    created_at: new Date().toISOString(),
    generation_origin: 'sifirdan',
    preference_snapshot: {
      main_purpose: 'Emotional Growth',
      foreign_words: 'none',
      perspective: 'third_person',
      length: 'medium',
      favorites: ['Deniz', 'Lina', 'Kaplumbağa'],
    },
  },
  {
    story_id: 'ready-sevginin-gucu',
    title: 'Yıldızların Yolu',
    story_text: SEVGININ_GUCU_STORY_TEXT,
    cover_image_url: null,
    audio_url: null,
    audio_duration_ms: 198_480,
    media_status: 'ready',
    is_favorite: false,
    created_at: new Date().toISOString(),
    generation_origin: 'sifirdan',
    preference_snapshot: {
      main_purpose: 'Emotional Growth',
      foreign_words: 'none',
      perspective: 'third_person',
      length: 'short',
      favorites: ['Yavru Yunus', 'Deniz Yıldızı', 'Balina'],
    },
  },
  {
    story_id: 'ready-inventor-princess',
    title: 'The Inventor Princess',
    story_text: INVENTOR_PRINCESS_STORY_TEXT,
    cover_image_url: null,
    audio_url: null,
    audio_duration_ms: 277_920,
    media_status: 'ready',
    is_favorite: false,
    created_at: new Date().toISOString(),
    generation_origin: 'sifirdan',
    preference_snapshot: {
      main_purpose: 'Emotional Growth',
      foreign_words: 'none',
      perspective: 'third_person',
      length: 'medium',
      favorites: ['Princess Mira', 'Queen', 'mushrooms'],
    },
  },
  {
    story_id: 'ready-elephants-kindness',
    title: "The Elephant's Kindness",
    story_text: ELEPHANTS_KINDNESS_STORY_TEXT,
    cover_image_url: null,
    audio_url: null,
    audio_duration_ms: 235_280,
    media_status: 'ready',
    is_favorite: false,
    created_at: new Date().toISOString(),
    generation_origin: 'sifirdan',
    preference_snapshot: {
      main_purpose: 'Moral Values',
      foreign_words: 'none',
      perspective: 'third_person',
      length: 'short',
      favorites: ['Elephant', 'Llama', 'Giraffe', 'Frog', 'Rabbit'],
    },
  },
];

export function getReadyStoryById(storyId: string): Story | null {
  const base = READY_STORIES.find((s) => s.story_id === storyId);
  return base ? hydrateReadyStory(base) : null;
}
