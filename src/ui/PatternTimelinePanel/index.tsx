import { useMemo, useState } from "react";
import { useStore } from "../../store/useStore";
import { Panel } from "../Panel";

function newId(prefix: string) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(16).slice(2)}`;
}

export function PatternTimelinePanel() {
  const tl = useStore((s) => s.patternTimeline);
  const pattern = useStore((s) => s.pattern);
  const markov = useStore((s) => s.pipeline.markov);
  const setEnabled = useStore((s) => s.setPatternTimelineEnabled);
  const setLoop = useStore((s) => s.setPatternTimelineLoop);
  const add = useStore((s) => s.addPatternTimelineBlock);
  const move = useStore((s) => s.movePatternTimelineBlock);
  const remove = useStore((s) => s.removePatternTimelineBlock);

  const [dragIdx, setDragIdx] = useState<number | null>(null);

  const loopInfo = useMemo(() => {
    const n = tl.items.length;
    if (n === 0) return { start: 0, end: 0, ok: false };
    const start = Math.max(0, Math.min(n - 1, tl.loop.startIndex));
    const end = Math.max(0, Math.min(n - 1, tl.loop.endIndex));
    return { start, end, ok: start <= end };
  }, [tl.items.length, tl.loop.startIndex, tl.loop.endIndex]);

  return (
    <Panel title="Pattern Timeline">

      <div className="row wrap">
        <label>
          <input
            type="checkbox"
            checked={tl.enabled}
            onChange={(e) => setEnabled(e.target.checked)}
            disabled={tl.items.length === 0}
          />{" "}
          Enabled
        </label>
        <label>
          <input
            type="checkbox"
            checked={tl.loop.enabled}
            onChange={(e) => setLoop(e.target.checked, tl.loop.startIndex, tl.loop.endIndex)}
            disabled={tl.items.length === 0}
          />{" "}
          Loop
        </label>
        <label className="hint">
          start{" "}
          <input
            type="number"
            min={0}
            max={Math.max(0, tl.items.length - 1)}
            value={tl.loop.startIndex}
            onChange={(e) => setLoop(tl.loop.enabled, Number(e.target.value), tl.loop.endIndex)}
            style={{ width: 70 }}
            disabled={tl.items.length === 0}
          />
        </label>
        <label className="hint">
          end{" "}
          <input
            type="number"
            min={0}
            max={Math.max(0, tl.items.length - 1)}
            value={tl.loop.endIndex}
            onChange={(e) => setLoop(tl.loop.enabled, tl.loop.startIndex, Number(e.target.value))}
            style={{ width: 70 }}
            disabled={tl.items.length === 0}
          />
        </label>
        <span className="hint">
          playhead: <span className="mono">{tl.playhead.blockIndex}</span>
        </span>
        {!loopInfo.ok && tl.items.length > 0 ? <span className="hint">Loop invalid</span> : null}
      </div>

      <div className="row wrap">
        <button
          onClick={() => {
            add({
              id: newId("pt"),
              type: "currentPattern",
              lengthSteps: 16,
              pattern: pattern,
            } as any);
          }}
        >
          Add block (current pattern)
        </button>
        <button
          onClick={() => {
            add({
              id: newId("ptm"),
              type: "markov",
              lengthSteps: 16,
              pattern,
              markov,
            } as any);
          }}
        >
          Add block (markov)
        </button>
      </div>

      <div className="progression-strip" aria-label="Pattern timeline blocks">
        {tl.items.length === 0 ? (
          <span className="hint">(empty)</span>
        ) : (
          tl.items.map((it, idx) => {
            const isPlaying = tl.enabled && idx === tl.playhead.blockIndex;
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
              >
                <div className="prog-top">
                  <span className="mono">{it.type}</span>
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
                      onChange={(e) => {
                        // simple inline update via setPatternTimeline
                        const len = Math.max(1, Math.floor(Number(e.target.value)));
                        useStore.setState((s) => ({
                          patternTimeline: {
                            ...s.patternTimeline,
                            items: s.patternTimeline.items.map((x) =>
                              x.id === it.id ? { ...x, lengthSteps: len } : x,
                            ),
                          },
                        }));
                      }}
                      style={{ width: 70 }}
                    />
                  </label>
                  <label className="hint">
                    type{" "}
                    <select
                      value={it.type}
                      onChange={(e) => {
                        const type = e.target.value as any;
                        useStore.setState((s) => ({
                          patternTimeline: {
                            ...s.patternTimeline,
                            items: s.patternTimeline.items.map((x) =>
                              x.id === it.id ? { ...x, type } : x,
                            ),
                          },
                        }));
                      }}
                    >
                      <option value="currentPattern">currentPattern</option>
                      <option value="sequence">sequence</option>
                      <option value="grid">grid</option>
                      <option value="random">random</option>
                      <option value="euclid">euclid</option>
                      <option value="markov">markov</option>
                    </select>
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

