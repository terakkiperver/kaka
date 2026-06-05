/**
 * Reversible product flags. Toggle here to restore premium quality or legacy narrator UX.
 */
export const features = {
  /** When false, story form hides quality UI and all generation uses the low/Grok pipeline. */
  premiumStoryQualityEnabled: false,
  /** When true, Account narrator picker uses Grok (eve/leo) and `xai_voice_id` is sent to the API. */
  grokNarrationVoiceSelectionEnabled: true,
  /**
   * When true, narration audio is produced via the `stream-tts-low` Edge WebSocket proxy
   * instead of the batch `generate-audio-low` HTTP path. Set to false to roll back to
   * server-side batch generation triggered by `generate-story-low`.
   */
  grokTtsWebSocketEnabled: true,
} as const;
