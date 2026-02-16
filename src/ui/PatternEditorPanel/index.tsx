import { useMemo } from "react";
import { useStore } from "../../store/useStore";
import { Panel } from "../Panel";
import { ArpEditor, EuclidEditor, GridEditor, MarkovEditor, RandomEditor, SequenceEditor } from "../PatternEditors";

export function PatternEditorPanel() {
  const timeline = useStore((s) => s.patternTimeline);
  const selectedBlockId = useStore((s) => s.patternTimelineEditor.selectedBlockId);
  const selectedInstanceId = useStore((s) => s.patternInstanceEditor.selectedId);
  const instances = useStore((s) => s.patternInstances);
  const pattern = useStore((s) => s.pattern);
  const markov = useStore((s) => s.pipeline.markov);
  const arp = useStore((s) => s.arp);
  const notePool = useStore((s) => s.notePool);
  const createInstance = useStore((s) => s.createPatternInstance);
  const updateInstance = useStore((s) => s.updatePatternInstance);
  const renameInstance = useStore((s) => s.renamePatternInstance);
  const duplicateInstance = useStore((s) => s.duplicatePatternInstance);
  const deleteInstance = useStore((s) => s.deletePatternInstance);
  const setSelectedInstance = useStore((s) => s.setPatternInstanceSelected);
  const removeBlock = useStore((s) => s.removePatternTimelineBlock);
  const setSelectedBlock = useStore((s) => s.setPatternTimelineSelectedBlock);

  const selectedBlock = useMemo(
    () => timeline.items.find((it) => it.id === selectedBlockId) ?? null,
    [timeline.items, selectedBlockId],
  );
  const selectedInstance = selectedInstanceId ? instances[selectedInstanceId] : undefined;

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

  const typeUsesPattern = (type: string) =>
    type === "sequence" || type === "grid" || type === "random" || type === "euclid";

  const updateBlock = (id: string, updater: (block: any) => any) => {
    useStore.setState((s) => ({
      patternTimeline: {
        ...s.patternTimeline,
        items: s.patternTimeline.items.map((it) => (it.id === id ? updater(it) : it)),
      },
    }));
  };

  const chordLen = Math.max(1, notePool.length);

  const renderPatternEditor = (type: string, sourcePattern: any, sourceMarkov: any, sourceArpMode: any, onUpdate: any) => {
    if (type === "sequence") {
      return <SequenceEditor steps={sourcePattern.steps} onChange={(steps) => onUpdate({ pattern: { ...sourcePattern, steps } })} />;
    }
    if (type === "grid") {
      return (
        <GridEditor
          grid={sourcePattern.grid}
          onChange={(grid) => onUpdate({ pattern: { ...sourcePattern, grid } })}
          chordLen={chordLen}
        />
      );
    }
    if (type === "random") {
      return (
        <RandomEditor
          random={sourcePattern.random}
          onChange={(next) => onUpdate({ pattern: { ...sourcePattern, random: { ...sourcePattern.random, ...next } } })}
        />
      );
    }
    if (type === "euclid") {
      return (
        <EuclidEditor
          euclid={sourcePattern.euclid}
          onChange={(next) => onUpdate({ pattern: { ...sourcePattern, euclid: { ...sourcePattern.euclid, ...next } } })}
          chordLen={chordLen}
        />
      );
    }
    if (type === "markov") {
      return <MarkovEditor markov={sourceMarkov} onChange={(next) => onUpdate({ markov: { ...sourceMarkov, ...next } })} />;
    }
    if (type === "arp") {
      return <ArpEditor mode={sourceArpMode} onChange={(mode) => onUpdate({ arpMode: mode })} />;
    }
    return null;
  };

  if (selectedBlock) {
    const inst = selectedBlock.instanceId ? instances[selectedBlock.instanceId] : undefined;
    const basePattern = inst?.pattern ?? selectedBlock.pattern ?? pattern;
    const baseMarkov = inst?.markov ?? selectedBlock.markov ?? markov;
    const baseArpMode = inst?.arpMode ?? selectedBlock.arpMode ?? arp.mode;
    const availableInstances = Object.values(instances).filter((p) => p.type === selectedBlock.type);

    return (
      <Panel title="Edit Pattern (Timeline Block)">
        <div className="row wrap">
          <label className="hint">
            len{" "}
            <input
              type="number"
              min={1}
              max={256}
              value={selectedBlock.lengthSteps}
              onChange={(e) => {
                const len = Math.max(1, Math.floor(Number(e.target.value)));
                updateBlock(selectedBlock.id, (block) => ({ ...block, lengthSteps: len }));
              }}
              className="input-width-70"
            />
          </label>
          <label className="hint">
            type{" "}
            <select
              value={selectedBlock.type}
              onChange={(e) => {
                const type = e.target.value as any;
                updateBlock(selectedBlock.id, (block) => ({
                  ...block,
                  type,
                  instanceId: undefined,
                  pattern: typeUsesPattern(type) ? block.pattern ?? clonePattern(pattern) : undefined,
                  markov: type === "markov" ? block.markov ?? cloneMarkov(markov) : undefined,
                  arpMode: type === "arp" ? block.arpMode ?? arp.mode : undefined,
                }));
              }}
            >
              <option value="arp">arp</option>
              <option value="sequence">sequence</option>
              <option value="grid">grid</option>
              <option value="random">random</option>
              <option value="euclid">euclid</option>
              <option value="markov">markov</option>
            </select>
          </label>
          <label className="hint">
            instance{" "}
            <select
              value={selectedBlock.instanceId ?? ""}
              onChange={(e) => {
                const val = e.target.value;
                if (val === "__new__") {
                  const id = createInstance(selectedBlock.type, undefined, {
                    pattern: selectedBlock.pattern,
                    markov: selectedBlock.markov,
                    arpMode: selectedBlock.arpMode,
                  });
                  updateBlock(selectedBlock.id, (block) => ({ ...block, instanceId: id }));
                  setSelectedInstance(id);
                } else if (val === "") {
                  updateBlock(selectedBlock.id, (block) => ({ ...block, instanceId: undefined }));
                } else {
                  updateBlock(selectedBlock.id, (block) => ({ ...block, instanceId: val }));
                  setSelectedInstance(val);
                }
              }}
            >
              <option value="">inline</option>
              {availableInstances.map((inst) => (
                <option key={inst.id} value={inst.id}>
                  {inst.name}
                </option>
              ))}
              <option value="__new__">+ new from inline</option>
            </select>
          </label>
          {inst ? (
            <button
              onClick={() => {
                updateBlock(selectedBlock.id, (block) => ({
                  ...block,
                  instanceId: undefined,
                  pattern: inst.pattern ? clonePattern(inst.pattern) : block.pattern,
                  markov: inst.markov ? cloneMarkov(inst.markov) : block.markov,
                  arpMode: inst.arpMode ?? block.arpMode,
                }));
              }}
            >
              Unlink
            </button>
          ) : (
            <button
              onClick={() => {
                const id = createInstance(selectedBlock.type, undefined, {
                  pattern: selectedBlock.pattern,
                  markov: selectedBlock.markov,
                  arpMode: selectedBlock.arpMode,
                });
                updateBlock(selectedBlock.id, (block) => ({ ...block, instanceId: id }));
                setSelectedInstance(id);
              }}
            >
              Save as named
            </button>
          )}
          <button
            onClick={() => {
              removeBlock(selectedBlock.id);
              setSelectedBlock(null);
            }}
          >
            Remove block
          </button>
        </div>

        {inst ? (
          <div className="hint">Editing shared instance: {inst.name}</div>
        ) : (
          <div className="hint">Editing inline block pattern</div>
        )}

        {renderPatternEditor(
          selectedBlock.type,
          basePattern,
          baseMarkov,
          baseArpMode,
          (next: any) => {
            if (inst) {
              updateInstance(inst.id, next);
            } else {
              updateBlock(selectedBlock.id, (block) => ({ ...block, ...next }));
            }
          },
        )}
      </Panel>
    );
  }

  if (selectedInstance) {
    const basePattern = selectedInstance.pattern ?? pattern;
    const baseMarkov = selectedInstance.markov ?? markov;
    const baseArpMode = selectedInstance.arpMode ?? arp.mode;
    return (
      <Panel title="Edit Pattern (Library)">
        <div className="row wrap">
          <label className="hint">
            name{" "}
            <input
              type="text"
              value={selectedInstance.name}
              onChange={(e) => renameInstance(selectedInstance.id, e.target.value)}
              className="input-width-180"
            />
          </label>
          <button onClick={() => duplicateInstance(selectedInstance.id)}>Duplicate</button>
          <button onClick={() => deleteInstance(selectedInstance.id)}>Delete</button>
        </div>
        {renderPatternEditor(
          selectedInstance.type,
          basePattern,
          baseMarkov,
          baseArpMode,
          (next: any) => updateInstance(selectedInstance.id, next),
        )}
      </Panel>
    );
  }

  return (
    <Panel title="Edit Pattern">
      <div className="hint">Select a timeline block or a library pattern to edit.</div>
    </Panel>
  );
}
