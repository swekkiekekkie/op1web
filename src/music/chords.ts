export type PitchClass = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11;

export type ChordQuality =
  | "maj"
  | "min"
  | "dim"
  | "aug"
  | "sus2"
  | "sus4"
  | "7"
  | "maj7"
  | "min7"
  | "m7b5"
  | "dim7"
  | "unknown";

export interface DetectedChord {
  notes: number[]; // sorted unique MIDI notes
  pitchClasses: PitchClass[]; // sorted unique
  rootPc: PitchClass | null;
  quality: ChordQuality;
  inversion: number; // 0=root position (best-effort)
  name: string; // e.g. Cmaj7
  confidence: number; // 0..1
  intervalsFromRoot: number[]; // 0..11
}

const PC_NAMES: Record<PitchClass, string> = {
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

type Template = { quality: ChordQuality; intervals: number[]; label: string };

// v1 templates: common triads + 7ths. Extend later.
const TEMPLATES: Template[] = [
  { quality: "maj", intervals: [0, 4, 7], label: "" },
  { quality: "min", intervals: [0, 3, 7], label: "m" },
  { quality: "dim", intervals: [0, 3, 6], label: "dim" },
  { quality: "aug", intervals: [0, 4, 8], label: "aug" },
  { quality: "sus2", intervals: [0, 2, 7], label: "sus2" },
  { quality: "sus4", intervals: [0, 5, 7], label: "sus4" },
  { quality: "7", intervals: [0, 4, 7, 10], label: "7" },
  { quality: "maj7", intervals: [0, 4, 7, 11], label: "maj7" },
  { quality: "min7", intervals: [0, 3, 7, 10], label: "m7" },
  { quality: "m7b5", intervals: [0, 3, 6, 10], label: "m7b5" },
  { quality: "dim7", intervals: [0, 3, 6, 9], label: "dim7" },
];

function clampMidi(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(127, Math.floor(n)));
}

function pcOf(note: number): PitchClass {
  const v = ((note % 12) + 12) % 12;
  return v as PitchClass;
}

function uniqSorted(nums: number[]): number[] {
  const s = new Set(nums);
  return [...s].sort((a, b) => a - b);
}

function uniqSortedPc(pcs: PitchClass[]): PitchClass[] {
  const s = new Set<number>(pcs);
  return [...s].sort((a, b) => a - b).map((x) => x as PitchClass);
}

function scoreTemplate(opts: {
  pcs: PitchClass[];
  root: PitchClass;
  template: Template;
}): { score: number; missing: number; extra: number; intervals: number[] } {
  const { pcs, root, template } = opts;
  const wanted = new Set<number>(template.intervals.map((i) => (root + i) % 12));
  const have = new Set<number>(pcs);

  let missing = 0;
  for (const w of wanted) if (!have.has(w)) missing++;
  let extra = 0;
  for (const h of have) if (!wanted.has(h)) extra++;

  // Heuristic: prioritize full coverage, penalize extras lightly.
  // Higher score is better.
  const score = wanted.size * 10 - missing * 12 - extra * 3;
  const intervals = template.intervals.slice();
  return { score, missing, extra, intervals };
}

export function detectChord(notesIn: number[]): DetectedChord {
  const notes = uniqSorted(notesIn.map(clampMidi));
  const pcs = uniqSortedPc(notes.map(pcOf));

  if (notes.length === 0) {
    return {
      notes: [],
      pitchClasses: [],
      rootPc: null,
      quality: "unknown",
      inversion: 0,
      name: "(no chord)",
      confidence: 0,
      intervalsFromRoot: [],
    };
  }

  if (pcs.length === 1) {
    const root = pcs[0];
    return {
      notes,
      pitchClasses: pcs,
      rootPc: root,
      quality: "unknown",
      inversion: 0,
      name: `${PC_NAMES[root]}`,
      confidence: 0.3,
      intervalsFromRoot: [0],
    };
  }

  let best:
    | {
        root: PitchClass;
        template: Template;
        score: number;
        intervals: number[];
        missing: number;
        extra: number;
      }
    | null = null;

  for (const root of pcs) {
    for (const template of TEMPLATES) {
      const r = scoreTemplate({ pcs, root, template });
      if (!best || r.score > best.score) {
        best = { root, template, score: r.score, intervals: r.intervals, missing: r.missing, extra: r.extra };
      }
    }
  }

  if (!best) {
    return {
      notes,
      pitchClasses: pcs,
      rootPc: null,
      quality: "unknown",
      inversion: 0,
      name: pcs.map((p) => PC_NAMES[p]).join("-"),
      confidence: 0.1,
      intervalsFromRoot: [],
    };
  }

  // Inversion best-effort: index of root pc in ascending MIDI note order (unique PCs only).
  const orderedPcsByPitch: PitchClass[] = uniqSortedPc(notes.map(pcOf));
  const inv = Math.max(0, orderedPcsByPitch.indexOf(best.root));

  const matched = best.template.intervals.filter((i) => pcs.includes(((best.root + i) % 12) as PitchClass)).length;
  const confidence = Math.max(0, Math.min(1, matched / Math.max(1, best.template.intervals.length) - best.extra * 0.05));

  const rootName = PC_NAMES[best.root];
  const name = `${rootName}${best.template.label}`;
  const intervalsFromRoot = best.template.intervals.slice();

  return {
    notes,
    pitchClasses: pcs,
    rootPc: best.root,
    quality: best.template.quality,
    inversion: inv,
    name,
    confidence,
    intervalsFromRoot,
  };
}

