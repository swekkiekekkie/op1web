import { useMemo, useState } from "react";
import { romanNumeralForChord } from "../../music/theory";
import { useStore } from "../../store/useStore";
import { Panel } from "../Panel";

export function ProgressionPanel() {
  const progression = useStore((s) => s.progression);
  const theory = useStore((s) => s.theory);
  const setEnabled = useStore((s) => s.setProgressionEnabled);
  const setVoiceLeading = useStore((s) => s.setVoiceLeading);
  const setVoiceLeadingCenterNote = useStore((s) => s.setVoiceLeadingCenterNote);
  const setLoop = useStore((s) => s.setProgressionLoop);
  const move = useStore((s) => s.moveProgressionItem);
  const remove = useStore((s) => s.removeProgressionItem);
  const setLen = useStore((s) => s.setProgressionItemLengthSteps);

  const [dragIdx, setDragIdx] = useState<number | null>(null);

  const loopInfo = useMemo(() => {
    const n = progression.items.length;
    if (n === 0) return { start: 0, end: 0, ok: false };
    const start = Math.max(0, Math.min(n - 1, progression.loop.startIndex));
    const end = Math.max(0, Math.min(n - 1, progression.loop.endIndex));
    return { start, end, ok: start <= end };
  }, [progression.items.length, progression.loop.startIndex, progression.loop.endIndex]);

  return (
    <Panel title="Progression">

      <div className="row wrap">
        <label>
          <input
            type="checkbox"
            checked={progression.enabled}
            onChange={(e) => setEnabled(e.target.checked)}
            disabled={progression.items.length === 0}
          />{" "}
          Enabled
        </label>

        <label>
          <input
            type="checkbox"
            checked={progression.loop.enabled}
            onChange={(e) => setLoop(e.target.checked, progression.loop.startIndex, progression.loop.endIndex)}
            disabled={progression.items.length === 0}
          />{" "}
          Loop
        </label>

        <label title="Simple voice leading for progression chords">
          <input
            type="checkbox"
            checked={progression.voiceLeading.enabled}
            onChange={(e) => setVoiceLeading(e.target.checked)}
            disabled={progression.items.length === 0}
          />{" "}
          VoiceLead
        </label>
        <label className="hint">
          center{" "}
          <input
            type="number"
            min={0}
            max={127}
            value={progression.voiceLeading.centerNote}
            onChange={(e) => setVoiceLeadingCenterNote(Number(e.target.value))}
            style={{ width: 70 }}
            disabled={progression.items.length === 0 || !progression.voiceLeading.enabled}
          />
        </label>

        <label className="hint">
          Loop start{" "}
          <input
            type="number"
            min={0}
            max={Math.max(0, progression.items.length - 1)}
            value={progression.loop.startIndex}
            onChange={(e) => setLoop(progression.loop.enabled, Number(e.target.value), progression.loop.endIndex)}
            style={{ width: 70 }}
            disabled={progression.items.length === 0}
          />
        </label>
        <label className="hint">
          end{" "}
          <input
            type="number"
            min={0}
            max={Math.max(0, progression.items.length - 1)}
            value={progression.loop.endIndex}
            onChange={(e) => setLoop(progression.loop.enabled, progression.loop.startIndex, Number(e.target.value))}
            style={{ width: 70 }}
            disabled={progression.items.length === 0}
          />
        </label>

        <span className="hint">
          playhead: <span className="mono">{progression.playhead.chordIndex}</span>
        </span>
        {!loopInfo.ok && progression.items.length > 0 ? (
          <span className="hint">Loop indices invalid (start &gt; end)</span>
        ) : null}
      </div>

      <div className="progression-strip" aria-label="Chord progression timeline">
        {progression.items.length === 0 ? (
          <span className="hint">(empty) press Enter to save chord</span>
        ) : (
          progression.items.map((it, idx) => {
            const isPlaying = progression.enabled && idx === progression.playhead.chordIndex;
            const rn = romanNumeralForChord({
              chord: it.chord,
              keyRootPc: theory.keyRootPc,
              scaleMode: theory.scaleMode,
            }).numeral;
            return (
              <div
                key={it.id}
                className={`prog-item${isPlaying ? " active" : ""}`}
                draggable
                onDragStart={() => setDragIdx(idx)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (dragIdx === null) return;
                  move(dragIdx, idx);
                  setDragIdx(null);
                }}
                title="Drag to reorder"
              >
                <div className="prog-top">
                  <span className="mono">
                    {it.chord.name} <span className="hint">{rn}</span>
                  </span>
                  <button onClick={() => remove(it.id)} title="Remove">
                    ×
                  </button>
                </div>
                <div className="prog-bottom">
                  <label className="hint">
                    len{" "}
                    <input
                      type="number"
                      min={1}
                      max={256}
                      value={it.lengthSteps}
                      onChange={(e) => setLen(it.id, Number(e.target.value))}
                      style={{ width: 70 }}
                    />
                  </label>
                </div>
              </div>
            );
          })
        )}
      </div>
    </Panel>
  );
}

