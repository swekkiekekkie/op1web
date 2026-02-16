import { useMemo, useEffect, useRef } from "react";
import { useStore } from "../../store/useStore";
import { pitchClassName } from "../../music/theory";
import { getPianoController } from "../../input/getPianoController";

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
  const setNoteDisplayRange = useStore((s) => s.setNoteDisplayRange);
  const channel = useStore((s) => s.musical.channel);
  const holdMode = useStore((s) => s.input.holdMode);

  const activeNotesSet = useMemo(() => new Set(notePool), [notePool]);

  const controller = useMemo(() => getPianoController(), []);

  const dragRef = useRef<{
    pointerId: number | null;
    lastNote: number | null;
  }>({ pointerId: null, lastNote: null });

  const hoverKeyId = (pointerId: number, note: number) => `piano:pointer:${pointerId}:hover:${note}`;
  const monoKeyId = (pointerId: number) => `piano:pointer:${pointerId}:mono`;

  const noteFromPoint = (clientX: number, clientY: number): number | null => {
    const el = document.elementFromPoint(clientX, clientY) as Element | null;
    const keyEl = el?.closest?.("[data-note]") as Element | null;
    if (!keyEl) return null;
    const v = keyEl.getAttribute("data-note");
    if (!v) return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  };

  const updateDragToNote = (pointerId: number, nextNote: number | null) => {
    const prevNote = dragRef.current.lastNote;
    if (prevNote === nextNote) return;

    // Release previous
    if (prevNote !== null) {
      if (holdMode === "off") controller.release(monoKeyId(pointerId));
      else controller.release(hoverKeyId(pointerId, prevNote));
    }

    // Press new
    if (nextNote !== null) {
      if (holdMode === "off") controller.pressWithChannel(monoKeyId(pointerId), nextNote, channel as any, 100);
      else controller.pressWithChannel(hoverKeyId(pointerId, nextNote), nextNote, channel as any, 100);
    }

    dragRef.current.pointerId = pointerId;
    dragRef.current.lastNote = nextNote;
  };

  const releaseDrag = (pointerId: number) => {
    const prevNote = dragRef.current.lastNote;
    if (prevNote === null) return;
    if (holdMode === "off") controller.release(monoKeyId(pointerId));
    else controller.release(hoverKeyId(pointerId, prevNote));
    dragRef.current.pointerId = null;
    dragRef.current.lastNote = null;
  };

  // Safety stop on key config changes (esp. when switching modes).
  useEffect(() => {
    controller.allOff();
    dragRef.current.pointerId = null;
    dragRef.current.lastNote = null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [holdMode, channel]);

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

      <div className="piano-stage piano-stage--custom">
        <svg
          className="piano-svg"
          viewBox={`0 0 ${totalWidth} 120`}
          style={{ width: "100%", minWidth: `${Math.min(totalWidth, 600)}px`, height: "auto", display: "block" }}
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            try {
              (e.currentTarget as any).setPointerCapture?.(e.pointerId);
            } catch {
              // ignore
            }
            const n = noteFromPoint(e.clientX, e.clientY);
            updateDragToNote(e.pointerId, n);
          }}
          onPointerMove={(e) => {
            if (dragRef.current.pointerId !== e.pointerId) return;
            const n = noteFromPoint(e.clientX, e.clientY);
            updateDragToNote(e.pointerId, n);
          }}
          onPointerUp={(e) => {
            if (dragRef.current.pointerId !== e.pointerId) return;
            releaseDrag(e.pointerId);
          }}
          onPointerCancel={(e) => {
            if (dragRef.current.pointerId !== e.pointerId) return;
            releaseDrag(e.pointerId);
          }}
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
                    data-note={key.note}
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
                    data-note={key.note}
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
          <span className="hint spacing-left">
            (some notes outside display range)
          </span>
        )}
      </p>
    </div>
  );
}
