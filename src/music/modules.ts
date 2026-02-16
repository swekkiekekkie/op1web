import type { StepContext, NoteEvent } from "../types/music";
import type { ChordProgressionState, ArpPatternState } from "../store/useStore";

/** Shared context passed through modular music pipeline. */
export interface MusicContext {
  step: StepContext;
  /** Step index used for chord/progression selection. */
  chordStepIndex: number;
  /** Step index used for pattern generation (can be polyrhythmic). */
  patternStepIndex: number;
  progression: ChordProgressionState;
  pattern: ArpPatternState;
  chordFallback: number[];
}

export interface ChordSource {
  getChordNotes(ctx: MusicContext): { notes: number[]; chordIndex: number };
}

export interface PatternSource {
  /** Returns per-step pattern events as arrays of chord degrees + octave offsets. */
  getHits(
    ctx: MusicContext,
    chordNotes: number[],
  ): Array<{ degree: number; octave: number; tie?: boolean; gateMul?: number }>;
}

export interface NoteMapper {
  mapHitsToNotes(hits: Array<{ degree: number; octave: number }>, chordNotes: number[]): number[];
}

export interface StepEventPipeline {
  generate(ctx: MusicContext): { events: NoteEvent[]; chordIndex: number };
}

