import { useMemo, useState } from "react";
import { useStore } from "../../store/useStore";
import { Panel } from "../Panel";
import "./PatternLibraryPanel.css";

const typeOrder = ["sequence", "grid", "random", "euclid", "markov", "arp"] as const;

export function PatternLibraryPanel() {
  const patternInstances = useStore((s) => s.patternInstances);
  const selectedId = useStore((s) => s.patternInstanceEditor.selectedId);
  const setSelected = useStore((s) => s.setPatternInstanceSelected);
  const createInstance = useStore((s) => s.createPatternInstance);
  const setSelectedBlock = useStore((s) => s.setPatternTimelineSelectedBlock);

  const [newType, setNewType] = useState<(typeof typeOrder)[number]>("sequence");
  const [newName, setNewName] = useState("");

  const instances = useMemo(() => Object.values(patternInstances), [patternInstances]);
  const grouped = useMemo(() => {
    const map: Record<string, typeof instances> = {};
    for (const type of typeOrder) map[type] = [];
    for (const inst of instances) {
      if (!map[inst.type]) map[inst.type] = [];
      map[inst.type].push(inst);
    }
    return map;
  }, [instances]);

  return (
    <Panel title="Pattern Library">
      <div className="row wrap">
        <label className="hint">
          type{" "}
          <select value={newType} onChange={(e) => setNewType(e.target.value as any)}>
            {typeOrder.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
        </label>
        <label className="hint">
          name{" "}
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="optional"
            className="input-width-160"
          />
        </label>
        <button
          onClick={() => {
            const id = createInstance(newType, newName);
            setNewName("");
            setSelected(id);
            setSelectedBlock(null);
          }}
        >
          Create
        </button>
      </div>

      <div className="pattern-library-grid">
        {typeOrder.map((type) => (
          <div key={type} className="pattern-library-column">
            <div className="pattern-library-column__title">{type}</div>
            {grouped[type].length === 0 ? <div className="hint">(none)</div> : null}
            {grouped[type].map((inst) => (
              <button
                key={inst.id}
                className={`pattern-library-item${inst.id === selectedId ? " active" : ""}`}
                onClick={() => {
                  setSelected(inst.id);
                  setSelectedBlock(null);
                }}
              >
                {inst.name}
              </button>
            ))}
          </div>
        ))}
      </div>
    </Panel>
  );
}
