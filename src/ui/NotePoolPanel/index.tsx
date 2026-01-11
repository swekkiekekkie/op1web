import { useMemo, useState } from "react";
import { useStore } from "../../store/useStore";
import type { MidiChannel } from "../../types/music";

const presets: Array<{ name: string; notes: number[] }> = [
  { name: "C major triad (C4 E4 G4)", notes: [60, 64, 67] },
  { name: "A minor triad (A3 C4 E4)", notes: [57, 60, 64] },
  { name: "C maj7 (C4 E4 G4 B4)", notes: [60, 64, 67, 71] },
];

export function NotePoolPanel() {
  const notePool = useStore((s) => s.notePool);
  const setNotePool = useStore((s) => s.setNotePool);
  const channel = useStore((s) => s.musical.channel);
  const setChannel = useStore((s) => s.setChannel);

  const [newNote, setNewNote] = useState("60");

  const sorted = useMemo(() => [...notePool].sort((a, b) => a - b), [notePool]);

  return (
    <section className="panel">
      <h2>Note Pool</h2>

      <div className="row">
        <label>
          Channel{" "}
          <input
            type="number"
            min={1}
            max={16}
            value={channel}
            onChange={(e) => {
              const n = Number(e.target.value);
              if (!Number.isFinite(n)) return;
              const ch = Math.max(1, Math.min(16, Math.floor(n))) as MidiChannel;
              setChannel(ch);
            }}
          />
        </label>
      </div>

      <div className="row">
        <label>
          Add MIDI note{" "}
          <input value={newNote} onChange={(e) => setNewNote(e.target.value)} />
        </label>
        <button
          onClick={() => {
            const n = Number(newNote);
            if (!Number.isFinite(n)) return;
            setNotePool([...notePool, n]);
          }}
        >
          Add
        </button>
      </div>

      <div className="row wrap">
        {sorted.length === 0 ? (
          <span className="hint">(empty)</span>
        ) : (
          sorted.map((n) => (
            <button
              key={n}
              className="chip"
              onClick={() => setNotePool(notePool.filter((x) => x !== n))}
              title="Remove"
            >
              {n}
            </button>
          ))
        )}
      </div>

      <div className="row wrap">
        {presets.map((p) => (
          <button key={p.name} onClick={() => setNotePool(p.notes)}>
            {p.name}
          </button>
        ))}
        <button onClick={() => setNotePool([])}>Clear</button>
      </div>
    </section>
  );
}

