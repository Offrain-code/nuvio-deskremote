export interface WebRtcQualitySample {
  lossPct: number;
  rttMs: number;
  jitterMs: number;
  fps?: number;
}

export const ABR_LADDER_KBPS = [600, 1100, 1800, 2600, 3800] as const;

const STEP_DOWN_COOLDOWN_MS = 6000;
const STEP_UP_COOLDOWN_MS = 12000;
const CLEAN_SAMPLES_TO_STEP_UP = 3;

const HIGH_LOSS_PCT = 4.0;
const SEVERE_LOSS_PCT = 12.0;
const HIGH_RTT_MS = 320;
const SEVERE_RTT_MS = 650;
const HIGH_JITTER_MS = 55;

const CLEAN_LOSS_PCT = 1.0;
const CLEAN_RTT_MS = 180;
const CLEAN_JITTER_MS = 25;

/**
 * Asymmetric AIMD adaptive bitrate controller for off-LAN H.264 WebRTC streaming:
 * - Drops quickly on packet loss, RTT spike, or high jitter to prevent video stalls;
 * - Recovers gradually only after consecutive clean samples + cooldown to avoid encoder churn.
 */
export class AdaptiveBitrateController {
  private readonly ladder: number[];
  private currentIdx: number;
  private lastChangeMs = 0;
  private cleanStreak = 0;

  constructor(initialBitrateKbps: number, maxBitrateKbps: number) {
    const cap = Math.max(ABR_LADDER_KBPS[0], maxBitrateKbps);
    const filtered: number[] = ABR_LADDER_KBPS.filter((b) => b <= cap);
    if (filtered.length === 0 || filtered[filtered.length - 1] < cap) {
      filtered.push(cap);
    }
    this.ladder = filtered;
    this.currentIdx = this.closestIndex(initialBitrateKbps);
  }

  private closestIndex(kbps: number): number {
    let best = 0;
    let bestDiff = Math.abs(this.ladder[0] - kbps);
    for (let i = 1; i < this.ladder.length; i += 1) {
      const diff = Math.abs(this.ladder[i] - kbps);
      if (diff < bestDiff) {
        best = i;
        bestDiff = diff;
      }
    }
    return best;
  }

  get currentBitrateKbps(): number {
    return this.ladder[this.currentIdx];
  }

  /** Evaluates a periodic WebRTC stats sample and returns a new bitrate in kbps, or null if unchanged. */
  evaluate(sample: WebRtcQualitySample, nowMs = Date.now()): number | null {
    const loss = Number.isFinite(sample.lossPct) ? Math.max(0, sample.lossPct) : 0;
    const rtt = Number.isFinite(sample.rttMs) ? Math.max(0, sample.rttMs) : 0;
    const jitter = Number.isFinite(sample.jitterMs) ? Math.max(0, sample.jitterMs) : 0;

    const severe = loss >= SEVERE_LOSS_PCT || rtt >= SEVERE_RTT_MS;
    const congested = severe || loss >= HIGH_LOSS_PCT || rtt >= HIGH_RTT_MS || jitter >= HIGH_JITTER_MS;

    if (congested) {
      this.cleanStreak = 0;
      if (this.currentIdx === 0) return null;
      if (this.lastChangeMs > 0 && nowMs - this.lastChangeMs < STEP_DOWN_COOLDOWN_MS) {
        return null;
      }
      const dropSteps = severe ? 2 : 1;
      const nextIdx = Math.max(0, this.currentIdx - dropSteps);
      if (nextIdx === this.currentIdx) return null;
      this.currentIdx = nextIdx;
      this.lastChangeMs = nowMs;
      return this.ladder[this.currentIdx];
    }

    const clean = loss < CLEAN_LOSS_PCT && rtt < CLEAN_RTT_MS && jitter < CLEAN_JITTER_MS;
    if (clean) {
      this.cleanStreak += 1;
      if (this.currentIdx >= this.ladder.length - 1) return null;
      if (this.cleanStreak < CLEAN_SAMPLES_TO_STEP_UP) return null;
      if (this.lastChangeMs > 0 && nowMs - this.lastChangeMs < STEP_UP_COOLDOWN_MS) {
        return null;
      }
      this.currentIdx += 1;
      this.cleanStreak = 0;
      this.lastChangeMs = nowMs;
      return this.ladder[this.currentIdx];
    }

    this.cleanStreak = 0;
    return null;
  }
}
