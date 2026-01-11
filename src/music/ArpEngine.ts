import type {
  ArpSettings,
  MidiChannel,
  MusicalSettings,
  NoteEvent,
  StepContext,
} from "../types/music";

export interface ArpEngineSettings {
  musical: MusicalSettings;
  arp: ArpSettings;
  notePool: number[];
}

export class ArpEngine {
  private settings: ArpEngineSettings = {
    musical: { channel: 1 },
    arp: { mode: "up", rate: "1/16", gate: 0.7, swing: 0 },
    notePool: [],
  };

  private seqPos = 0;
  private upDownDir: 1 | -1 = 1;

  constructor() {}

  setSettings(settings: ArpEngineSettings): void {
    this.settings = {
      musical: settings.musical,
      arp: settings.arp,
      notePool: sanitizePool(settings.notePool),
    };
    // Keep seq position; orchestrator can call resetSequence() when it wants retrigger.
  }

  resetSequence(): void {
    this.seqPos = 0;
    this.upDownDir = 1;
  }

  generateStepEvents(step: StepContext): NoteEvent[] {
    const { notePool, arp, musical } = this.settings;
    const poolLen = notePool.length;
    if (poolLen === 0) return [];

    const channel: MidiChannel = musical.channel;
    const velocity = 100;

    const note = pickNote({
      pool: notePool,
      mode: arp.mode,
      step,
      seqPos: this.seqPos,
      upDownDir: this.upDownDir,
    });

    // Advance sequence for non-random modes.
    if (arp.mode !== "random") {
      if (arp.mode === "upDown" && poolLen > 1) {
        // bounce between ends: 0..n-1..0..
        const next = this.seqPos + this.upDownDir;
        if (next >= poolLen) {
          this.upDownDir = -1;
          this.seqPos = poolLen - 2;
        } else if (next < 0) {
          this.upDownDir = 1;
          this.seqPos = 1;
        } else {
          this.seqPos = next;
        }
      } else {
        this.seqPos = (this.seqPos + 1) % poolLen;
      }
    }

    const swingOffset = swingOffsetTicks(step, arp.swing);
    const noteOnTick = step.stepTick + swingOffset;

    const gate = clampRange(arp.gate, 0, 1);
    const durTicks = Math.max(1, Math.round(gate * step.stepTicks));
    const maxOffTick = step.stepTick + step.stepTicks;
    const noteOffTick = Math.min(noteOnTick + durTicks, maxOffTick);

    return [
      { type: "noteOn", tick: noteOnTick, channel, note, velocity },
      { type: "noteOff", tick: noteOffTick, channel, note, velocity: 0 },
    ];
  }
}

function sanitizePool(pool: number[]): number[] {
  return pool
    .map((n) => Math.max(0, Math.min(127, Math.floor(n))))
    .filter((n, i, arr) => arr.indexOf(n) === i);
}

function clampRange(n: number, min: number, max: number): number {
  if (Number.isNaN(n)) return min;
  return Math.max(min, Math.min(max, n));
}

function swingOffsetTicks(step: StepContext, swing: number): number {
  const amt = clampRange(swing, 0, 0.5);
  if (amt <= 0) return 0;
  // Simple 16th-grid swing: delay every other step.
  const isOffStep = step.stepIndex % 2 === 1;
  if (!isOffStep) return 0;
  return Math.round(amt * step.stepTicks);
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function rand() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickNote(opts: {
  pool: number[];
  mode: ArpSettings["mode"];
  step: StepContext;
  seqPos: number;
  upDownDir: 1 | -1;
}): number {
  const { pool, mode, step, seqPos } = opts;
  const len = pool.length;

  if (len === 1) return pool[0];

  switch (mode) {
    case "down": {
      const sorted = [...pool].sort((a, b) => b - a);
      return sorted[seqPos % len];
    }
    case "upDown": {
      const sorted = [...pool].sort((a, b) => a - b);
      return sorted[seqPos % len];
    }
    case "random": {
      const rand = mulberry32(step.rngSeed);
      const idx = Math.floor(rand() * len);
      return pool[idx];
    }
    case "asPlayed": {
      return pool[seqPos % len];
    }
    case "up":
    default: {
      const sorted = [...pool].sort((a, b) => a - b);
      return sorted[seqPos % len];
    }
  }
}

