import { useMemo } from "react";
import { useStore } from "../../store/useStore";
import { pitchClassName } from "../../music/theory";

function midiNoteToOctave(note: number): number {
  return Math.floor(note / 12) - 1;
}

function isBlackKey(note: number): boolean {
  const pc = ((note % 12) + 12) % 12;
  return [1, 3, 6, 8, 10].includes(pc);
}

function getKeyPosition(note: number, startNote: number): { x: number; width: number } {
  const octave = midiNoteToOctave(note);
  const startOctave = midiNoteToOctave(startNote);
  const pc = ((note % 12) + 12) % 12;
  
  // White keys: C, D, E, F, G, A, B
  const whiteKeyPositions: Record<number, number> = {
    0: 0, // C
    2: 1, // D
    4: 2, // E
    5: 3, // F
    7: 4, // G
    9: 5, // A
    11: 6, // B
  };
  
  // Black keys: C#, D#, F#, G#, A#
  const blackKeyPositions: Record<number, number> = {
    1: 0.7, // C#
    3: 1.7, // D#
    6: 3.7, // F#
    8: 4.7, // G#
    10: 5.7, // A#
  };
  
  const octaveOffset = (octave - startOctave) * 7;
  
  if (isBlackKey(note)) {
    const pos = blackKeyPositions[pc] ?? 0;
    return { x: (octaveOffset + pos) * 20, width: 12 };
  } else {
    const pos = whiteKeyPositions[pc] ?? 0;
    return { x: (octaveOffset + pos) * 20, width: 20 };
  }
}

export function PianoSection() {
  const notePool = useStore((s) => s.notePool);
  const pianoEnabled = useStore((s) => s.noteDisplay.pianoEnabled);
  const lowestNote = useStore((s) => s.noteDisplay.lowestNote);
  const highestNote = useStore((s) => s.noteDisplay.highestNote);
  const setPianoEnabled = useStore((s) => s.setPianoEnabled);
  const setNoteDisplayRange = useStore((s) => s.setNoteDisplayRange);

  const activeNotesSet = useMemo(() => new Set(notePool), [notePool]);

  const keys = useMemo(() => {
    const result: Array<{
      note: number;
      isBlack: boolean;
      x: number;
      width: number;
      height: number;
      y: number;
    }> = [];

    // First pass: white keys
    for (let note = lowestNote; note <= highestNote; note++) {
      if (!isBlackKey(note)) {
        const pos = getKeyPosition(note, lowestNote);
        result.push({
          note,
          isBlack: false,
          x: pos.x,
          width: pos.width,
          height: 120,
          y: 0,
        });
      }
    }

    // Second pass: black keys (on top)
    for (let note = lowestNote; note <= highestNote; note++) {
      if (isBlackKey(note)) {
        const pos = getKeyPosition(note, lowestNote);
        result.push({
          note,
          isBlack: true,
          x: pos.x,
          width: pos.width,
          height: 70,
          y: 0,
        });
      }
    }

    return result;
  }, [lowestNote, highestNote]);

  const totalWidth = useMemo(() => {
    if (keys.length === 0) return 0;
    const maxX = Math.max(...keys.map((k) => k.x + k.width));
    return maxX;
  }, [keys]);

  if (!pianoEnabled) {
    return (
      <div>
        <div className="row">
          <label>
            <input
              type="checkbox"
              checked={pianoEnabled}
              onChange={(e) => setPianoEnabled(e.target.checked)}
            />{" "}
            Show Piano
          </label>
        </div>
      </div>
    );
  }

  return (
    <div>

      <div className="row wrap">
        <label>
          <input
            type="checkbox"
            checked={pianoEnabled}
            onChange={(e) => setPianoEnabled(e.target.checked)}
          />{" "}
          Show Piano
        </label>

        <label>
          Range{" "}
          <input
            type="number"
            min={0}
            max={127}
            value={lowestNote}
            onChange={(e) => setNoteDisplayRange(Number(e.target.value), highestNote)}
            style={{ width: 60 }}
          />{" "}
          to{" "}
          <input
            type="number"
            min={0}
            max={127}
            value={highestNote}
            onChange={(e) => setNoteDisplayRange(lowestNote, Number(e.target.value))}
            style={{ width: 60 }}
          />
        </label>
      </div>

      <div className="piano-stage" style={{ overflowX: "auto", padding: "8px 2px" }}>
        <svg
          className="piano-svg"
          viewBox={`0 0 ${totalWidth} 120`}
          style={{ width: "100%", minWidth: `${Math.min(totalWidth, 600)}px`, height: "auto", display: "block" }}
        >
          {/* White keys first (background) */}
          {keys
            .filter((k) => !k.isBlack)
            .map((key) => {
              const isActive = activeNotesSet.has(key.note);
              const pc = ((key.note % 12) + 12) % 12;
              const noteName = pitchClassName(pc);

              return (
                <g key={`white-${key.note}`}>
                  <rect
                    className={`piano-key white${isActive ? " active" : ""}`}
                    x={key.x}
                    y={key.y}
                    width={key.width}
                    height={key.height}
                    rx={2}
                  />
                  <text
                    className="piano-text"
                    x={key.x + key.width / 2}
                    y={key.y + key.height - 8}
                    textAnchor="middle"
                    fontSize="10"
                  >
                    {noteName}
                  </text>
                  <text
                    className="piano-text mono"
                    x={key.x + key.width / 2}
                    y={key.y + key.height - 20}
                    textAnchor="middle"
                    fontSize="9"
                    opacity={0.7}
                  >
                    {key.note}
                  </text>
                </g>
              );
            })}

          {/* Black keys on top */}
          {keys
            .filter((k) => k.isBlack)
            .map((key) => {
              const isActive = activeNotesSet.has(key.note);
              const pc = ((key.note % 12) + 12) % 12;
              const noteName = pitchClassName(pc);

              return (
                <g key={`black-${key.note}`}>
                  <rect
                    className={`piano-key black${isActive ? " active" : ""}`}
                    x={key.x}
                    y={key.y}
                    width={key.width}
                    height={key.height}
                    rx={2}
                  />
                  <text
                    className="piano-text"
                    x={key.x + key.width / 2}
                    y={key.y + key.height - 6}
                    textAnchor="middle"
                    fontSize="9"
                    fill="rgba(255, 255, 255, 0.9)"
                  >
                    {noteName}
                  </text>
                </g>
              );
            })}
        </svg>
      </div>

      <p className="hint">
        Active notes: <span className="mono">{notePool.length > 0 ? notePool.join(", ") : "(none)"}</span>
        {notePool.some((n) => n < lowestNote || n > highestNote) && (
          <span className="hint" style={{ marginLeft: "8px" }}>
            (some notes outside display range)
          </span>
        )}
      </p>
    </div>
  );
}
