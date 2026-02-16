import { useMemo, useEffect } from "react";
import { useStore } from "../../store/useStore";
import { pitchClassName } from "../../music/theory";
import { getGuitarController } from "../../input/getGuitarController";

const STANDARD_TUNING = [40, 45, 50, 55, 59, 64]; // E2, A2, D3, G3, B3, E4
const FRET_COUNT = 24;
const FRET_WIDTH = 30;
const STRING_HEIGHT = 20;
const FRETBOARD_PADDING = 20;

function getNoteAtFret(stringNote: number, fret: number): number {
  return stringNote + fret;
}

export function GuitarSection() {
  const notePool = useStore((s) => s.notePool);
  const guitarEnabled = useStore((s) => s.noteDisplay.guitarEnabled);
  const lowestNote = useStore((s) => s.noteDisplay.lowestNote);
  const highestNote = useStore((s) => s.noteDisplay.highestNote);
  const setNoteDisplayRange = useStore((s) => s.setNoteDisplayRange);
  const channel = useStore((s) => s.musical.channel);
  const holdMode = useStore((s) => s.input.holdMode);

  const controller = useMemo(() => getGuitarController(), []);

  // Safety stop on mode/channel changes.
  useEffect(() => {
    controller.allOff();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [holdMode, channel]);

  const activeNotesSet = useMemo(() => new Set(notePool), [notePool]);

  const filteredNotes = useMemo(() => {
    return notePool.filter((note) => note >= lowestNote && note <= highestNote);
  }, [notePool, lowestNote, highestNote]);

  const fretboardWidth = FRET_COUNT * FRET_WIDTH + FRETBOARD_PADDING * 2;
  const fretboardHeight = STANDARD_TUNING.length * STRING_HEIGHT + FRETBOARD_PADDING * 2;

  // Find positions of active notes on fretboard (from notePool)
  const notePositions = useMemo(() => {
    const positions: Array<{ stringIndex: number; fret: number; note: number }> = [];
    
    for (const note of filteredNotes) {
      // Prefer the high strings first (high E -> ... -> low E).
      for (let stringIndex = STANDARD_TUNING.length - 1; stringIndex >= 0; stringIndex--) {
        const stringNote = STANDARD_TUNING[stringIndex];
        const fret = note - stringNote;
        if (fret >= 0 && fret <= FRET_COUNT) {
          positions.push({ stringIndex, fret, note });
          break; // Only show first occurrence per note
        }
      }
    }
    
    return positions;
  }, [filteredNotes]);

  if (!guitarEnabled) {
    return null;
  }

  return (
    <div>
      <div className="row wrap">

        <label>
          Range{" "}
          <input
            type="number"
            min={0}
            max={127}
            value={lowestNote}
            onChange={(e) => setNoteDisplayRange(Number(e.target.value), highestNote)}
            className="input-width-60"
          />{" "}
          to{" "}
          <input
            type="number"
            min={0}
            max={127}
            value={highestNote}
            onChange={(e) => setNoteDisplayRange(lowestNote, Number(e.target.value))}
            className="input-width-60"
          />
        </label>
      </div>

      <div className="guitar-stage guitar-stage--custom">
        <svg
          className="guitar-svg"
          viewBox={`0 0 ${fretboardWidth} ${fretboardHeight}`}
          style={{ width: "100%", minWidth: `${Math.min(fretboardWidth, 800)}px`, height: "auto", display: "block" }}
        >
          {/* Fret lines */}
          {Array.from({ length: FRET_COUNT + 1 }, (_, i) => (
            <line
              key={`fret-${i}`}
              className="guitar-fret"
              x1={FRETBOARD_PADDING + i * FRET_WIDTH}
              y1={FRETBOARD_PADDING}
              x2={FRETBOARD_PADDING + i * FRET_WIDTH}
              y2={FRETBOARD_PADDING + (STANDARD_TUNING.length - 1) * STRING_HEIGHT}
              strokeWidth={i === 0 ? 3 : 1}
            />
          ))}

          {/* String lines */}
          {STANDARD_TUNING.map((stringNote, stringIndex) => {
            const y = FRETBOARD_PADDING + stringIndex * STRING_HEIGHT;
            const pc = ((stringNote % 12) + 12) % 12;
            const noteName = pitchClassName(pc);
            const octave = Math.floor(stringNote / 12) - 1;

            return (
              <g key={`string-${stringIndex}`}>
                <line
                  className="guitar-string"
                  x1={FRETBOARD_PADDING}
                  y1={y}
                  x2={FRETBOARD_PADDING + FRET_COUNT * FRET_WIDTH}
                  y2={y}
                  strokeWidth={stringIndex < 3 ? 2 : 1.5}
                />
                {/* String label */}
                <text
                  className="guitar-text"
                  x={FRETBOARD_PADDING - 8}
                  y={y + 5}
                  textAnchor="end"
                  fontSize="11"
                  fontWeight="600"
                >
                  {noteName}
                  <tspan fontSize="9" opacity={0.8}>
                    {octave}
                  </tspan>
                </text>
              </g>
            );
          })}

          {/* Fret numbers */}
          {Array.from({ length: FRET_COUNT + 1 }, (_, i) => {
            if (i % 12 === 0 || i === 3 || i === 5 || i === 7 || i === 9) {
              return (
                <text
                  key={`fret-label-${i}`}
                  className="guitar-text mono"
                  x={FRETBOARD_PADDING + i * FRET_WIDTH}
                  y={FRETBOARD_PADDING - 5}
                  textAnchor="middle"
                  fontSize="9"
                  opacity={0.6}
                >
                  {i}
                </text>
              );
            }
            return null;
          })}

          {/* Clickable fret areas - invisible but clickable */}
          {STANDARD_TUNING.map((stringNote, stringIndex) => {
            return Array.from({ length: FRET_COUNT + 1 }, (_, fret) => {
              const note = getNoteAtFret(stringNote, fret);
              if (note < lowestNote || note > highestNote) return null;
              const x = FRETBOARD_PADDING + fret * FRET_WIDTH;
              const y = FRETBOARD_PADDING + stringIndex * STRING_HEIGHT;
              
              return (
                <rect
                  key={`fret-area-${stringIndex}-${fret}`}
                  x={x - FRET_WIDTH / 2}
                  y={y - STRING_HEIGHT / 2}
                  width={FRET_WIDTH}
                  height={STRING_HEIGHT}
                  fill="transparent"
                  onPointerDown={(e) => {
                    if (e.button !== 0) return;
                    controller.pressWithChannel(`guitar:pointer:${e.pointerId}:note:${note}`, note, channel as any, 100);
                  }}
                  onPointerUp={(e) => {
                    controller.release(`guitar:pointer:${e.pointerId}:note:${note}`);
                  }}
                  onPointerCancel={(e) => {
                    controller.release(`guitar:pointer:${e.pointerId}:note:${note}`);
                  }}
                  onPointerLeave={(e) => {
                    controller.release(`guitar:pointer:${e.pointerId}:note:${note}`);
                  }}
                  className="cursor-pointer"
                  opacity={0}
                />
              );
            });
          })}

          {/* Active note markers (from notePool) */}
          {notePositions.map((pos) => {
            const x = FRETBOARD_PADDING + pos.fret * FRET_WIDTH - FRET_WIDTH / 2;
            const y = FRETBOARD_PADDING + pos.stringIndex * STRING_HEIGHT;
            const pc = ((pos.note % 12) + 12) % 12;
            const noteName = pitchClassName(pc);
            const isActive = activeNotesSet.has(pos.note);

            return (
              <g key={`note-${pos.note}-${pos.stringIndex}-${pos.fret}`}>
                <circle
                  className={`guitar-note-marker ${isActive ? "active" : ""}`}
                  cx={x}
                  cy={y}
                  r={8}
                />
                <text
                  className="guitar-text"
                  x={x}
                  y={y + 4}
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="600"
                  fill="rgba(255, 255, 255, 0.95)"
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
          <span className="hint spacing-left">
            (some notes outside display range)
          </span>
        )}
      </p>
    </div>
  );
}
