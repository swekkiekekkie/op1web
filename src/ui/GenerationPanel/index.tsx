import { Panel } from "../Panel";
import { useStore, type ScaleMode } from "../../store/useStore";

import { pitchClassName } from "../../music/theory";

export function GenerationPanel() {
  const theory = useStore((s) => s.theory);
  const setKeyRootPc = useStore((s) => s.setTheoryKeyRootPc);
  const setScaleMode = useStore((s) => s.setTheoryScaleMode);
  const setKeyEnabled = useStore((s) => s.setTheoryKeyEnabled);

  return (
    <Panel title="Generation">
      <div className="row wrap">
        <label>
          <input
            type="checkbox"
            checked={theory.keyEnabled}
            onChange={(e) => setKeyEnabled(e.target.checked)}
          />{" "}
          Key enabled
        </label>

        <label className={`hint ${theory.keyEnabled ? "" : "hint--disabled"}`}>
          Tonic{" "}
          <select
            value={theory.keyRootPc}
            onChange={(e) => setKeyRootPc(Number(e.target.value))}
            disabled={!theory.keyEnabled}
          >
            {Array.from({ length: 12 }, (_, i) => (
              <option key={i} value={i}>
                {pitchClassName(i)}
              </option>
            ))}
          </select>
        </label>

        <label className={`hint ${theory.keyEnabled ? "" : "hint--disabled"}`}>
          Mode{" "}
          <select
            value={theory.scaleMode}
            onChange={(e) => setScaleMode(e.target.value as ScaleMode)}
            disabled={!theory.keyEnabled}
          >
            <option value="major">major</option>
            <option value="minor">minor</option>
          </select>
        </label>
      </div>
    </Panel>
  );
}
