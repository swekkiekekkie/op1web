import { create } from "zustand";
import type {
  ArpRate,
  ArpSettings,
  ClockMode,
  MidiChannel,
  MusicalSettings,
  TransportState,
} from "../types/music";
import type { DetectedChord } from "../music/chords";

export interface MidiPortSelection {
  outputId: string | null;
  inputClockId: string | null;
  inputNoteId: string | null;
}

export type OutputMode = "midi" | "audio" | "both";

export interface AudioOutputSettings {
  enabled: boolean;
  masterGain: number;
  waveform: OscillatorType;
  attack: number;
  release: number;
}

export interface OutputSettings {
  mode: OutputMode;
  audio: AudioOutputSettings;
}

type StoreEffects = {
  requestMidiAccess: () => Promise<void>;
  panic: () => void;
  nudgeTransportClock: (steps: number) => void;
};

let effects: StoreEffects = {
  requestMidiAccess: async () => {
    throw new Error("MIDI effects not bound yet");
  },
  panic: () => {
    // no-op until bound
  },
  nudgeTransportClock: () => {
    // no-op until bound
  },
};

export function bindStoreEffects(next: Partial<StoreEffects>) {
  effects = { ...effects, ...next };
}

export interface AppState {
  midi: MidiPortSelection;
  output: OutputSettings;
  transport: TransportState;
  musical: MusicalSettings;
  arp: ArpSettings;
  notePool: number[];
  input: InputSettings;
  hexKeyboard: HexKeyboardSettings;
  noteDisplay: NoteDisplaySettings;
  chordGrid: ChordGridSettings;
  detectedChord: DetectedChord;
  progression: ChordProgressionState;
  pattern: ArpPatternState;
  pipeline: PipelineConfig;
  patternTimeline: PatternTimelineState;
  patternInstances: Record<string, PatternInstance>;
  patternInstanceEditor: PatternInstanceEditorState;
  patternTimelineEditor: PatternTimelineEditorState;
  polyrhythm: PolyrhythmSettings;
  theory: TheorySettings;

  // derived
  stepTicks: number;

  // actions
  requestMidiAccess(): Promise<void>;
  setOutputId(id: string | null): void;
  setInputClockId(id: string | null): void;
  setInputNoteId(id: string | null): void;
  setOutputMode(mode: OutputMode): void;
  setAudioEnabled(enabled: boolean): void;
  setAudioMasterGain(gain: number): void;
  setAudioWaveform(waveform: OscillatorType): void;
  setAudioEnvelope(attack: number, release: number): void;
  setRunning(running: boolean): void;
  setBpm(bpm: number): void;
  /** Engine-only: update tempo estimate without treating it as a user-set value. */
  setEstimatedBpm(bpm: number): void;
  setClockMode(mode: ClockMode): void;
  setChannel(channel: MidiChannel): void;
  setArpMode(mode: ArpSettings["mode"]): void;
  setArpRate(rate: ArpRate): void;
  setGate(gate: number): void;
  setSwing(swing: number): void;
  setNotePool(notes: number[]): void;
  setInputHoldMode(mode: HexHoldMode): void;
  setInputKeyboardDestination(dest: InputSettings["keyboardDestination"]): void;
  setInputPlayThrough(enabled: boolean): void;
  setInputSuppressPlayThroughWhenRunning(enabled: boolean): void;
  setHexEnabled(enabled: boolean): void;
  setHexRowStep(semitones: number): void;
  setHexRootNote(note: number): void;
  setHexVelocity(velocity: number): void;
  setHexGap(gap: number): void;
  setHexSize(size: number): void;
  setHexTileX(extra: number): void;
  setHexTileY(extra: number): void;
  setHexSyncToArp(sync: boolean): void;
  setPianoEnabled(enabled: boolean): void;
  setGuitarEnabled(enabled: boolean): void;
  setChordGridEnabled(enabled: boolean): void;
  setChordGrid(next: ChordGridSettingsUpdate): void;
  setNoteDisplayRange(lowestNote: number, highestNote: number): void;
  setDetectedChord(chord: DetectedChord): void;
  addChordToProgression(chord: DetectedChord): void;
  moveProgressionItem(fromIdx: number, toIdx: number): void;
  removeProgressionItem(id: string): void;
  setProgressionLoop(enabled: boolean, startIndex: number, endIndex: number): void;
  setProgressionItemLengthSteps(id: string, lengthSteps: number): void;
  setProgressionEnabled(enabled: boolean): void;
  setVoiceLeading(enabled: boolean): void;
  setVoiceLeadingCenterNote(note: number): void;
  setPatternSteps(steps: ArpPatternStep[]): void;
  /** Back-compat alias for sequence steps. */
  setPattern(steps: ArpPatternStep[]): void;
  setPatternMode(mode: PatternMode): void;
  setPatternGridSize(rows: number, cols: number): void;
  setPatternGridCell(row: number, col: number, value: boolean): void;
  setPatternRandom(next: Partial<RandomPatternSettings>): void;
  setPatternEuclid(next: Partial<EuclidPatternSettings>): void;
  setPipeline(next: Partial<PipelineConfig>): void;
  setPipelineChordSource(id: ChordSourceId): void;
  setPipelinePatternSource(id: PatternSourceId): void;
  setPipelineNoteMapper(id: NoteMapperId): void;
  setPipelinePostFx(ids: PostFxId[]): void;
  setMarkovConfig(next: Partial<MarkovPatternSettings>): void;
  setPatternTimeline(next: Partial<PatternTimelineState>): void;
  addPatternTimelineBlock(block: PatternTimelineBlock): void;
  movePatternTimelineBlock(fromIdx: number, toIdx: number): void;
  removePatternTimelineBlock(id: string): void;
  setPatternTimelineEnabled(enabled: boolean): void;
  setPatternTimelineLoop(enabled: boolean, startIndex: number, endIndex: number): void;
  setPatternTimelineBlockLengthSteps(id: string, lengthSteps: number): void;
  setPatternTimelineSelectedBlock(id: string | null): void;
  setPatternGrid(grid: GridPattern): void;
  createPatternInstance(type: PatternInstanceType, name?: string, config?: Partial<PatternInstance>): string;
  updatePatternInstance(id: string, next: Partial<PatternInstance>): void;
  renamePatternInstance(id: string, name: string): void;
  duplicatePatternInstance(id: string): string;
  deletePatternInstance(id: string): void;
  setPatternInstanceSelected(id: string | null): void;
  setPolyrhythm(enabled: boolean): void;
  setPatternCycleSteps(steps: number): void;
  setTheoryKeyRootPc(pc: number): void;
  setTheoryScaleMode(mode: ScaleMode): void;
  setTheoryKeyEnabled(enabled: boolean): void;
  setQuantize(enabled: boolean): void;
  setQuantizeMode(mode: QuantizeMode): void;
  panic(): void;
  nudgeTransportClock(steps: number): void;
}

export function rateToStepTicks(rate: ArpRate, ppq: 96): number {
  // quarter note = 96 ticks
  switch (rate) {
    case "1/8":
      return ppq / 2; // 48
    case "1/8T":
      return ppq / 3; // 32
    case "1/32":
      return ppq / 8; // 12
    case "1/16":
    default:
      return ppq / 4; // 24
  }
}

const defaultTransport: TransportState = {
  running: false,
  tick: 0,
  bpm: 120,
  clockMode: "internal",
  ppq: 96,
};

export type HexHoldMode = "off" | "toggle" | "chord";

export type ChordSourceId = "liveChord" | "progressionChord";
export type PatternSourceId =
  | "arp"
  | "sequence"
  | "grid"
  | "random"
  | "euclid"
  | "markov"
  | "patternTimeline";
export type NoteMapperId = "chordDegreesWrap";
export type PostFxId = "quantize";

export interface ChordProgressionItem {
  id: string;
  chord: DetectedChord;
  lengthSteps: number;
}

export interface ChordProgressionState {
  enabled: boolean;
  items: ChordProgressionItem[];
  loop: { enabled: boolean; startIndex: number; endIndex: number };
  playhead: { chordIndex: number };
  voiceLeading: VoiceLeadingSettings;
}

export interface VoiceLeadingSettings {
  enabled: boolean;
  /** Target register center (MIDI) used as a soft reference. */
  centerNote: number;
}

export interface ArpPatternStep {
  degree: number;
  octave: number;
  gateMul?: number;
  rest?: boolean;
  tie?: boolean;
}

export type PatternMode = "sequence" | "grid" | "random" | "euclid";

export interface GridPattern {
  rows: number;
  cols: number;
  /** row-major, length rows*cols */
  cells: boolean[];
}

export interface RandomPatternSettings {
  /** Probability 0..1 that a step produces any notes. */
  density: number;
  /** Max simultaneous notes when a step triggers. */
  maxNotes: number;
}

export interface EuclidPatternSettings {
  /** Total steps in pattern. */
  steps: number;
  /** Number of hits distributed across steps. */
  pulses: number;
  /** Rotation (shifts pattern). */
  rotate: number;
  /** Degree for each hit (base). */
  degree: number;
  /** Octave for each hit (base). */
  octave: number;
  /** If >1, play multiple chord degrees per hit (0..n-1). */
  stabNotes: number;
}

export interface MarkovPatternSettings {
  /** Number of steps in the Markov cycle (independent from chord progression). */
  steps: number;
  /** Start degree (0..). Will wrap modulo chord length. */
  startDegree: number;
  /** Per-step octave (base). */
  octave: number;
  /** How many chord degrees to trigger per step (stack). */
  stabNotes: number;
  /** Transition matrix (rows sum ~1). If empty, defaults to stay-in-place. */
  matrix: number[][];
  /** Optional seed for deterministic evolution. */
  seed: number;
}

export interface ArpPatternState {
  mode: PatternMode;
  steps: ArpPatternStep[];
  grid: GridPattern;
  random: RandomPatternSettings;
  euclid: EuclidPatternSettings;
}

export interface PipelineConfig {
  chordSourceId: ChordSourceId;
  patternSourceId: PatternSourceId;
  noteMapperId: NoteMapperId;
  postFxIds: PostFxId[];
  markov: MarkovPatternSettings;
}

export type PatternInstanceType = Exclude<PatternSourceId, "patternTimeline">;

export interface PatternInstance {
  id: string;
  type: PatternInstanceType;
  name: string;
  pattern?: ArpPatternState;
  markov?: MarkovPatternSettings;
  arpMode?: ArpSettings["mode"];
}

export interface PatternTimelineBlock {
  id: string;
  type: PatternSourceId;
  lengthSteps: number;
  /** Used for type=arp/sequence/grid/random/euclid. */
  pattern?: ArpPatternState;
  /** Used for type=markov. */
  markov?: MarkovPatternSettings;
  /** Optional instance reference (overrides inline config). */
  instanceId?: string;
  /** Used for type=arp (defaults to global arp.mode). */
  arpMode?: ArpSettings["mode"];
}

export interface PatternInstanceEditorState {
  selectedId: string | null;
}

export interface PatternTimelineEditorState {
  selectedBlockId: string | null;
}

export interface PatternTimelineState {
  enabled: boolean;
  items: PatternTimelineBlock[];
  loop: { enabled: boolean; startIndex: number; endIndex: number };
  playhead: { blockIndex: number };
}

export interface PolyrhythmSettings {
  enabled: boolean;
  /** Pattern step index is modded by this value when enabled. */
  patternCycleSteps: number;
}

export type ScaleMode = "major" | "minor";

export type QuantizeMode = "nearest" | "down" | "up";

export interface QuantizeSettings {
  enabled: boolean;
  mode: QuantizeMode;
}

export interface TheorySettings {
  /** 0..11 pitch class of tonic. */
  keyRootPc: number;
  scaleMode: ScaleMode;
  keyEnabled: boolean;
  quantize: QuantizeSettings;
}

export interface HexKeyboardSettings {
  enabled: boolean;
  /** Semitones per NW-up step (row-to-row). */
  rowStep: number;
  /** MIDI note number for bottom-left key 'z'. */
  rootNote: number;
  velocity: number; // 0-127
  /** Hex radius in pixels (center to vertex). */
  size: number;
  /** Visual gap between hexes in pixels. */
  gap: number;
  /** Extra columns to render on each side (visual tiling beyond physical keys). */
  tileX: number;
  /** Extra rows to render above/below (visual tiling beyond physical keys). */
  tileY: number;
  /** If true, keep `notePool` synced to the current active notes (best with CHORD mode). */
  syncToArp: boolean;
}

export interface InputSettings {
  holdMode: HexHoldMode;
  /** Global computer-keyboard routing destination. */
  keyboardDestination: "off" | "hex" | "piano";
  /** If true, emit live noteOn/noteOff directly to the selected MIDI output. */
  playThrough: boolean;
  /** If true, suppress play-through while the arp transport is running (avoids retrigger conflicts). */
  suppressPlayThroughWhenRunning: boolean;
}

export interface NoteDisplaySettings {
  pianoEnabled: boolean;
  guitarEnabled: boolean;
  chordGridEnabled: boolean;
  /** Lowest MIDI note to display (piano/guitar). */
  lowestNote: number;
  /** Highest MIDI note to display (piano/guitar). */
  highestNote: number;
}

export interface ChordGridSettings {
  /** Base octave for generated chords (MIDI octave numbering where C4=60). */
  baseOctave: number;
  /** Inversion applied to generated chords: 0=root position, 1=first inversion, ... */
  inversion: number;
  /** Openness amount: raises inner voices by octaves to spread the voicing. */
  openness: number;
  /** If true, shift generated chords by octaves to fit within the display range. */
  fitToRange: boolean;
  /** Which chord stack sizes to show as rows. */
  enabledSizes: {
    triad: boolean;
    seventh: boolean;
    ninth: boolean;
    eleventh: boolean;
  };
}

export type ChordGridSettingsUpdate = Partial<Omit<ChordGridSettings, "enabledSizes">> & {
  enabledSizes?: Partial<ChordGridSettings["enabledSizes"]>;
};

const defaultInput: InputSettings = {
  holdMode: "off",
  keyboardDestination: "off",
  playThrough: true,
  suppressPlayThroughWhenRunning: true,
};

const defaultHexKeyboard: HexKeyboardSettings = {
  enabled: true,
  rowStep: 3,
  rootNote: 72, // C5
  velocity: 100,
  size: 30,
  gap: 2,
  tileX: 0,
  tileY: 0,
  syncToArp: true,
};

const defaultDetectedChord: DetectedChord = {
  notes: [],
  pitchClasses: [],
  rootPc: null,
  quality: "unknown",
  inversion: 0,
  name: "(no chord)",
  confidence: 0,
  intervalsFromRoot: [],
};

const defaultProgression: ChordProgressionState = {
  enabled: false,
  items: [],
  loop: { enabled: true, startIndex: 0, endIndex: 0 },
  playhead: { chordIndex: 0 },
  voiceLeading: { enabled: false, centerNote: 60 },
};

const defaultPattern: ArpPatternState = {
  mode: "sequence",
  steps: [
    { degree: 0, octave: 0 },
    { degree: 1, octave: 0 },
    { degree: 2, octave: 0 },
    { degree: 1, octave: 0 },
  ],
  grid: { rows: 12, cols: 16, cells: Array.from({ length: 12 * 16 }, () => false) },
  random: { density: 0.5, maxNotes: 1 },
  euclid: { steps: 16, pulses: 5, rotate: 0, degree: 0, octave: 0, stabNotes: 1 },
};

const defaultPipeline: PipelineConfig = {
  chordSourceId: "progressionChord",
  // Default to something audible out of the box (sequence uses defaultPattern.steps).
  patternSourceId: "sequence",
  noteMapperId: "chordDegreesWrap",
  postFxIds: ["quantize"],
  markov: {
    steps: 16,
    startDegree: 0,
    octave: 0,
    stabNotes: 1,
    matrix: [],
    seed: 1,
  },
};

const defaultPatternTimeline: PatternTimelineState = {
  enabled: false,
  items: [],
  loop: { enabled: true, startIndex: 0, endIndex: 0 },
  playhead: { blockIndex: 0 },
};

const defaultPatternInstanceEditor: PatternInstanceEditorState = {
  selectedId: null,
};

const defaultPatternTimelineEditor: PatternTimelineEditorState = {
  selectedBlockId: null,
};

const defaultPolyrhythm: PolyrhythmSettings = {
  enabled: false,
  patternCycleSteps: 16,
};

const defaultTheory: TheorySettings = {
  keyRootPc: 0, // C
  scaleMode: "major",
  keyEnabled: true,
  quantize: { enabled: false, mode: "nearest" },
};

const defaultNoteDisplay: NoteDisplaySettings = {
  pianoEnabled: true,
  guitarEnabled: true,
  chordGridEnabled: false,
  lowestNote: 36, // C2
  highestNote: 96, // C7
};

const defaultChordGrid: ChordGridSettings = {
  baseOctave: 4,
  inversion: 0,
  openness: 0,
  fitToRange: true,
  enabledSizes: { triad: true, seventh: true, ninth: false, eleventh: false },
};

export const useStore = create<AppState>((set) => ({
  midi: { outputId: null, inputClockId: null, inputNoteId: null },
  output: {
    mode: "midi",
    audio: { enabled: false, masterGain: 0.2, waveform: "sawtooth", attack: 0.005, release: 0.12 },
  },
  transport: defaultTransport,
  musical: { channel: 1 },
  arp: { mode: "up", rate: "1/16", gate: 0.7, swing: 0 },
  notePool: [60, 64, 67], // C major triad
  input: defaultInput,
  hexKeyboard: defaultHexKeyboard,
  noteDisplay: defaultNoteDisplay,
  chordGrid: defaultChordGrid,
  detectedChord: defaultDetectedChord,
  progression: defaultProgression,
  pattern: defaultPattern,
  pipeline: defaultPipeline,
  patternTimeline: defaultPatternTimeline,
  patternInstances: {},
  patternInstanceEditor: defaultPatternInstanceEditor,
  patternTimelineEditor: defaultPatternTimelineEditor,
  polyrhythm: defaultPolyrhythm,
  theory: defaultTheory,

  stepTicks: rateToStepTicks("1/16", 96),

  requestMidiAccess: async () => effects.requestMidiAccess(),
  setOutputId: (id) => set((s) => ({ midi: { ...s.midi, outputId: id } })),
  setInputClockId: (id) => set((s) => ({ midi: { ...s.midi, inputClockId: id } })),
  setInputNoteId: (id) => set((s) => ({ midi: { ...s.midi, inputNoteId: id } })),
  setOutputMode: (mode) => set((s) => ({ output: { ...s.output, mode } })),
  setAudioEnabled: (enabled) =>
    set((s) => ({ output: { ...s.output, audio: { ...s.output.audio, enabled } } })),
  setAudioMasterGain: (masterGain) =>
    set((s) => ({
      output: { ...s.output, audio: { ...s.output.audio, masterGain: clampRange(masterGain, 0, 1) } },
    })),
  setAudioWaveform: (waveform) =>
    set((s) => ({ output: { ...s.output, audio: { ...s.output.audio, waveform } } })),
  setAudioEnvelope: (attack, release) =>
    set((s) => ({
      output: {
        ...s.output,
        audio: {
          ...s.output.audio,
          attack: clampRange(attack, 0.001, 2),
          release: clampRange(release, 0.01, 5),
        },
      },
    })),
  setRunning: (running) =>
    set((s) => ({ transport: { ...s.transport, running } })),
  setBpm: (bpm) =>
    set((s) => {
      if (s.transport.clockMode !== "internal") return s;
      return { transport: { ...s.transport, bpm: Math.max(10, bpm) } };
    }),
  setEstimatedBpm: (bpm) =>
    set((s) => ({ transport: { ...s.transport, bpm: Math.max(10, bpm) } })),
  setClockMode: (mode) =>
    set((s) => ({
      transport: { ...s.transport, clockMode: mode, running: false },
    })),
  setChannel: (channel) =>
    set((s) => ({ musical: { ...s.musical, channel } })),
  setArpMode: (mode) => set((s) => ({ arp: { ...s.arp, mode } })),
  setArpRate: (rate) =>
    set((s) => ({
      arp: { ...s.arp, rate },
      stepTicks: rateToStepTicks(rate, s.transport.ppq),
    })),
  setGate: (gate) =>
    set((s) => ({ arp: { ...s.arp, gate: clamp01(gate) } })),
  setSwing: (swing) =>
    set((s) => ({ arp: { ...s.arp, swing: clampRange(swing, 0, 0.5) } })),
  setNotePool: (notes) =>
    set(() => ({
      notePool: notes
        .map((n) => Math.max(0, Math.min(127, Math.floor(n))))
        .filter((n, i, arr) => arr.indexOf(n) === i),
    })),
  setInputHoldMode: (holdMode) =>
    set((s) => ({ input: { ...s.input, holdMode } })),
  setInputKeyboardDestination: (keyboardDestination) =>
    set((s) => ({ input: { ...s.input, keyboardDestination } })),
  setInputPlayThrough: (playThrough) =>
    set((s) => ({ input: { ...s.input, playThrough } })),
  setInputSuppressPlayThroughWhenRunning: (suppressPlayThroughWhenRunning) =>
    set((s) => ({ input: { ...s.input, suppressPlayThroughWhenRunning } })),
  setHexEnabled: (enabled) =>
    set((s) => ({ hexKeyboard: { ...s.hexKeyboard, enabled } })),
  setHexRowStep: (rowStep) =>
    set((s) => ({
      hexKeyboard: {
        ...s.hexKeyboard,
        rowStep: Math.max(-24, Math.min(24, Math.floor(rowStep))),
      },
    })),
  setHexRootNote: (rootNote) =>
    set((s) => ({
      hexKeyboard: { ...s.hexKeyboard, rootNote: Math.max(0, Math.min(127, Math.floor(rootNote))) },
    })),
  setHexVelocity: (velocity) =>
    set((s) => ({
      hexKeyboard: {
        ...s.hexKeyboard,
        velocity: Math.max(0, Math.min(127, Math.floor(velocity))),
      },
    })),
  setHexGap: (gap) =>
    set((s) => ({
      hexKeyboard: {
        ...s.hexKeyboard,
        gap: Math.max(0, Math.min(24, Math.floor(gap))),
      },
    })),
  setHexSize: (size) =>
    set((s) => ({
      hexKeyboard: {
        ...s.hexKeyboard,
        size: Math.max(12, Math.min(90, Math.floor(size))),
      },
    })),
  setHexTileX: (tileX) =>
    set((s) => ({
      hexKeyboard: {
        ...s.hexKeyboard,
        tileX: Math.max(0, Math.min(24, Math.floor(tileX))),
      },
    })),
  setHexTileY: (tileY) =>
    set((s) => ({
      hexKeyboard: {
        ...s.hexKeyboard,
        tileY: Math.max(0, Math.min(24, Math.floor(tileY))),
      },
    })),
  setHexSyncToArp: (syncToArp) =>
    set((s) => ({ hexKeyboard: { ...s.hexKeyboard, syncToArp } })),
  setPianoEnabled: (enabled) =>
    set((s) => ({ noteDisplay: { ...s.noteDisplay, pianoEnabled: enabled } })),
  setGuitarEnabled: (enabled) =>
    set((s) => ({ noteDisplay: { ...s.noteDisplay, guitarEnabled: enabled } })),
  setChordGridEnabled: (enabled) =>
    set((s) => ({ noteDisplay: { ...s.noteDisplay, chordGridEnabled: enabled } })),
  setChordGrid: (next) =>
    set((s) => ({
      chordGrid: {
        ...s.chordGrid,
        ...next,
        enabledSizes: next.enabledSizes ? { ...s.chordGrid.enabledSizes, ...next.enabledSizes } : s.chordGrid.enabledSizes,
      },
    })),
  setNoteDisplayRange: (lowestNote, highestNote) =>
    set((s) => ({
      noteDisplay: {
        ...s.noteDisplay,
        lowestNote: Math.max(0, Math.min(127, Math.floor(lowestNote))),
        highestNote: Math.max(0, Math.min(127, Math.floor(highestNote))),
      },
    })),
  setDetectedChord: (detectedChord) => set(() => ({ detectedChord })),
  addChordToProgression: (chord) =>
    set((s) => {
      const id = `ch_${Date.now().toString(36)}_${Math.random().toString(16).slice(2)}`;
      const nextItems = [...s.progression.items, { id, chord, lengthSteps: 16 }];
      return {
        progression: {
          ...s.progression,
          enabled: true,
          items: nextItems,
          loop: { ...s.progression.loop, enabled: true, startIndex: 0, endIndex: Math.max(0, nextItems.length - 1) },
        },
      };
    }),
  moveProgressionItem: (fromIdx, toIdx) =>
    set((s) => {
      const items = [...s.progression.items];
      if (fromIdx < 0 || fromIdx >= items.length) return s;
      const clampedTo = Math.max(0, Math.min(items.length - 1, Math.floor(toIdx)));
      const [moved] = items.splice(fromIdx, 1);
      items.splice(clampedTo, 0, moved);
      return { progression: { ...s.progression, items } };
    }),
  removeProgressionItem: (id) =>
    set((s) => {
      const items = s.progression.items.filter((x) => x.id !== id);
      const endIndex = Math.max(0, items.length - 1);
      return {
        progression: {
          ...s.progression,
          items,
          loop: { ...s.progression.loop, startIndex: 0, endIndex },
          enabled: items.length > 0 ? s.progression.enabled : false,
        },
      };
    }),
  setProgressionLoop: (enabled, startIndex, endIndex) =>
    set((s) => ({
      progression: {
        ...s.progression,
        loop: {
          enabled,
          startIndex: Math.max(0, Math.floor(startIndex)),
          endIndex: Math.max(0, Math.floor(endIndex)),
        },
      },
    })),
  setProgressionItemLengthSteps: (id, lengthSteps) =>
    set((s) => ({
      progression: {
        ...s.progression,
        items: s.progression.items.map((it) =>
          it.id === id ? { ...it, lengthSteps: Math.max(1, Math.floor(lengthSteps)) } : it,
        ),
      },
    })),
  setProgressionEnabled: (enabled) =>
    set((s) => ({ progression: { ...s.progression, enabled } })),
  setVoiceLeading: (enabled) =>
    set((s) => ({
      progression: { ...s.progression, voiceLeading: { ...s.progression.voiceLeading, enabled } },
    })),
  setVoiceLeadingCenterNote: (centerNote) =>
    set((s) => ({
      progression: {
        ...s.progression,
        voiceLeading: {
          ...s.progression.voiceLeading,
          centerNote: Math.max(0, Math.min(127, Math.floor(centerNote))),
        },
      },
    })),
  setPatternSteps: (steps) =>
    set(() => ({
      pattern: {
        ...useStore.getState().pattern,
        steps: steps.map((st) => ({
          degree: Math.floor(st.degree),
          octave: Math.floor(st.octave),
          gateMul: typeof st.gateMul === "number" ? st.gateMul : undefined,
          rest: st.rest ? true : undefined,
          tie: st.tie ? true : undefined,
        })),
      },
    })),
  setPattern: (steps) => useStore.getState().setPatternSteps(steps),
  setPatternMode: (mode) =>
    set((s) => ({ pattern: { ...s.pattern, mode } })),
  setPatternGridSize: (rows, cols) =>
    set((s) => {
      const r = Math.max(1, Math.min(48, Math.floor(rows)));
      const c = Math.max(1, Math.min(64, Math.floor(cols)));
      const nextCells = Array.from({ length: r * c }, () => false);
      const prev = s.pattern.grid;
      const minR = Math.min(prev.rows, r);
      const minC = Math.min(prev.cols, c);
      for (let y = 0; y < minR; y++) {
        for (let x = 0; x < minC; x++) {
          nextCells[y * c + x] = prev.cells[y * prev.cols + x] ?? false;
        }
      }
      return { pattern: { ...s.pattern, grid: { rows: r, cols: c, cells: nextCells } } };
    }),
  setPatternGridCell: (row, col, value) =>
    set((s) => {
      const g = s.pattern.grid;
      const r = Math.floor(row);
      const c = Math.floor(col);
      if (r < 0 || r >= g.rows || c < 0 || c >= g.cols) return s;
      const idx = r * g.cols + c;
      const cells = g.cells.slice();
      cells[idx] = !!value;
      return { pattern: { ...s.pattern, grid: { ...g, cells } } };
    }),
  setPatternGrid: (grid) =>
    set((s) => ({
      pattern: { ...s.pattern, grid: normalizeGrid(grid, s.pattern.grid) },
    })),
  setPatternRandom: (next) =>
    set((s) => ({
      pattern: {
        ...s.pattern,
        random: {
          density:
            typeof next.density === "number"
              ? Math.max(0, Math.min(1, next.density))
              : s.pattern.random.density,
          maxNotes:
            typeof next.maxNotes === "number"
              ? Math.max(1, Math.min(16, Math.floor(next.maxNotes)))
              : s.pattern.random.maxNotes,
        },
      },
    })),
  setPatternEuclid: (next) =>
    set((s) => ({
      pattern: {
        ...s.pattern,
        euclid: {
          steps:
            typeof next.steps === "number"
              ? Math.max(1, Math.min(128, Math.floor(next.steps)))
              : s.pattern.euclid.steps,
          pulses:
            typeof next.pulses === "number"
              ? Math.max(0, Math.min(128, Math.floor(next.pulses)))
              : s.pattern.euclid.pulses,
          rotate:
            typeof next.rotate === "number"
              ? Math.max(-256, Math.min(256, Math.floor(next.rotate)))
              : s.pattern.euclid.rotate,
          degree:
            typeof next.degree === "number" ? Math.floor(next.degree) : s.pattern.euclid.degree,
          octave:
            typeof next.octave === "number" ? Math.floor(next.octave) : s.pattern.euclid.octave,
          stabNotes:
            typeof next.stabNotes === "number"
              ? Math.max(1, Math.min(16, Math.floor(next.stabNotes)))
              : s.pattern.euclid.stabNotes,
        },
      },
    })),
  setPipeline: (next) =>
    set((s) => ({ pipeline: { ...s.pipeline, ...next } })),
  setPipelineChordSource: (chordSourceId) =>
    set((s) => ({ pipeline: { ...s.pipeline, chordSourceId } })),
  setPipelinePatternSource: (patternSourceId) =>
    set((s) => ({ pipeline: { ...s.pipeline, patternSourceId } })),
  setPipelineNoteMapper: (noteMapperId) =>
    set((s) => ({ pipeline: { ...s.pipeline, noteMapperId } })),
  setPipelinePostFx: (postFxIds) =>
    set((s) => ({ pipeline: { ...s.pipeline, postFxIds } })),
  setMarkovConfig: (next) =>
    set((s) => ({ pipeline: { ...s.pipeline, markov: { ...s.pipeline.markov, ...next } } })),
  setPatternTimeline: (next) =>
    set((s) => ({ patternTimeline: { ...s.patternTimeline, ...next } })),
  addPatternTimelineBlock: (block) =>
    set((s) => {
      const items = [...s.patternTimeline.items, block];
      return {
        patternTimeline: {
          ...s.patternTimeline,
          enabled: true,
          items,
          loop: { ...s.patternTimeline.loop, enabled: true, startIndex: 0, endIndex: Math.max(0, items.length - 1) },
        },
      };
    }),
  movePatternTimelineBlock: (fromIdx, toIdx) =>
    set((s) => {
      const items = [...s.patternTimeline.items];
      if (fromIdx < 0 || fromIdx >= items.length) return s;
      const clampedTo = Math.max(0, Math.min(items.length - 1, Math.floor(toIdx)));
      const [moved] = items.splice(fromIdx, 1);
      items.splice(clampedTo, 0, moved);
      return { patternTimeline: { ...s.patternTimeline, items } };
    }),
  removePatternTimelineBlock: (id) =>
    set((s) => {
      const items = s.patternTimeline.items.filter((x) => x.id !== id);
      const endIndex = Math.max(0, items.length - 1);
      return {
        patternTimeline: {
          ...s.patternTimeline,
          items,
          loop: { ...s.patternTimeline.loop, startIndex: 0, endIndex },
          enabled: items.length > 0 ? s.patternTimeline.enabled : false,
        },
        patternTimelineEditor: {
          selectedBlockId: s.patternTimelineEditor.selectedBlockId === id ? null : s.patternTimelineEditor.selectedBlockId,
        },
      };
    }),
  setPatternTimelineEnabled: (enabled) =>
    set((s) => ({ patternTimeline: { ...s.patternTimeline, enabled } })),
  setPatternTimelineLoop: (enabled, startIndex, endIndex) =>
    set((s) => ({
      patternTimeline: {
        ...s.patternTimeline,
        loop: {
          enabled,
          startIndex: Math.max(0, Math.floor(startIndex)),
          endIndex: Math.max(0, Math.floor(endIndex)),
        },
      },
    })),
  setPatternTimelineBlockLengthSteps: (id, lengthSteps) =>
    set((s) => ({
      patternTimeline: {
        ...s.patternTimeline,
        items: s.patternTimeline.items.map((item) =>
          item.id === id ? { ...item, lengthSteps: Math.max(1, Math.floor(lengthSteps)) } : item,
        ),
      },
    })),
  setPatternTimelineSelectedBlock: (id) =>
    set((s) => ({ patternTimelineEditor: { ...s.patternTimelineEditor, selectedBlockId: id } })),
  createPatternInstance: (type, name, config) => {
    const id = `pi_${Date.now().toString(36)}_${Math.random().toString(16).slice(2)}`;
    set((s) => {
      const resolvedName = resolvePatternInstanceName(
        type,
        name,
        Object.values(s.patternInstances).map((inst) => inst.name),
      );
      const pattern = typeUsesPattern(type) ? clonePatternState(config?.pattern ?? s.pattern) : undefined;
      const markov = type === "markov" ? cloneMarkovSettings(config?.markov ?? s.pipeline.markov) : undefined;
      const arpMode = type === "arp" ? (config?.arpMode ?? s.arp.mode) : undefined;
      const nextInstance: PatternInstance = {
        id,
        type,
        name: resolvedName,
        pattern,
        markov,
        arpMode,
      };
      return {
        patternInstances: { ...s.patternInstances, [id]: nextInstance },
        patternInstanceEditor: { selectedId: id },
      };
    });
    return id;
  },
  updatePatternInstance: (id, next) =>
    set((s) => {
      const inst = s.patternInstances[id];
      if (!inst) return s;
      const name = typeof next.name === "string" ? next.name.trim() : inst.name;
      const updated: PatternInstance = {
        ...inst,
        ...next,
        name: name.length ? name : inst.name,
        pattern: next.pattern ? clonePatternState(next.pattern) : inst.pattern,
        markov: next.markov ? cloneMarkovSettings(next.markov) : inst.markov,
      };
      return { patternInstances: { ...s.patternInstances, [id]: updated } };
    }),
  renamePatternInstance: (id, name) =>
    set((s) => {
      const inst = s.patternInstances[id];
      if (!inst) return s;
      const trimmed = name.trim();
      return {
        patternInstances: {
          ...s.patternInstances,
          [id]: { ...inst, name: trimmed.length ? trimmed : inst.name },
        },
      };
    }),
  duplicatePatternInstance: (id) => {
    const nextId = `pi_${Date.now().toString(36)}_${Math.random().toString(16).slice(2)}`;
    set((s) => {
      const inst = s.patternInstances[id];
      if (!inst) return s;
      const resolvedName = resolvePatternInstanceName(
        inst.type,
        `${inst.name} copy`,
        Object.values(s.patternInstances).map((p) => p.name),
      );
      const copy: PatternInstance = {
        ...inst,
        id: nextId,
        name: resolvedName,
        pattern: inst.pattern ? clonePatternState(inst.pattern) : inst.pattern,
        markov: inst.markov ? cloneMarkovSettings(inst.markov) : inst.markov,
      };
      return {
        patternInstances: { ...s.patternInstances, [nextId]: copy },
        patternInstanceEditor: { selectedId: nextId },
      };
    });
    return nextId;
  },
  deletePatternInstance: (id) =>
    set((s) => {
      if (!s.patternInstances[id]) return s;
      const { [id]: removed, ...rest } = s.patternInstances;
      const items = s.patternTimeline.items.map((item) => {
        if (item.instanceId !== id) return item;
        return {
          ...item,
          instanceId: undefined,
          pattern: removed.pattern ? clonePatternState(removed.pattern) : item.pattern,
          markov: removed.markov ? cloneMarkovSettings(removed.markov) : item.markov,
          arpMode: removed.arpMode ?? item.arpMode,
        };
      });
      return {
        patternInstances: rest,
        patternTimeline: { ...s.patternTimeline, items },
        patternInstanceEditor: {
          selectedId: s.patternInstanceEditor.selectedId === id ? null : s.patternInstanceEditor.selectedId,
        },
      };
    }),
  setPatternInstanceSelected: (id) =>
    set((s) => ({ patternInstanceEditor: { ...s.patternInstanceEditor, selectedId: id } })),
  setPolyrhythm: (enabled) =>
    set((s) => ({ polyrhythm: { ...s.polyrhythm, enabled } })),
  setPatternCycleSteps: (patternCycleSteps) =>
    set((s) => ({ polyrhythm: { ...s.polyrhythm, patternCycleSteps: Math.max(1, Math.min(1024, Math.floor(patternCycleSteps))) } })),
  setTheoryKeyRootPc: (pc) =>
    set((s) => ({
      theory: {
        ...s.theory,
        keyRootPc: Math.max(0, Math.min(11, Math.floor(pc))),
      },
    })),
  setTheoryScaleMode: (scaleMode) =>
    set((s) => ({
      theory: { ...s.theory, scaleMode },
    })),
  setTheoryKeyEnabled: (keyEnabled) =>
    set((s) => ({ theory: { ...s.theory, keyEnabled } })),
  setQuantize: (enabled) =>
    set((s) => ({
      theory: { ...s.theory, quantize: { ...s.theory.quantize, enabled } },
    })),
  setQuantizeMode: (mode) =>
    set((s) => ({
      theory: { ...s.theory, quantize: { ...s.theory.quantize, mode } },
    })),
  nudgeTransportClock: (steps) => effects.nudgeTransportClock(steps),
  panic: () => effects.panic(),
}));

function clamp01(n: number): number {
  return clampRange(n, 0, 1);
}

function clampRange(n: number, min: number, max: number): number {
  if (Number.isNaN(n)) return min;
  return Math.max(min, Math.min(max, n));
}

function normalizeGrid(next: GridPattern, fallback: GridPattern): GridPattern {
  const rows = Math.max(1, Math.min(48, Math.floor(next.rows)));
  const cols = Math.max(1, Math.min(64, Math.floor(next.cols)));
  const total = rows * cols;
  const cells = Array.from({ length: total }, (_, i) => next.cells[i] ?? false);
  if (cells.length !== total) cells.length = total;
  const prev = fallback;
  if (prev.rows > 0 && prev.cols > 0) {
    const minR = Math.min(prev.rows, rows);
    const minC = Math.min(prev.cols, cols);
    for (let r = 0; r < minR; r++) {
      for (let c = 0; c < minC; c++) {
        const idx = r * cols + c;
        const prevIdx = r * prev.cols + c;
        if (typeof cells[idx] === "undefined") cells[idx] = prev.cells[prevIdx] ?? false;
      }
    }
  }
  return { rows, cols, cells };
}

function clonePatternState(pattern: ArpPatternState): ArpPatternState {
  return {
    ...pattern,
    steps: pattern.steps.map((st) => ({ ...st })),
    grid: { ...pattern.grid, cells: pattern.grid.cells.slice() },
    random: { ...pattern.random },
    euclid: { ...pattern.euclid },
  };
}

function cloneMarkovSettings(markov: MarkovPatternSettings): MarkovPatternSettings {
  return {
    ...markov,
    matrix: markov.matrix.map((row) => row.slice()),
  };
}

function resolvePatternInstanceName(type: PatternInstanceType, name: string | undefined, usedNames: string[]): string {
  const trimmed = (name ?? "").trim();
  if (trimmed.length) return trimmed;
  const base = type;
  let n = 1;
  let next = `${base} ${n}`;
  const used = new Set(usedNames.map((n) => n.toLowerCase()));
  while (used.has(next.toLowerCase())) {
    n += 1;
    next = `${base} ${n}`;
  }
  return next;
}

function typeUsesPattern(type: PatternInstanceType): boolean {
  return type === "sequence" || type === "grid" || type === "random" || type === "euclid";
}
