import type { Tick, TransportState } from "../types/music";
import type { Clock } from "./Clock";

function now(): number {
  return performance.now();
}

export class InternalClock implements Clock {
  private readonly ppq: 96;
  private running = false;
  private bpm: number;

  private anchorTimeMs: number;
  private anchorTick: Tick = 0;
  private phaseOffsetTicks = 0;

  constructor(opts: { ppq: 96; bpm: number }) {
    this.ppq = opts.ppq;
    this.bpm = opts.bpm;
    this.anchorTimeMs = now();
  }

  getTransport(): TransportState {
    const tick = this.running ? this.tickAtTime(now()) : this.anchorTick;
    return {
      running: this.running,
      tick,
      bpm: this.bpm,
      clockMode: "internal",
      ppq: this.ppq,
    };
  }

  start(nowMs: number = now()): void {
    if (this.running) return;
    this.anchorTimeMs = nowMs;
    // anchorTick already represents the stop position
    this.running = true;
  }

  stop(nowMs: number = now()): void {
    if (!this.running) return;
    this.anchorTick = this.tickAtTime(nowMs);
    this.anchorTimeMs = nowMs;
    this.running = false;
  }

  setBpm(bpm: number): void {
    const next = Math.max(1, bpm);
    const nowMs = now();
    // Keep continuity by re-anchoring at current tick before changing tempo.
    const tick = this.running ? this.tickAtTime(nowMs) : this.anchorTick;
    this.anchorTick = tick;
    this.anchorTimeMs = nowMs;
    this.bpm = next;
  }

  nudgePhaseTicks(deltaTicks: number): void {
    if (!Number.isFinite(deltaTicks) || deltaTicks === 0) return;
    this.phaseOffsetTicks += deltaTicks;
  }

  tickAtTime(timeMs: number): Tick {
    const msPerTick = this.msPerTick();
    const dt = timeMs - this.anchorTimeMs;
    const ticksSince = dt / msPerTick - this.phaseOffsetTicks;
    return this.anchorTick + Math.floor(ticksSince + 1e-6);
  }

  timeAtTick(tick: Tick): number {
    const msPerTick = this.msPerTick();
    const dtTicks = tick - this.anchorTick + this.phaseOffsetTicks;
    return this.anchorTimeMs + dtTicks * msPerTick;
  }

  private msPerTick(): number {
    return 60000 / (this.bpm * this.ppq);
  }
}
