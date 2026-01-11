import type { DetectedChord, PitchClass, ChordQuality } from "./chords";
import type { ScaleMode } from "../store/useStore";

export type AccidentalMode = "sharps"; // keep simple for now; can add flats later.

const PC_NAMES_SHARPS: Record<PitchClass, string> = {
  0: "C",
  1: "C#",
  2: "D",
  3: "D#",
  4: "E",
  5: "F",
  6: "F#",
  7: "G",
  8: "G#",
  9: "A",
  10: "A#",
  11: "B",
};

const MAJOR_SCALE = [0, 2, 4, 5, 7, 9, 11];
const MINOR_SCALE = [0, 2, 3, 5, 7, 8, 10]; // natural minor

export function pitchClassName(pc: number, mode: AccidentalMode = "sharps"): string {
  const v = ((pc % 12) + 12) % 12;
  if (mode === "sharps") return PC_NAMES_SHARPS[v as PitchClass];
  return PC_NAMES_SHARPS[v as PitchClass];
}

export function scalePcs(keyRootPc: number, scaleMode: ScaleMode): number[] {
  const base = scaleMode === "minor" ? MINOR_SCALE : MAJOR_SCALE;
  const root = ((keyRootPc % 12) + 12) % 12;
  return base.map((i) => (root + i) % 12);
}

export function degreeInScale(keyRootPc: number, scaleMode: ScaleMode, pc: number): number | null {
  const pcs = scalePcs(keyRootPc, scaleMode);
  const v = ((pc % 12) + 12) % 12;
  const idx = pcs.indexOf(v);
  return idx >= 0 ? idx : null; // 0..6
}

function romanForDegree(deg0: number): string {
  // 0..6 -> I..VII
  return ["I", "II", "III", "IV", "V", "VI", "VII"][deg0] ?? "?";
}

function caseForQuality(q: ChordQuality): "upper" | "lower" {
  // Treat dom/maj/aug/sus as uppercase; minor as lowercase; dim as lowercase with °.
  if (q === "min" || q === "min7" || q === "m7b5" || q === "dim" || q === "dim7") return "lower";
  return "upper";
}

function suffixForQuality(q: ChordQuality): string {
  switch (q) {
    case "maj7":
      return "maj7";
    case "min7":
      return "7";
    case "7":
      return "7";
    case "dim":
      return "°";
    case "dim7":
      return "°7";
    case "m7b5":
      return "ø7";
    case "aug":
      return "+";
    case "sus2":
      return "sus2";
    case "sus4":
      return "sus4";
    case "maj":
    case "min":
    default:
      return "";
  }
}

export function romanNumeralForChord(opts: {
  chord: DetectedChord;
  keyRootPc: number;
  scaleMode: ScaleMode;
}): { numeral: string; degree: number | null; inKey: boolean } {
  const { chord, keyRootPc, scaleMode } = opts;
  if (chord.rootPc === null) return { numeral: "?", degree: null, inKey: false };
  const deg = degreeInScale(keyRootPc, scaleMode, chord.rootPc);
  if (deg === null) return { numeral: "?", degree: null, inKey: false };

  let rn = romanForDegree(deg);
  if (caseForQuality(chord.quality) === "lower") rn = rn.toLowerCase();
  const suffix = suffixForQuality(chord.quality);
  // dim marker formatting: use ° or ø7 etc.
  const numeral = suffix === "°" || suffix === "°7" || suffix === "ø7" ? `${rn}${suffix}` : `${rn}${suffix ? `(${suffix})` : ""}`;
  return { numeral, degree: deg, inKey: true };
}

