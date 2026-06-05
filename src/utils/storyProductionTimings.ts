/**
 * Wall-clock timings for story production phases (per story_id).
 * Logs phase durations to Metro in __DEV__.
 */


export type StoryProductionPhase =
  | 'story_generation'
  | 'stream_preview'
  | 'stream_full'
  | 'full_audio'
  | 'image';

export interface StoryPhaseTiming {
  startedAt?: number;
  endedAt?: number;
  durationMs?: number;
}

export interface StoryProductionTimingSnapshot {
  storyId: string;
  pipelineStartedAt: number;
  phases: Partial<Record<StoryProductionPhase, StoryPhaseTiming>>;
}

const sessions = new Map<string, StoryProductionTimingSnapshot>();
let pendingPipelineWallStart: number | null = null;
let storyGenerationStartedAt: number | null = null;

function formatMs(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

function logPhaseComplete(storyId: string, phase: StoryProductionPhase, durationMs: number): void {
  const label: Record<StoryProductionPhase, string> = {
    story_generation: 'Hikaye metni',
    stream_preview: 'Stream önizleme',
    stream_full: 'Stream (tam)',
    full_audio: 'Tam ses',
    image: 'Görsel',
  };
  const line = `[StoryProduction] ${storyId.slice(0, 8)}… ${label[phase]}: ${formatMs(durationMs)}`;
  if (__DEV__) console.log(line);
}

function logSummary(storyId: string): void {
  const session = sessions.get(storyId);
  if (!session) return;
  const summary: Record<string, number> = {};
  for (const [phase, rec] of Object.entries(session.phases) as [StoryProductionPhase, StoryPhaseTiming][]) {
    if (rec.durationMs != null) summary[phase] = rec.durationMs;
  }
  if (Object.keys(summary).length === 0) return;
  if (__DEV__) {
    console.log('[StoryProduction] summary', storyId.slice(0, 8) + '…', summary);
  }
}

/** Call when the generating screen mounts (wall clock for parallel image/audio). */
export function markPipelineWallStart(): void {
  pendingPipelineWallStart = Date.now();
}

/** Call immediately before `storiesApi.generate`. */
export function markStoryGenerationStart(): void {
  storyGenerationStartedAt = Date.now();
}

/** Register story id after text generation returns. */
export function beginStoryPipeline(storyId: string): void {
  const pipelineStartedAt = pendingPipelineWallStart ?? Date.now();
  pendingPipelineWallStart = null;
  if (!sessions.has(storyId)) {
    sessions.set(storyId, { storyId, pipelineStartedAt, phases: {} });
  }
  if (storyGenerationStartedAt != null) {
    const endedAt = Date.now();
    const durationMs = endedAt - storyGenerationStartedAt;
    const session = sessions.get(storyId)!;
    session.phases.story_generation = {
      startedAt: storyGenerationStartedAt,
      endedAt,
      durationMs,
    };
    storyGenerationStartedAt = null;
    logPhaseComplete(storyId, 'story_generation', durationMs);
  }
}

export function markPhaseStart(storyId: string, phase: StoryProductionPhase): void {
  let session = sessions.get(storyId);
  if (!session) {
    session = { storyId, pipelineStartedAt: Date.now(), phases: {} };
    sessions.set(storyId, session);
  }
  const existing = session.phases[phase];
  if (existing?.startedAt != null && existing.endedAt == null) return;
  session.phases[phase] = { startedAt: Date.now() };
}

export function markPhaseEnd(
  storyId: string,
  phase: StoryProductionPhase,
  _meta?: Record<string, unknown>,
): void {
  let session = sessions.get(storyId);
  if (!session) {
    session = { storyId, pipelineStartedAt: Date.now(), phases: {} };
    sessions.set(storyId, session);
  }
  const rec = session.phases[phase] ?? {};
  if (rec.endedAt != null) return;
  const endedAt = Date.now();
  const startedAt = rec.startedAt ?? session.pipelineStartedAt;
  const durationMs = endedAt - startedAt;
  session.phases[phase] = { startedAt, endedAt, durationMs };
  logPhaseComplete(storyId, phase, durationMs);
  logSummary(storyId);
}

export function getStoryProductionTimings(storyId: string): StoryProductionTimingSnapshot | undefined {
  return sessions.get(storyId);
}

export function clearStoryProductionTimings(storyId: string): void {
  sessions.delete(storyId);
}
