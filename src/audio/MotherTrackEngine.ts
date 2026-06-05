import { Audio } from 'expo-av';
import type { AVPlaybackSource } from 'expo-av';
import type { MotherPlaybackSnapshot } from './motherTrackProfile';

/** Constant-power-ish crossfade stem blend. */
function blendVolumes(wMinimal: number, masterLin: number): { fullLin: number; minimalLin: number } {
  const w = Math.max(0, Math.min(1, wMinimal));
  const fullLin = Math.sqrt(1 - w) * masterLin;
  const minimalLin = Math.sqrt(w) * masterLin;
  return { fullLin, minimalLin };
}

async function resolveVolumeFromSound(s: Audio.Sound): Promise<number> {
  try {
    const st = await s.getStatusAsync();
    if (
      typeof st === 'object' &&
      st &&
      st.isLoaded &&
      typeof st.volume === 'number'
    ) {
      return Math.max(0, Math.min(1, st.volume));
    }
  } catch {
    /* ignore */
  }
  return 0;
}

async function resolveRateBoth(full: Audio.Sound): Promise<number> {
  try {
    const st = await full.getStatusAsync();
    if (typeof st === 'object' && st && st.isLoaded && typeof (st as { rate?: number }).rate === 'number') {
      const r = (st as { rate: number }).rate;
      return Number.isFinite(r) ? r : 1;
    }
  } catch {
    /* ignore */
  }
  return 1;
}

export interface MotherTracksUris {
  fullSource: AVPlaybackSource;
  minimalSource: AVPlaybackSource;
}

export class MotherTrackEngine {
  private full: Audio.Sound | null = null;

  private minimal: Audio.Sound | null = null;

  private disposed = false;

  private rampToken = 0;

  constructor(private readonly ramps: { blendMs: number; tempoMs: number } = { blendMs: 520, tempoMs: 850 }) {}

  async loadTracks(uris: MotherTracksUris): Promise<boolean> {
    await this.dispose();
    this.disposed = false;

    try {
      const full = new Audio.Sound();
      const minimal = new Audio.Sound();

      await full.loadAsync(uris.fullSource, { shouldPlay: false, isLooping: true, volume: 0 });
      await minimal.loadAsync(uris.minimalSource, { shouldPlay: false, isLooping: true, volume: 0 });

      await Promise.all([full.playAsync(), minimal.playAsync()]);

      this.full = full;
      this.minimal = minimal;
      return true;
    } catch {
      await this.dispose();
      return false;
    }
  }

  async pause(): Promise<void> {
    await Promise.all([this.full?.pauseAsync().catch(() => {}), this.minimal?.pauseAsync().catch(() => {})]);
  }

  async resume(): Promise<void> {
    await Promise.all([this.full?.playAsync().catch(() => {}), this.minimal?.playAsync().catch(() => {})]);
  }

  async applySnapshot(next: MotherPlaybackSnapshot): Promise<void> {
    if (this.disposed || !this.full || !this.minimal) return;
    const token = ++this.rampToken;

    const fromFullVol = await resolveVolumeFromSound(this.full);
    const fromMinVol = await resolveVolumeFromSound(this.minimal);
    const target = blendVolumes(next.minimal_weight, next.master_volume_linear);

    await this.rampStereoVolumes(fromFullVol, fromMinVol, target.fullLin, target.minimalLin, this.ramps.blendMs, token);

    const fromRate = await resolveRateBoth(this.full);
    const clampedRate = Math.max(0.5, Math.min(1.92, next.tempo_rate));
    await this.rampStereoRate(fromRate, clampedRate, this.ramps.tempoMs, token);
  }

  async fadeBothOut(durationMs: number): Promise<void> {
    const token = ++this.rampToken;
    if (!this.full || !this.minimal) return;
    await this.rampStereoVolumes(await resolveVolumeFromSound(this.full), await resolveVolumeFromSound(this.minimal), 0, 0, durationMs, token);
  }

  private async rampStereoVolumes(
    fromFull: number,
    fromMinimal: number,
    toFull: number,
    toMinimal: number,
    durationMs: number,
    token: number,
  ): Promise<void> {
    const steps = Math.max(8, Math.floor(durationMs / 42));
    for (let i = 0; i <= steps; i++) {
      if (this.disposed || token !== this.rampToken || !this.full || !this.minimal) return;
      const t = i / steps;
      await this.full.setVolumeAsync(fromFull + (toFull - fromFull) * t).catch(() => {});
      await this.minimal.setVolumeAsync(fromMinimal + (toMinimal - fromMinimal) * t).catch(() => {});
      if (i < steps) await new Promise((r) => setTimeout(r, Math.floor(durationMs / steps)));
    }
  }

  private async rampStereoRate(fromRate: number, toRate: number, durationMs: number, token: number): Promise<void> {
    if (!this.full || !this.minimal) return;
    const steps = Math.max(8, Math.floor(durationMs / 55));
    for (let i = 0; i <= steps; i++) {
      if (this.disposed || token !== this.rampToken || !this.full || !this.minimal) return;
      const t = i / steps;
      const rate = fromRate + (toRate - fromRate) * t;
      await this.full.setRateAsync(rate, true).catch(() => {});
      await this.minimal.setRateAsync(rate, true).catch(() => {});
      if (i < steps) await new Promise((r) => setTimeout(r, Math.floor(durationMs / steps)));
    }
  }

  async dispose(): Promise<void> {
    this.disposed = true;
    this.rampToken += 1;
    const full = this.full;
    const minimal = this.minimal;
    this.full = null;
    this.minimal = null;
    await Promise.all([
      full?.stopAsync().catch(() => {}) ?? Promise.resolve(),
      minimal?.stopAsync().catch(() => {}) ?? Promise.resolve(),
    ]);
    await Promise.all([full?.unloadAsync().catch(() => {}) ?? Promise.resolve(), minimal?.unloadAsync().catch(() => {}) ?? Promise.resolve()]);
  }
}
