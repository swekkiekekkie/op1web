import { useMemo, useState } from "react";
import { useStore } from "../../store/useStore";
import { normalizeLoopRange, timelineStepOffset } from "../../timeline/stepTimeline";
import { Panel } from "../Panel";
import { TimelineStrip } from "../TimelineStrip";

function newId(prefix: string) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(16).slice(2)}`;
}

export function PatternTimelinePanel() {
  const tl = useStore((s) => s.patternTimeline);
  const pattern = useStore((s) => s.pattern);
  const markov = useStore((s) => s.pipeline.markov);
  const arp = useStore((s) => s.arp);
  const patternInstances = useStore((s) => s.patternInstances);
  const selectedBlockId = useStore((s) => s.patternTimelineEditor.selectedBlockId);
  const setEnabled = useStore((s) => s.setPatternTimelineEnabled);
  const setLoop = useStore((s) => s.setPatternTimelineLoop);
  const add = useStore((s) => s.addPatternTimelineBlock);
  const move = useStore((s) => s.movePatternTimelineBlock);
  const remove = useStore((s) => s.removePatternTimelineBlock);
  const setLength = useStore((s) => s.setPatternTimelineBlockLengthSteps);
  const setPatternTimelineSelectedBlock = useStore((s) => s.setPatternTimelineSelectedBlock);
  const transport = useStore((s) => s.transport);
  const stepTicks = useStore((s) => s.stepTicks);
  const polyrhythm = useStore((s) => s.polyrhythm);

  const [newType, setNewType] = useState<"sequence" | "grid" | "random" | "euclid" | "markov" | "arp">("sequence");

  const loopInfo = useMemo(
    () => normalizeLoopRange(tl.items.length, tl.loop),
    [tl.items.length, tl.loop],
  );

  const clonePattern = (src: typeof pattern) => ({
    ...src,
    steps: src.steps.map((st) => ({ ...st })),
    grid: { ...src.grid, cells: src.grid.cells.slice() },
    random: { ...src.random },
    euclid: { ...src.euclid },
  });

  const cloneMarkov = (src: typeof markov) => ({
    ...src,
    matrix: src.matrix.map((row) => row.slice()),
  });

  const resolveBlockInstance = (block: any) => {
    const inst = block.instanceId ? patternInstances[block.instanceId] : undefined;
    if (inst && inst.type === block.type) return inst;
    return undefined;
  };

  const resolveBlockPattern = (block: any) => {
    const inst = resolveBlockInstance(block);
    return inst?.pattern ?? block.pattern ?? pattern;
  };

  const resolveBlockMarkov = (block: any) => {
    const inst = resolveBlockInstance(block);
    return inst?.markov ?? block.markov ?? markov;
  };

  const resolveBlockArpMode = (block: any) => {
    const inst = resolveBlockInstance(block);
    return inst?.arpMode ?? block.arpMode ?? arp.mode;
  };

  const summaryForBlock = (block: any) => {
    if (block.type === "sequence") {
      const steps = resolveBlockPattern(block).steps.slice(0, 4).map((st) => `${st.degree}/${st.octave}`).join(" ");
      return steps.length ? `steps ${steps}${resolveBlockPattern(block).steps.length > 4 ? " …" : ""}` : "no steps";
    }
    if (block.type === "grid") {
      const g = resolveBlockPattern(block).grid;
      const onCount = g.cells.filter(Boolean).length;
      return `${g.rows}x${g.cols} (${onCount})`;
    }
    if (block.type === "random") {
      const rnd = resolveBlockPattern(block).random;
      return `density ${rnd.density.toFixed(2)} max ${rnd.maxNotes}`;
    }
    if (block.type === "euclid") {
      const eu = resolveBlockPattern(block).euclid;
      return `steps ${eu.steps} pulses ${eu.pulses} rot ${eu.rotate}`;
    }
    if (block.type === "markov") {
      const mk = resolveBlockMarkov(block);
      return `steps ${mk.steps} seed ${mk.seed}`;
    }
    if (block.type === "arp") {
      return `mode ${resolveBlockArpMode(block)}`;
    }
    return "";
  };

  const typeUsesPattern = (type: string) =>
    type === "sequence" || type === "grid" || type === "random" || type === "euclid";

  const addBlock = (type: typeof newType) => {
    const id = newId(`pt_${type}`);
    add({
      id,
      type,
      lengthSteps: 16,
      pattern: typeUsesPattern(type) ? clonePattern(pattern) : undefined,
      markov: type === "markov" ? cloneMarkov(markov) : undefined,
      arpMode: type === "arp" ? arp.mode : undefined,
    } as any);
    setPatternTimelineSelectedBlock(id);
  };

  const stepPosition = transport.tick / Math.max(1, stepTicks);
  const patternStepPosition = polyrhythm.enabled
    ? ((stepPosition % Math.max(1, polyrhythm.patternCycleSteps)) + Math.max(1, polyrhythm.patternCycleSteps)) %
      Math.max(1, polyrhythm.patternCycleSteps)
    : stepPosition;

  const playheadInfo = useMemo(
    () => timelineStepOffset(tl.items, tl.loop, patternStepPosition),
    [tl.items, tl.loop, patternStepPosition],
  );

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
            className="input-width-70"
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
            className="input-width-70"
            disabled={tl.items.length === 0}
          />
        </label>
        <span className="hint">
          playhead: <span className="mono">{tl.playhead.blockIndex}</span>
        </span>
        {!loopInfo.ok && tl.items.length > 0 ? <span className="hint">Loop invalid</span> : null}
      </div>

      <div className="row wrap">
        <label className="hint">
          type{" "}
          <select value={newType} onChange={(e) => setNewType(e.target.value as any)}>
            <option value="sequence">sequence</option>
            <option value="grid">grid</option>
            <option value="random">random</option>
            <option value="euclid">euclid</option>
            <option value="markov">markov</option>
            <option value="arp">arp</option>
          </select>
        </label>
        <button onClick={() => addBlock(newType)}>+ Add block</button>
      </div>

      <TimelineStrip
        ariaLabel="Pattern timeline blocks"
        items={tl.items}
        getId={(item) => item.id}
        getLengthSteps={(item) => item.lengthSteps}
        playheadStepOffset={playheadInfo.totalSteps > 0 ? playheadInfo.stepOffset : undefined}
        totalSteps={playheadInfo.totalSteps}
        onReorder={(from, to) => move(from, to)}
        onSelect={(item) => setPatternTimelineSelectedBlock(item.id)}
        isSelected={(item) => selectedBlockId === item.id}
        isPlaying={(_, idx) => tl.enabled && idx === tl.playhead.blockIndex}
        renderTitle={(it) => {
          const inst = resolveBlockInstance(it);
          return (
            <>
              <span className="mono">{it.type}</span>
              {inst ? (
                <span className="timeline-block__instance">{inst.name}</span>
              ) : (
                <span className="timeline-block__instance">(inline)</span>
              )}
            </>
          );
        }}
        renderSummary={(it) => (
          <>
            <span>{summaryForBlock(it)}</span>
            <label className="hint">
              len{" "}
              <input
                type="number"
                min={1}
                max={512}
                value={it.lengthSteps}
                onChange={(e) => setLength(it.id, Number(e.target.value))}
                className="input-width-60"
              />
            </label>
            <button className="timeline-block__remove" onClick={() => remove(it.id)} title="Remove">
              ×
            </button>
          </>
        )}
      />
    </Panel>
  );
}

