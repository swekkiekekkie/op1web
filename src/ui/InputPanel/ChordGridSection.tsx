import { useEffect, useMemo } from "react";
import { detectChord, type ChordQuality } from "../../music/chords";
import { pitchClassName, romanNumeralForChord, scalePcs } from "../../music/theory";
import { useStore } from "../../store/useStore";
import "./ChordGridSection.css";

// Scale degrees: I, ii, iii, IV, V, vi, vii
const SCALE_DEGREES = [0, 1, 2, 3, 4, 5, 6];

const ALL_CHORD_ROWS: Array<{ key: "triad" | "seventh" | "ninth" | "eleventh"; label: string; size: 3 | 4 | 5 | 6 }> =
  [
    { key: "triad", label: "Triads", size: 3 },
    { key: "seventh", label: "7ths", size: 4 },
    { key: "ninth", label: "9ths", size: 5 },
    { key: "eleventh", label: "11ths", size: 6 },
  ];

function buildDiatonicChordNotes(opts: {
  scalePcs: number[]; // length 7
  degree: number; // 0..6
  size: number; // 3, 4...
  baseOctave?: number;
}): number[] {
  const { scalePcs: scale, degree, size, baseOctave = 4 } = opts;
  if (scale.length !== 7) return [];
  if (degree < 0 || degree > 6) return [];
  if (size < 1) return [];

  // Build chord by stacking diatonic thirds: deg, deg+2, deg+4, ...
  const rootPc = ((scale[degree] ?? 0) + 12) % 12;
  const rootNote = rootPc + baseOctave * 12;

  const notes: number[] = [rootNote];
  let prev = rootNote;

  for (let i = 1; i < size; i++) {
    const nextDeg = (degree + i * 2) % 7;
    const nextPc = ((scale[nextDeg] ?? 0) + 12) % 12;

    // Start in the base octave, then raise until it is strictly above previous note.
    let n = nextPc + baseOctave * 12;
    while (n <= prev) n += 12;

    notes.push(n);
    prev = n;
  }

  return notes;
}

function getRomanNumeral(degree: number, scaleMode: "major" | "minor"): string {
  const romans = ["I", "ii", "iii", "IV", "V", "vi", "vii°"];
  if (scaleMode === "minor") {
    // In minor: i, ii°, III, iv, v, VI, VII
    const minorRomans = ["i", "ii°", "III", "iv", "v", "VI", "VII"];
    return minorRomans[degree] || "?";
  }
  return romans[degree] || "?";
}

function chordButtonLabel(q: ChordQuality, size: 3 | 4): string {
  if (size === 3) {
    switch (q) {
      case "maj":
        return "•";
      case "min":
        return "m";
      case "dim":
        return "dim";
      case "aug":
        return "aug";
      case "sus2":
        return "sus2";
      case "sus4":
        return "sus4";
      default:
        return "?";
    }
  }

  // size === 4
  switch (q) {
    case "7":
      return "7";
    case "maj7":
      return "maj7";
    case "min7":
      return "m7";
    case "m7b5":
      return "m7b5";
    case "dim7":
      return "dim7";
    default:
      return "?";
  }
}

function samePitchClasses(a: number[], b: number[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

function clampInt(n: number, min: number, max: number): number {
  const v = Math.floor(Number.isFinite(n) ? n : 0);
  return Math.max(min, Math.min(max, v));
}

function applyInversion(notesAsc: number[], inversion: number): number[] {
  if (notesAsc.length === 0) return [];
  const out = notesAsc.slice();
  const inv = ((Math.floor(inversion) % out.length) + out.length) % out.length;
  for (let i = 0; i < inv; i++) {
    const n = out.shift();
    if (typeof n === "number") out.push(n + 12);
  }
  return out.sort((a, b) => a - b);
}

function applyOpenness(notesAsc: number[], openness: number): number[] {
  const out = notesAsc.slice().sort((a, b) => a - b);
  const steps = clampInt(openness, 0, 3);
  for (let i = 0; i < steps; i++) {
    // Raise the 2nd voice (index 1) by an octave to "open" the chord.
    if (out.length >= 3) out[1] = out[1] + 12;
    out.sort((a, b) => a - b);
  }
  return out;
}

function fitNotesToRange(notesAsc: number[], lowest: number, highest: number): number[] {
  if (notesAsc.length === 0) return [];
  let out = notesAsc.slice().sort((a, b) => a - b);
  const low = clampInt(lowest, 0, 127);
  const high = clampInt(highest, 0, 127);
  if (low >= high) return out;

  // If the chord span is larger than the range, just return as-is.
  const span = out[out.length - 1] - out[0];
  if (span > high - low) return out;

  // Shift by octaves until it fits.
  for (let guard = 0; guard < 24; guard++) {
    const min = out[0];
    const max = out[out.length - 1];
    if (min < low) {
      out = out.map((n) => n + 12);
      continue;
    }
    if (max > high) {
      out = out.map((n) => n - 12);
      continue;
    }
    break;
  }
  return out.sort((a, b) => a - b);
}

function labelForStack(opts: { size: number; baseQuality: ChordQuality }): string {
  const { size, baseQuality } = opts;
  if (size === 3) return chordButtonLabel(baseQuality, 3);
  if (size === 4) return chordButtonLabel(baseQuality, 4);

  // For extensions, keep a simple readable labeling based on the underlying 7th quality.
  if (size === 5) {
    if (baseQuality === "maj7") return "maj9";
    if (baseQuality === "min7") return "m9";
    if (baseQuality === "7") return "9";
    return "9";
  }
  if (size === 6) {
    if (baseQuality === "maj7") return "maj11";
    if (baseQuality === "min7") return "m11";
    if (baseQuality === "7") return "11";
    return "11";
  }
  return "?";
}

export function ChordGridSection() {
  const theory = useStore((s) => s.theory);
  const notePool = useStore((s) => s.notePool);
  const setNotePool = useStore((s) => s.setNotePool);
  const detected = useStore((s) => s.detectedChord);
  const setDetectedChord = useStore((s) => s.setDetectedChord);
  const addChordToProgression = useStore((s) => s.addChordToProgression);
  const noteDisplay = useStore((s) => s.noteDisplay);
  const chordGrid = useStore((s) => s.chordGrid);
  const setChordGrid = useStore((s) => s.setChordGrid);

  const computedDetected = useMemo(() => detectChord(notePool), [notePool]);
  const roman = useMemo(
    () => romanNumeralForChord({ chord: detected, keyRootPc: theory.keyRootPc, scaleMode: theory.scaleMode }),
    [detected, theory.keyRootPc, theory.scaleMode],
  );

  useEffect(() => {
    setDetectedChord(computedDetected);
  }, [computedDetected, setDetectedChord]);

  const scale = useMemo(() => scalePcs(theory.keyRootPc, theory.scaleMode), [theory.keyRootPc, theory.scaleMode]);
  const scaleLabel = useMemo(() => scale.map((pc) => pitchClassName(pc)).join(" "), [scale]);

  const visibleRows = useMemo(() => {
    const en = chordGrid.enabledSizes;
    return ALL_CHORD_ROWS.filter((r) => {
      if (r.key === "triad") return en.triad;
      if (r.key === "seventh") return en.seventh;
      if (r.key === "ninth") return en.ninth;
      if (r.key === "eleventh") return en.eleventh;
      return false;
    });
  }, [chordGrid.enabledSizes]);

  const randomChord = () => {
    if (!theory.keyEnabled) return;
    const rows = visibleRows.length > 0 ? visibleRows : ALL_CHORD_ROWS.slice(0, 2);
    const row = rows[Math.floor(Math.random() * rows.length)]!;
    const degree = SCALE_DEGREES[Math.floor(Math.random() * SCALE_DEGREES.length)]!;
    const base = buildDiatonicChordNotes({
      scalePcs: scale,
      degree,
      size: row.size,
      baseOctave: clampInt(chordGrid.baseOctave, 0, 9),
    });
    const voiced = fitNotesToRange(
      applyOpenness(applyInversion(base, chordGrid.inversion), chordGrid.openness),
      noteDisplay.lowestNote,
      noteDisplay.highestNote,
    );
    setNotePool(chordGrid.fitToRange ? voiced : applyOpenness(applyInversion(base, chordGrid.inversion), chordGrid.openness));
  };

  return (
    <div className="chord-grid-section">
      <div className="chord-grid-section__info">
        <div className="row">
          <strong className="text-size-18">{detected.name}</strong>
          <span className="mono">{roman.numeral}</span>
          <span className="hint mono">conf {(detected.confidence * 100).toFixed(0)}%</span>
        </div>
        <div className="row wrap">
          <span className="hint">
            Scale: <span className="mono">{theory.keyEnabled ? scaleLabel : "(key disabled)"}</span>
          </span>
        </div>
        <div className="row wrap">
          <span className="hint">
            Notes: <span className="mono">{detected.notes.join(", ") || "(none)"}</span>
          </span>
        </div>
        <div className="row wrap">
          <span className="hint">
            PCs:{" "}
            <span className="mono">
              {detected.pitchClasses.map((pc) => pitchClassName(pc)).join(", ") || "(none)"}
            </span>
          </span>
          <span className="hint">
            inv: <span className="mono">{detected.inversion}</span>
          </span>
        </div>

        <div className="chord-grid-section__toolbar">
          <div className="row wrap">
            <label title="Which chord stack sizes are shown as rows">
              <input
                type="checkbox"
                checked={chordGrid.enabledSizes.triad}
                onChange={(e) => setChordGrid({ enabledSizes: { triad: e.target.checked } })}
              />{" "}
              triad
            </label>
            <label>
              <input
                type="checkbox"
                checked={chordGrid.enabledSizes.seventh}
                onChange={(e) => setChordGrid({ enabledSizes: { seventh: e.target.checked } })}
              />{" "}
              7th
            </label>
            <label>
              <input
                type="checkbox"
                checked={chordGrid.enabledSizes.ninth}
                onChange={(e) => setChordGrid({ enabledSizes: { ninth: e.target.checked } })}
              />{" "}
              9th
            </label>
            <label>
              <input
                type="checkbox"
                checked={chordGrid.enabledSizes.eleventh}
                onChange={(e) => setChordGrid({ enabledSizes: { eleventh: e.target.checked } })}
              />{" "}
              11th
            </label>

            <span className="hint spacing-left">|</span>

            <label>
              Oct{" "}
              <select
                value={chordGrid.baseOctave}
                onChange={(e) => setChordGrid({ baseOctave: clampInt(Number(e.target.value), 0, 9) })}
              >
                {Array.from({ length: 8 }, (_, i) => i + 1).map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Inv{" "}
              <select
                value={chordGrid.inversion}
                onChange={(e) => setChordGrid({ inversion: clampInt(Number(e.target.value), 0, 8) })}
              >
                {Array.from({ length: 5 }, (_, i) => i).map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Open{" "}
              <select
                value={chordGrid.openness}
                onChange={(e) => setChordGrid({ openness: clampInt(Number(e.target.value), 0, 3) })}
              >
                {Array.from({ length: 4 }, (_, i) => i).map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </label>

            <label title="Shift generated chords by octaves to fit within the piano/guitar display range">
              <input
                type="checkbox"
                checked={chordGrid.fitToRange}
                onChange={(e) => setChordGrid({ fitToRange: e.target.checked })}
              />{" "}
              fit
            </label>

            <span className="hint spacing-left">|</span>

            <button className="chord-grid-section__action" onClick={() => setNotePool([])}>
              Clear
            </button>
            <button className="chord-grid-section__action" onClick={randomChord} disabled={!theory.keyEnabled}>
              Random
            </button>
            <button
              className="chord-grid-section__action"
              onClick={() => addChordToProgression(detected)}
              disabled={detected.notes.length === 0 || detected.quality === "unknown"}
              title="Add the currently detected chord to the progression"
            >
              + Progression
            </button>
          </div>
        </div>
      </div>

      <div className="chord-grid-section__grid">
        <div className="chord-grid-section__row">
          {/* Header row with scale degrees */}
          <div className="chord-grid-section__cell chord-grid-section__cell--header"></div>
          {SCALE_DEGREES.map((degree) => (
            <div key={degree} className="chord-grid-section__cell chord-grid-section__cell--header">
              {getRomanNumeral(degree, theory.scaleMode)}
            </div>
          ))}
        </div>

        {/* Chord rows */}
        {visibleRows.map((row) => (
          <div key={row.label} className="chord-grid-section__row">
            <div className="chord-grid-section__cell chord-grid-section__cell--row-label">
              {row.label}
            </div>
            {SCALE_DEGREES.map((degree) => {
              const chordNotes = buildDiatonicChordNotes({
                scalePcs: scale,
                degree,
                size: row.size,
                baseOctave: clampInt(chordGrid.baseOctave, 0, 9),
              });
              const inv = row.size > 0 ? chordGrid.inversion % row.size : 0;
              const voicedBase = applyOpenness(applyInversion(chordNotes, inv), chordGrid.openness);
              const voiced = chordGrid.fitToRange
                ? fitNotesToRange(voicedBase, noteDisplay.lowestNote, noteDisplay.highestNote)
                : voicedBase;

              const chord = detectChord(voiced);
              const label =
                row.size === 3 || row.size === 4
                  ? chordButtonLabel(chord.quality, row.size)
                  : labelForStack({ size: row.size, baseQuality: chord.quality });

              const isActive =
                theory.keyEnabled &&
                detected.rootPc !== null &&
                chord.rootPc !== null &&
                detected.quality !== "unknown" &&
                detected.rootPc === chord.rootPc &&
                detected.quality === chord.quality &&
                samePitchClasses(detected.pitchClasses, chord.pitchClasses);

              return (
                <div key={degree} className="chord-grid-section__cell">
                  <button
                    className={`chord-grid-section__button ${isActive ? "chord-grid-section__button--active" : ""}`}
                    onClick={() => setNotePool(voiced)}
                    disabled={!theory.keyEnabled}
                    title={`${getRomanNumeral(degree, theory.scaleMode)}: ${chord.name}`}
                  >
                    {label}
                  </button>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
