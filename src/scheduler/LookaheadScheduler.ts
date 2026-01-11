import type { Tick, StepContext, NoteEvent } from "../types/music";
import type { Clock } from "../clock/Clock";
import type { MidiBytes } from "../midi/messages";
import type { MidiSender } from "./MidiSender";

export interface StepEventSource {
  generateStepEvents(step: StepContext): NoteEvent[];
}

export interface SchedulerOptions {
  intervalMs: number;
  scheduleAheadMs: number;
  /** Ensure first scheduled step is at least this far in the future (reduces start jitter). */
  minLeadMs?: number;
  stepTicks: number;
  swing: number; // reserved; swing currently applied in ArpEngine
  ppq: 96;
}

type SchedulerDeps = {
  clock: Clock;
  midi: MidiSender;
  source: StepEventSource;
  encodeNoteEvent: (evt: NoteEvent) => MidiBytes | null;
  getNowMs?: () => number;
};

export class LookaheadScheduler {
  private readonly clock: Clock;
  private readonly midi: MidiSender;
  private readonly source: StepEventSource;
  private readonly encodeNoteEvent: (evt: NoteEvent) => MidiBytes | null;
  private readonly getNowMs: () => number;

  private opts: SchedulerOptions;
  private timer: number | null = null; // setTimeout id
  private running = false;
  private nextLoopAtMs: number | null = null;

  private scheduledThroughTick: Tick = 0; // last scheduled step boundary
  private stepIndex = 0;
  private dbgLoopCount = 0;

  constructor(deps: SchedulerDeps, opts: SchedulerOptions) {
    this.clock = deps.clock;
    this.midi = deps.midi;
    this.source = deps.source;
    this.encodeNoteEvent = deps.encodeNoteEvent;
    this.getNowMs = deps.getNowMs ?? (() => performance.now());
    this.opts = opts;
  }

  start(): void {
    if (this.running) return;
    this.running = true;

    this.resetSchedulingForStart();
    this.scheduleNext();
  }

  stop(): void {
    this.running = false;
    this.nextLoopAtMs = null;
    if (this.timer !== null) {
      window.clearTimeout(this.timer);
      this.timer = null;
    }
  }

  isRunning(): boolean {
    return this.running;
  }

  setStepTicks(stepTicks: number): void {
    this.opts = { ...this.opts, stepTicks };
  }

  setSwing(swing: number): void {
    this.opts = { ...this.opts, swing };
  }

  resetScheduling(fromTick?: Tick): void {
    const tick = fromTick ?? this.clock.getTransport().tick;
    const stepTicks = this.opts.stepTicks;
    const lastBoundary = Math.floor(tick / stepTicks) * stepTicks;
    this.scheduledThroughTick = lastBoundary;
    this.stepIndex = Math.floor(lastBoundary / stepTicks);
  }

  private resetSchedulingForStart(): void {
    const nowMs = this.getNowMs();
    const minLeadMs = Math.max(0, this.opts.minLeadMs ?? 75);
    const targetTick = this.clock.tickAtTime(nowMs + minLeadMs);
    const stepTicks = this.opts.stepTicks;

    // First scheduled step boundary must be >= targetTick.
    const firstBoundary = Math.ceil(targetTick / stepTicks) * stepTicks;
    this.scheduledThroughTick = firstBoundary - stepTicks;
    this.stepIndex = Math.floor(this.scheduledThroughTick / stepTicks);
  }

  private scheduleNext(): void {
    if (!this.running) return;

    const nowMs = this.getNowMs();
    const intervalMs = this.opts.intervalMs;

    if (this.nextLoopAtMs === null) {
      this.nextLoopAtMs = nowMs + intervalMs;
    } else {
      this.nextLoopAtMs += intervalMs;
      // If we fell behind badly (tab throttling / GC), re-anchor to avoid huge catch-up churn.
      if (nowMs - this.nextLoopAtMs > intervalMs * 4) {
        this.nextLoopAtMs = nowMs + intervalMs;
      }
    }

    const delayMs = Math.max(0, this.nextLoopAtMs - nowMs);
    this.timer = window.setTimeout(() => {
      this.loop();
      this.scheduleNext();
    }, delayMs);
  }

  private loop(): void {
    if (!this.running) return;

    const nowMs = this.getNowMs();
    const horizonMs = nowMs + this.opts.scheduleAheadMs;
    const targetTick = this.clock.tickAtTime(horizonMs);

    this.dbgLoopCount++;

    while (this.scheduledThroughTick < targetTick) {
      const nextStepTick = this.scheduledThroughTick + this.opts.stepTicks;
      const nextStepIndex = this.stepIndex + 1;

      const step: StepContext = {
        stepIndex: nextStepIndex,
        stepTick: nextStepTick,
        stepTicks: this.opts.stepTicks,
        transport: this.clock.getTransport(),
        rngSeed: hash32(nextStepIndex),
      };

      const events = this.source.generateStepEvents(step);
      for (const evt of events) {
        const bytes = this.encodeNoteEvent(evt);
        if (!bytes) continue;
        const timeMs = this.clock.timeAtTick(evt.tick);
        this.midi.send(bytes, timeMs);
      }

      this.scheduledThroughTick = nextStepTick;
      this.stepIndex = nextStepIndex;
    }
  }
}

function hash32(n: number): number {
  // small deterministic integer hash
  let x = n | 0;
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
  x = x ^ (x >>> 16);
  return x >>> 0;
}

