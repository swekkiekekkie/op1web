import type { MidiChannel, NoteEvent, StepContext } from "../types/music";
import type {
  ArpPatternState,
  ArpPatternStep,
  ChordProgressionState,
  GridPattern,
  MarkovPatternSettings,
  PatternInstance,
  PatternSourceId,
  PatternTimelineState,
  PipelineConfig,
  PolyrhythmSettings,
  RandomPatternSettings,
} from "../store/useStore";
import type { ArpSettings } from "../types/music";
import type { StepEventPipeline, MusicContext, ChordSource, PatternSource, NoteMapper } from "./modules";
import { scalePcs } from "./theory";
import type { TheorySettings, QuantizeMode } from "../store/useStore";
import { timelineIndexAtStep } from "../timeline/stepTimeline";

export interface PatternArpEngineSettings {
  channel: MidiChannel;
  arp: ArpSettings;
  chordFallback: number[]; // if progression disabled/empty
  progression: ChordProgressionState;
  pattern: ArpPatternState;
  pipeline: PipelineConfig;
  patternTimeline: PatternTimelineState;
  patternInstances: Record<string, PatternInstance>;
  polyrhythm: PolyrhythmSettings;
  theory: TheorySettings;
}

export class PatternArpEngine {
  private settings: PatternArpEngineSettings = {
    channel: 1,
    arp: { mode: "up", rate: "1/16", gate: 0.7, swing: 0 },
    chordFallback: [],
    progression: {
      enabled: false,
      items: [],
      loop: { enabled: true, startIndex: 0, endIndex: 0 },
      playhead: { chordIndex: 0 },
      voiceLeading: { enabled: false, centerNote: 60 },
    },
    pattern: {
      mode: "sequence",
      steps: [],
      grid: { rows: 12, cols: 16, cells: [] },
      random: { density: 0.5, maxNotes: 1 },
      euclid: { steps: 16, pulses: 5, rotate: 0, degree: 0, octave: 0, stabNotes: 1 },
    },
    pipeline: {
      chordSourceId: "progressionChord",
      patternSourceId: "sequence",
      noteMapperId: "chordDegreesWrap",
      postFxIds: ["quantize"],
      markov: { steps: 16, startDegree: 0, octave: 0, stabNotes: 1, matrix: [], seed: 1 },
    },
    patternTimeline: { enabled: false, items: [], loop: { enabled: true, startIndex: 0, endIndex: 0 }, playhead: { blockIndex: 0 } },
    patternInstances: {},
    polyrhythm: { enabled: false, patternCycleSteps: 16 },
    theory: { keyRootPc: 0, scaleMode: "major", keyEnabled: true, quantize: { enabled: false, mode: "nearest" } },
  };

  setSettings(next: PatternArpEngineSettings): void {
    this.settings = next;
  }

  /** Returns the chord index for the current step and updates progression playhead (caller should store it). */
  chordIndexAtStep(stepIndex: number): number {
    const prog = this.settings.progression;
    if (!prog.enabled || prog.items.length === 0) return 0;
    return timelineIndexAtStep(prog.items, prog.loop, stepIndex).index;
  }

  currentChordNotes(stepIndex: number): number[] {
    const prog = this.settings.progression;
    if (prog.enabled && prog.items.length > 0) {
      const idx = this.chordIndexAtStep(stepIndex);
      return prog.items[idx]?.chord.notes ?? [];
    }
    return this.settings.chordFallback;
  }

  generateStepEvents(step: StepContext): { events: NoteEvent[]; chordIndex: number; patternBlockIndex?: number } {
    const pipeline = buildPipeline(this.settings);
    const chordStepIndex = step.stepIndex;
    const patternStepIndex = this.settings.polyrhythm.enabled
      ? ((step.stepIndex % Math.max(1, this.settings.polyrhythm.patternCycleSteps)) +
          Math.max(1, this.settings.polyrhythm.patternCycleSteps)) %
        Math.max(1, this.settings.polyrhythm.patternCycleSteps)
      : step.stepIndex;
    const ctx: MusicContext = {
      step,
      chordStepIndex,
      patternStepIndex,
      progression: this.settings.progression,
      pattern: this.settings.pattern,
      chordFallback: this.settings.chordFallback,
    };
    return pipeline.generate(ctx);
  }
}

function buildPipeline(settings: PatternArpEngineSettings): StepEventPipeline {
  const chordSource: ChordSource = {
    getChordNotes: (ctx) => {
      const pipeline = settings.pipeline;
      if (pipeline.chordSourceId === "liveChord") {
        return { notes: ctx.chordFallback, chordIndex: 0 };
      }
      // progressionChord
      const prog = ctx.progression;
      if (!prog.enabled || prog.items.length === 0) return { notes: ctx.chordFallback, chordIndex: 0 };
      const idx = chordIndexAtStep(prog, ctx.chordStepIndex);
      const chord = prog.items[idx]?.chord ?? null;
      const baseNotes = chord?.notes ?? [];
      const notes = prog.voiceLeading.enabled
        ? voiceLeadNotes(baseNotes, {
            centerNote: prog.voiceLeading.centerNote,
            prev: lastVoicingByChordIndex.get(idx) ?? null,
          })
        : baseNotes;
      if (prog.voiceLeading.enabled) lastVoicingByChordIndex.set(idx, notes);
      return { notes, chordIndex: idx };
    },
  };

  const patternSource: PatternSource = {
    getHits: (ctx, chordNotes) => {
      const ps = settings.pipeline.patternSourceId;
      const chordLen = chordNotes.length;
      const stepIndex = ctx.patternStepIndex;
      if (ps === "patternTimeline") {
        // Note: playhead update handled by pipeline.generate via metadata.
        return patternTimelineHits(settings.patternTimeline, {
          stepIndex,
          chordLen,
          chordNotes,
          rngSeed: ctx.step.rngSeed,
          fallback: ctx.pattern,
          pipelineMarkov: settings.pipeline.markov,
          patternInstances: settings.patternInstances,
          arpMode: settings.arp.mode,
        }).hits;
      }
      if (ps === "markov") {
        return markovHits({ stepIndex, chordLen, rngSeed: ctx.step.rngSeed, cfg: settings.pipeline.markov });
      }
      if (ps === "arp") {
        return arpHits({ stepIndex, chordNotes, mode: settings.arp.mode, rngSeed: ctx.step.rngSeed });
      }
      // explicit mode
      return hitsFromSourceId(ps, ctx.pattern, { stepIndex, chordLen, rngSeed: ctx.step.rngSeed, markov: settings.pipeline.markov });
    },
  };

  const noteMapper: NoteMapper = {
    mapHitsToNotes: (hits, chordNotes) => {
      // Preserve incoming chord order; pattern sources can sort/shape degrees as needed.
      const chord = [...chordNotes];
      const len = chord.length;
      if (len === 0) return [];
      const notes: number[] = [];
      for (const h of hits) {
        const idx = ((h.degree % len) + len) % len;
        const base = chord[idx];
        const note = Math.max(0, Math.min(127, Math.floor(base + h.octave * 12)));
        notes.push(note);
      }
      return notes;
    },
  };

  const pipeline: StepEventPipeline = {
    generate: (ctx) => {
      const { notes: chordNotes, chordIndex } = chordSource.getChordNotes(ctx);
      if (chordNotes.length === 0) return { events: [], chordIndex };

      let patternBlockIndex: number | undefined = undefined;
      let hits = patternSource.getHits(ctx, chordNotes);
      if (settings.pipeline.patternSourceId === "patternTimeline") {
        const r = patternTimelineHits(settings.patternTimeline, {
          stepIndex: ctx.patternStepIndex,
          chordLen: chordNotes.length,
          chordNotes,
          rngSeed: ctx.step.rngSeed,
          fallback: ctx.pattern,
          pipelineMarkov: settings.pipeline.markov,
          patternInstances: settings.patternInstances,
          arpMode: settings.arp.mode,
        });
        hits = r.hits;
        patternBlockIndex = r.blockIndex;
      }
      if (hits.length === 0) return { events: [], chordIndex };

      const notes = noteMapper.mapHitsToNotes(hits.map((h) => ({ degree: h.degree, octave: h.octave })), chordNotes);
      const events = notesToNoteEvents({
        step: ctx.step,
        channel: settings.channel,
        gate: settings.arp.gate,
        swing: settings.arp.swing,
        notes: settings.pipeline.postFxIds.includes("quantize")
          ? applyQuantizeIfEnabled(settings.theory, notes)
          : notes,
      });
      return { events, chordIndex, patternBlockIndex };
    },
  };

  return pipeline;
}

// Very simple v1 voice leading:
// - Keep chord size the same
// - Choose octaves to keep each tone near previous voicing (or centerNote if no prev)
const lastVoicingByChordIndex = new Map<number, number[]>();

function voiceLeadNotes(
  notes: number[],
  opts: { centerNote: number; prev: number[] | null },
): number[] {
  const chord = [...notes].sort((a, b) => a - b);
  if (chord.length === 0) return chord;

  const target = Math.max(0, Math.min(127, Math.floor(opts.centerNote)));
  const prev = opts.prev ? [...opts.prev].sort((a, b) => a - b) : null;

  // Work in pitch classes, then pick octave nearest to target/prev.
  const pcs = chord.map((n) => ((n % 12) + 12) % 12);
  const res: number[] = [];
  for (let i = 0; i < pcs.length; i++) {
    const pc = pcs[i];
    const ref = prev ? prev[Math.min(i, prev.length - 1)] : target + (i - Math.floor(pcs.length / 2)) * 4;
    const baseOct = ref - (((ref % 12) + 12) % 12);
    const candidates = [baseOct + pc - 12, baseOct + pc, baseOct + pc + 12].filter((x) => x >= 0 && x <= 127);
    let best = candidates[0] ?? Math.max(0, Math.min(127, baseOct + pc));
    let bestD = Math.abs(best - ref);
    for (const c of candidates) {
      const d = Math.abs(c - ref);
      if (d < bestD) {
        best = c;
        bestD = d;
      }
    }
    res.push(best);
  }
  return res.sort((a, b) => a - b);
}

function applyQuantizeIfEnabled(theory: TheorySettings, notes: number[]): number[] {
  if (!theory.quantize.enabled) return notes;
  const pcs = scalePcs(theory.keyRootPc, theory.scaleMode);
  return notes.map((n) => quantizeToScale(n, pcs, theory.quantize.mode));
}

function quantizeToScale(note: number, scale: number[], mode: QuantizeMode): number {
  const n = Math.max(0, Math.min(127, Math.floor(note)));
  const pc = ((n % 12) + 12) % 12;
  const baseOct = n - pc;
  const candidates: number[] = [];
  for (const s of scale) {
    candidates.push(baseOct + s);
    candidates.push(baseOct + s - 12);
    candidates.push(baseOct + s + 12);
  }
  const valid = candidates.filter((x) => x >= 0 && x <= 127).sort((a, b) => a - b);
  if (valid.length === 0) return n;
  if (mode === "down") {
    for (let i = valid.length - 1; i >= 0; i--) if (valid[i] <= n) return valid[i];
    return valid[0];
  }
  if (mode === "up") {
    for (let i = 0; i < valid.length; i++) if (valid[i] >= n) return valid[i];
    return valid[valid.length - 1];
  }
  // nearest
  let best = valid[0];
  let bestD = Math.abs(best - n);
  for (const v of valid) {
    const d = Math.abs(v - n);
    if (d < bestD) {
      bestD = d;
      best = v;
    }
  }
  return best;
}

function chordIndexAtStep(prog: ChordProgressionState, stepIndex: number): number {
  if (!prog.enabled || prog.items.length === 0) return 0;
  return timelineIndexAtStep(prog.items, prog.loop, stepIndex).index;
}

function sequenceHits(opts: { stepIndex: number; steps: ArpPatternStep[] }) {
  const { stepIndex, steps } = opts;
  if (steps.length === 0) return [];
  const patIdx = ((stepIndex % steps.length) + steps.length) % steps.length;
  const st = steps[patIdx];
  if (st.rest) return [];
  return [{ degree: st.degree, octave: st.octave, tie: st.tie, gateMul: st.gateMul }];
}

function gridHits(opts: { stepIndex: number; chordLen: number; grid: GridPattern }) {
  const { stepIndex, chordLen, grid } = opts;
  const cols = Math.max(1, Math.floor(grid.cols));
  const rows = Math.max(1, Math.floor(grid.rows));
  if (grid.cells.length < rows * cols) return [];
  const col = ((stepIndex % cols) + cols) % cols;

  const hits: Array<{ degree: number; octave: number }> = [];
  for (let row = 0; row < rows; row++) {
    const on = grid.cells[row * cols + col] ?? false;
    if (!on) continue;
    const degree = row % Math.max(1, chordLen);
    const octave = Math.floor(row / Math.max(1, chordLen));
    hits.push({ degree, octave });
  }
  return hits;
}

function randomHits(opts: { rngSeed: number; chordLen: number; random: RandomPatternSettings }) {
  const { rngSeed, chordLen, random } = opts;
  const density = clampRange(random.density, 0, 1);
  const maxNotes = Math.max(1, Math.floor(random.maxNotes));
  const rand = mulberry32(rngSeed);
  if (rand() > density) return [];
  const count = 1 + Math.floor(rand() * maxNotes);

  const chosen = new Set<number>();
  while (chosen.size < Math.min(count, chordLen) && chosen.size < 16) {
    chosen.add(Math.floor(rand() * chordLen));
  }

  return [...chosen].map((degree) => ({ degree, octave: 0 }));
}

function arpHits(opts: { stepIndex: number; chordNotes: number[]; mode: ArpSettings["mode"]; rngSeed: number }) {
  const { stepIndex, chordNotes, mode, rngSeed } = opts;
  const len = chordNotes.length;
  if (len === 0) return [];
  if (len === 1) return [{ degree: 0, octave: 0 }];

  const idx = (() => {
    if (mode === "random") {
      const rand = mulberry32(rngSeed);
      return Math.floor(rand() * len);
    }
    if (mode === "down") {
      return (len - 1 - (stepIndex % len) + len) % len;
    }
    if (mode === "upDown") {
      // bounce 0..n-1..0.. (period 2n-2)
      const period = Math.max(1, 2 * len - 2);
      const p = ((stepIndex % period) + period) % period;
      const pos = p < len ? p : period - p;
      return Math.max(0, Math.min(len - 1, pos));
    }
    // asPlayed / up
    return ((stepIndex % len) + len) % len;
  })();

  return [{ degree: idx, octave: 0 }];
}

function hitsFromPatternMode(
  pattern: ArpPatternState,
  opts: { stepIndex: number; chordLen: number; rngSeed: number; markov: MarkovPatternSettings },
) {
  switch (pattern.mode) {
    case "grid":
      return gridHits({ stepIndex: opts.stepIndex, chordLen: opts.chordLen, grid: pattern.grid });
    case "random":
      return randomHits({ rngSeed: opts.rngSeed, chordLen: opts.chordLen, random: pattern.random });
    case "euclid":
      return euclidHits({
        stepIndex: opts.stepIndex,
        chordLen: opts.chordLen,
        steps: pattern.euclid.steps,
        pulses: pattern.euclid.pulses,
        rotate: pattern.euclid.rotate,
        degree: pattern.euclid.degree,
        octave: pattern.euclid.octave,
        stabNotes: pattern.euclid.stabNotes,
      });
    case "sequence":
    default:
      return sequenceHits({ stepIndex: opts.stepIndex, steps: pattern.steps });
  }
}

function hitsFromSourceId(
  id: Exclude<PatternSourceId, "patternTimeline" | "markov" | "arp">,
  pattern: ArpPatternState,
  opts: { stepIndex: number; chordLen: number; rngSeed: number; markov: MarkovPatternSettings },
) {
  if (id === "grid") return gridHits({ stepIndex: opts.stepIndex, chordLen: opts.chordLen, grid: pattern.grid });
  if (id === "random") return randomHits({ rngSeed: opts.rngSeed, chordLen: opts.chordLen, random: pattern.random });
  if (id === "euclid")
    return euclidHits({
      stepIndex: opts.stepIndex,
      chordLen: opts.chordLen,
      steps: pattern.euclid.steps,
      pulses: pattern.euclid.pulses,
      rotate: pattern.euclid.rotate,
      degree: pattern.euclid.degree,
      octave: pattern.euclid.octave,
      stabNotes: pattern.euclid.stabNotes,
    });
  // sequence
  return sequenceHits({ stepIndex: opts.stepIndex, steps: pattern.steps });
}

function markovHits(opts: { stepIndex: number; chordLen: number; rngSeed: number; cfg: MarkovPatternSettings }) {
  const n = Math.max(1, Math.floor(opts.cfg.steps));
  const idx = ((opts.stepIndex % n) + n) % n;
  const deg = markovDegreeAt(idx, opts.chordLen, opts.cfg);
  const count = Math.max(1, Math.min(16, Math.floor(opts.cfg.stabNotes)));
  const hits: Array<{ degree: number; octave: number }> = [];
  for (let i = 0; i < count; i++) hits.push({ degree: deg + i, octave: Math.floor(opts.cfg.octave) });
  return hits;
}

type MarkovCacheKey = string;
const markovCache = new Map<MarkovCacheKey, number[]>(); // degrees per step

function markovDegreeAt(stepInCycle: number, chordLen: number, cfg: MarkovPatternSettings): number {
  const n = Math.max(1, Math.floor(cfg.steps));
  const len = Math.max(1, chordLen);
  const key: MarkovCacheKey = JSON.stringify({
    n,
    len,
    start: Math.floor(cfg.startDegree),
    seed: Math.floor(cfg.seed),
    matrix: cfg.matrix,
  });
  let seq = markovCache.get(key);
  if (!seq || seq.length !== n) {
    seq = buildMarkovDegrees(n, len, cfg);
    markovCache.set(key, seq);
  }
  return seq[Math.max(0, Math.min(n - 1, stepInCycle))] ?? 0;
}

function buildMarkovDegrees(n: number, chordLen: number, cfg: MarkovPatternSettings): number[] {
  const start = ((Math.floor(cfg.startDegree) % chordLen) + chordLen) % chordLen;
  const matrix = normalizeMatrix(cfg.matrix, chordLen);
  const rand = mulberry32((Math.floor(cfg.seed) ^ 0x9e3779b9) >>> 0);
  const seq: number[] = [start];
  for (let i = 1; i < n; i++) {
    const prev = seq[i - 1] ?? start;
    const row = matrix[prev] ?? null;
    seq.push(pickIndex(row, rand));
  }
  return seq;
}

function normalizeMatrix(m: number[][], size: number): number[][] {
  const res: number[][] = [];
  for (let r = 0; r < size; r++) {
    const row = m[r] ?? [];
    const out: number[] = [];
    for (let c = 0; c < size; c++) out[c] = Number.isFinite(row[c]) ? Math.max(0, row[c]) : 0;
    const sum = out.reduce((a, b) => a + b, 0);
    if (sum <= 0) {
      // identity
      for (let c = 0; c < size; c++) out[c] = c === r ? 1 : 0;
    } else {
      for (let c = 0; c < size; c++) out[c] = out[c] / sum;
    }
    res[r] = out;
  }
  return res;
}

function pickIndex(row: number[] | null, rand: () => number): number {
  if (!row || row.length === 0) return 0;
  const x = rand();
  let acc = 0;
  for (let i = 0; i < row.length; i++) {
    acc += row[i] ?? 0;
    if (x <= acc) return i;
  }
  return Math.max(0, row.length - 1);
}

function patternTimelineHits(
  tl: PatternTimelineState,
  opts: {
    stepIndex: number;
    chordLen: number;
    chordNotes: number[];
    rngSeed: number;
    fallback: ArpPatternState;
    pipelineMarkov: MarkovPatternSettings;
    patternInstances: Record<string, PatternInstance>;
    arpMode: ArpSettings["mode"];
  },
): { hits: Array<{ degree: number; octave: number }>; blockIndex: number } {
  if (!tl.enabled || tl.items.length === 0) {
    return {
      hits: hitsFromPatternMode(opts.fallback, {
        stepIndex: opts.stepIndex,
        chordLen: opts.chordLen,
        rngSeed: opts.rngSeed,
        markov: opts.pipelineMarkov,
      }),
      blockIndex: 0,
    };
  }
  const { index: blockIndex, stepInBlock } = timelineIndexAtStep(tl.items, tl.loop, opts.stepIndex);
  const block = tl.items[blockIndex];
  if (!block) return { hits: [], blockIndex };
  const instance = block.instanceId ? opts.patternInstances[block.instanceId] : undefined;
  const useInstance = instance && instance.type === block.type ? instance : undefined;
  const resolvedPattern = useInstance?.pattern ?? block.pattern ?? opts.fallback;
  const resolvedMarkov = useInstance?.markov ?? block.markov ?? opts.pipelineMarkov;
  const resolvedArpMode = useInstance?.arpMode ?? block.arpMode ?? opts.arpMode;
  if (block.type === "markov") {
    return {
      hits: markovHits({ stepIndex: stepInBlock, chordLen: opts.chordLen, rngSeed: opts.rngSeed, cfg: resolvedMarkov }),
      blockIndex,
    };
  }
  if (block.type === "arp") {
    return {
      hits: arpHits({ stepIndex: stepInBlock, chordNotes: opts.chordNotes, mode: resolvedArpMode, rngSeed: opts.rngSeed }),
      blockIndex,
    };
  }
  if (block.type === "patternTimeline") return { hits: [], blockIndex };
  return {
    hits: hitsFromSourceId(block.type as any, resolvedPattern, {
      stepIndex: stepInBlock,
      chordLen: opts.chordLen,
      rngSeed: opts.rngSeed,
      markov: opts.pipelineMarkov,
    }),
    blockIndex,
  };
}


function euclidHits(opts: {
  stepIndex: number;
  chordLen: number;
  steps: number;
  pulses: number;
  rotate: number;
  degree: number;
  octave: number;
  stabNotes: number;
}) {
  const { stepIndex, chordLen, steps, pulses, rotate, degree, octave, stabNotes } = opts;
  const n = Math.max(1, Math.floor(steps));
  const k = Math.max(0, Math.min(n, Math.floor(pulses)));
  if (k === 0) return [];
  const r = Math.floor(rotate);

  const idx = ((stepIndex % n) + n) % n;
  const hit = euclidIsHit(n, k, (idx + r) % n);
  if (!hit) return [];

  const count = Math.max(1, Math.min(16, Math.floor(stabNotes)));
  const hits: Array<{ degree: number; octave: number }> = [];
  for (let i = 0; i < count; i++) {
    hits.push({ degree: degree + i, octave });
  }
  // If chord is shorter, mapper will wrap degree % chordLen.
  void chordLen;
  return hits;
}

// Fast Euclid hit test: distributes k pulses over n steps.
// Using bucket method: step i is a hit if floor((i+1)*k/n) != floor(i*k/n)
function euclidIsHit(n: number, k: number, i: number): boolean {
  const a = Math.floor(((i + 1) * k) / n);
  const b = Math.floor((i * k) / n);
  return a !== b;
}

function notesToNoteEvents(opts: {
  step: StepContext;
  channel: MidiChannel;
  gate: number;
  swing: number;
  notes: number[];
}): NoteEvent[] {
  const { step, channel, gate, swing, notes } = opts;
  const g = clampRange(gate, 0, 1);
  const durTicks = Math.max(1, Math.round(g * step.stepTicks));
  const noteOnTick = step.stepTick + swingOffsetTicks(step, swing);
  const noteOffTick = Math.min(noteOnTick + durTicks, step.stepTick + step.stepTicks);
  const velocity = 100;

  const events: NoteEvent[] = [];
  for (const note of notes) {
    events.push({ type: "noteOn", tick: noteOnTick, channel, note, velocity });
    events.push({ type: "noteOff", tick: noteOffTick, channel, note, velocity: 0 });
  }
  return events;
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

