import type { Tick, TransportState } from "../types/music";
import type { Clock } from "./Clock";

type SyncState = "idle" | "locked" | "holdover";

const MIDI_CLOCKS_PER_QN = 24;
const TICKS_PER_MIDI_CLOCK = 4; // with PPQ=96 => 96/24 = 4
const DEFAULT_MISSING_CLOCK_MS = 250;
const DEFAULT_WINDOW_CLOCKS = 96; // longer window = more stable (≈ 4 quarter notes worth of F8 intervals)
const DEFAULT_SMOOTHING_ALPHA = 0.15;

export class MidiClockFollower implements Clock {
  private readonly ppq: 96;

  private bpm = 120;
  private syncState: SyncState = "idle";

  private lastF8AtMs: number | null = null;
  private timeWindow: number[] = [];
  private readonly windowSize: number;
  private readonly smoothingAlpha: number;
  private smoothedDtMs: number | null = null;

  private everLocked = false;

  // tick state: when locked we advance exactly per F8; when holdover we advance by time
  private tickNow: Tick = 0;

  // time mapping anchor used for timeAtTick/tickAtTime in holdover and for scheduling between clocks
  private anchorTimeMs: number;
  private anchorTick: Tick = 0;
  private phaseOffsetTicks = 0;

  private missingClockMs: number;

  // SPP (16th-note units)
  private pendingSppTick: Tick | null = null;

  constructor(opts: {
    ppq: 96;
    windowClocks?: number;
    missingClockMs?: number;
    smoothingAlpha?: number;
  }) {
    this.ppq = opts.ppq;
    this.windowSize = Math.max(12, opts.windowClocks ?? DEFAULT_WINDOW_CLOCKS);
    this.missingClockMs = Math.max(50, opts.missingClockMs ?? DEFAULT_MISSING_CLOCK_MS);
    this.smoothingAlpha = clamp01(opts.smoothingAlpha ?? DEFAULT_SMOOTHING_ALPHA);
    this.anchorTimeMs = performance.now();
  }

  isLocked(): boolean {
    return this.syncState === "locked";
  }

  hasEverLocked(): boolean {
    return this.everLocked;
  }

  getTransport(): TransportState {
    return {
      running: true,
      tick: this.tickAtTime(performance.now()),
      bpm: this.bpm,
      clockMode: "external",
      ppq: this.ppq,
    };
  }

  start(nowMs?: number): void {
    void nowMs;
  }

  stop(nowMs?: number): void {
    void nowMs;
  }

  setBpm(bpm: number): void {
    this.bpm = Math.max(1, bpm);
    const now = performance.now();
    this.reanchor(now, this.tickAtTime(now));
  }

  nudgePhaseTicks(deltaTicks: number): void {
    if (!Number.isFinite(deltaTicks) || deltaTicks === 0) return;
    this.phaseOffsetTicks += deltaTicks;
  }

  tickAtTime(timeMs: number): Tick {
    // If locked and external is running, "current tick" is tickNow plus any small fractional drift since last anchor.
    // In holdover (or before any clocks), we advance from anchor using last-known bpm.
    const msPerTick = this.msPerTick();
    const dt = timeMs - this.anchorTimeMs;
    return this.anchorTick + Math.floor(dt / msPerTick - this.phaseOffsetTicks + 1e-6);
  }

  timeAtTick(tick: Tick): number {
    const msPerTick = this.msPerTick();
    return this.anchorTimeMs + (tick - this.anchorTick + this.phaseOffsetTicks) * msPerTick;
  }

  /** Feed raw bytes from MIDI input. `timeMs` should be aligned with performance.now(). */
  onMidiMessage(data: Uint8Array, timeMs: number): { relocked: boolean } {
    this.maybeEnterHoldover(timeMs);

    const status = data[0];
    if (status === 0xf8) return this.onF8(timeMs);
    if (status === 0xfa) return this.onStart(timeMs);
    if (status === 0xfb) return this.onContinue(timeMs);
    if (status === 0xfc) return this.onStop(timeMs);
    if (status === 0xf2) return this.onSpp(data);

    return { relocked: false };
  }

  private maybeEnterHoldover(nowMs: number): void {
    if (this.lastF8AtMs === null) return;
    const gapMs = nowMs - this.lastF8AtMs;
    if (gapMs > this.missingClockMs && this.syncState === "locked") {
      // Switch to holdover without changing tick continuity.
      this.syncState = "holdover";
      this.reanchor(nowMs, this.tickAtTime(nowMs));
    }
  }

  private onF8(timeMs: number): { relocked: boolean } {
    const prevAt = this.lastF8AtMs;
    this.lastF8AtMs = timeMs;

    if (prevAt !== null) {
      const dt = timeMs - prevAt;
      // Outlier rejection: ignore absurdly large/small intervals (tab throttling / hiccups)
      if (this.isPlausibleClockDelta(dt) && this.isConsistentClockDelta(dt)) {
        this.timeWindow.push(timeMs);
        if (this.timeWindow.length > this.windowSize) this.timeWindow.shift();
        this.recomputeBpmFromWindow();
      }
    } else {
      this.timeWindow = [timeMs];
    }

    const relocking = this.syncState !== "locked";
    this.syncState = "locked";
    this.everLocked = true;

    // Many devices (likely OP-1) send F8 without FA/FB. In that case, treat F8 as "running".
    // Treat F8 as "running" for devices that do not send FA/FB (common).

    // Tick advance MUST be driven by the F8 count (perfect mapping at PPQ=96).
    // - On (re)lock: snap to grid and do NOT add an extra 4 ticks yet (prevents double-advance).
    // - When already locked: advance by exactly +4 ticks per F8.
    if (relocking) {
      this.tickNow = snapTo4(this.tickAtTime(timeMs));
    } else {
      this.tickNow = snapTo4(this.tickNow + TICKS_PER_MIDI_CLOCK);
    }

    this.reanchor(timeMs, this.tickNow);
    return { relocked: relocking };
  }

  private onStart(timeMs: number): { relocked: boolean } {
    const tick = this.consumePendingSppTick() ?? 0;
    this.tickNow = snapTo4(tick);
    // Wait for F8 to declare a proper lock; until then we're effectively "idle/holdover".
    this.syncState = "idle";
    this.lastF8AtMs = null;
    this.timeWindow = [];
    this.smoothedDtMs = null;
    this.reanchor(timeMs, this.tickNow);
    return { relocked: false };
  }

  private onContinue(timeMs: number): { relocked: boolean } {
    const spp = this.consumePendingSppTick();
    if (typeof spp === "number") {
      this.tickNow = snapTo4(spp);
    } else {
      this.tickNow = snapTo4(this.tickAtTime(timeMs));
    }
    this.syncState = "idle";
    this.lastF8AtMs = null;
    this.timeWindow = [];
    this.smoothedDtMs = null;
    this.reanchor(timeMs, this.tickNow);
    return { relocked: false };
  }

  private onStop(timeMs: number): { relocked: boolean } {
    // Desired behavior: fall back to our own clock with last known bpm (holdover).
    this.syncState = "holdover";
    this.reanchor(timeMs, this.tickAtTime(timeMs));
    return { relocked: false };
  }

  private onSpp(data: Uint8Array): { relocked: boolean } {
    if (data.length < 3) return { relocked: false };
    const lsb = data[1] & 0x7f;
    const msb = data[2] & 0x7f;
    const sppBeats = (msb << 7) | lsb; // 1 MIDI beat = 1/16 note
    const tick = sppBeats * 24; // 16th note = 24 ticks at PPQ=96
    this.pendingSppTick = tick;
    return { relocked: false };
  }

  private consumePendingSppTick(): Tick | null {
    const t = this.pendingSppTick;
    this.pendingSppTick = null;
    return t;
  }

  private recomputeBpmFromWindow(): void {
    if (this.timeWindow.length < 2) return;
    const first = this.timeWindow[0];
    const last = this.timeWindow[this.timeWindow.length - 1];
    const span = last - first;
    const samples = this.timeWindow.length - 1;
    if (span <= 0 || samples <= 0) return;
    const avgDt = span / samples;
    if (!Number.isFinite(avgDt) || avgDt <= 0) return;
    if (this.smoothedDtMs === null) this.smoothedDtMs = avgDt;
    else this.smoothedDtMs = this.smoothedDtMs + (avgDt - this.smoothedDtMs) * this.smoothingAlpha;
    const qnMs = this.smoothedDtMs * MIDI_CLOCKS_PER_QN;
    const bpm = 60000 / qnMs;
    if (Number.isFinite(bpm) && bpm > 1 && bpm < 400) this.bpm = bpm;
  }

  private msPerTick(): number {
    return 60000 / (this.bpm * this.ppq);
  }

  private isPlausibleClockDelta(dt: number): boolean {
    if (dt <= 1 || dt >= 200) return false;
    return true;
  }

  private isConsistentClockDelta(dt: number): boolean {
    if (this.smoothedDtMs === null) return true;
    const min = this.smoothedDtMs * 0.5;
    const max = this.smoothedDtMs * 1.8;
    return dt >= min && dt <= max;
  }

  private reanchor(timeMs: number, tick: Tick): void {
    this.anchorTimeMs = timeMs;
    this.anchorTick = tick;
  }
}

function snapTo4(tick: Tick): Tick {
  return Math.floor(tick / TICKS_PER_MIDI_CLOCK) * TICKS_PER_MIDI_CLOCK;
}

function clamp01(value: number): number {
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}
