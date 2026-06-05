import { Image, type ImageSourcePropType } from 'react-native';
import { buildSentenceTimeline } from '../audio/buildSentenceTimeline';
import { buildReadyStoryMusicCuePlan } from '../audio/readyStoryMusicCue';
import type { Story } from '../types';

/** Bundled cover + narration for curated ready stories (Metro `require`). */
export const READY_STORY_BUNDLE: Record<string, { cover: number; audio: number }> = {
  'ready-deniz-kiskanclik': {
    cover: require('../../assets/ready_stories/deniz_kiskanclik.png'),
    audio: require('../../assets/ready_stories/deniz_kiskanclik_2_v3.mp3'),
  },
  'ready-sevginin-gucu': {
    cover: require('../../assets/ready_stories/sevginin_gucu_2.png'),
    audio: require('../../assets/ready_stories/sevginin_gucu_v3_ogeday.mp3'),
  },
  'ready-inventor-princess': {
    cover: require('../../assets/ready_stories/inventor_princess.png'),
    audio: require('../../assets/ready_stories/inventor_princess_v3.mp3'),
  },
  'ready-elephants-kindness': {
    cover: require('../../assets/ready_stories/elephants_kindness.png'),
    audio: require('../../assets/ready_stories/elephants_kindness_v3_colin.mp3'),
  },
};

export function isBundledReadyStory(storyId: string): boolean {
  return storyId in READY_STORY_BUNDLE;
}

export function readyStoryCoverSource(storyId: string): ImageSourcePropType | null {
  const bundle = READY_STORY_BUNDLE[storyId];
  return bundle ? bundle.cover : null;
}

/** Resolve bundled asset module ids to local file URIs for expo-av / ExpoImage. */
export function hydrateReadyStory(story: Story): Story {
  const bundle = READY_STORY_BUNDLE[story.story_id];
  if (!bundle) return story;
  const durationMs =
    story.audio_duration_ms != null && story.audio_duration_ms > 0
      ? story.audio_duration_ms
      : 0;

  const audioTimeline =
    story.audio_timeline ??
    (durationMs > 0 && story.story_text.trim()
      ? buildSentenceTimeline(story.story_text, durationMs)
      : null);

  return {
    ...story,
    cover_image_url: Image.resolveAssetSource(bundle.cover).uri,
    audio_url: Image.resolveAssetSource(bundle.audio).uri,
    media_status: 'ready',
    audio_skipped: false,
    audio_timeline: audioTimeline,
    music_cue_plan:
      story.music_cue_plan ??
      (durationMs > 0
        ? buildReadyStoryMusicCuePlan(durationMs, story.preference_snapshot?.main_purpose)
        : null),
  };
}
