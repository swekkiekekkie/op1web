import { useStore } from "../../store/useStore";
import { ChordSection } from "./ChordSection";
import { GuitarSection } from "./GuitarSection";
import { HexKeyboardSection } from "./HexKeyboardSection";
import { PianoSection } from "./PianoSection";
import { Panel } from "../Panel";

export function InputPanel() {
  const holdMode = useStore((s) => s.input.holdMode);
  const playThrough = useStore((s) => s.input.playThrough);
  const suppressPlayThroughWhenRunning = useStore((s) => s.input.suppressPlayThroughWhenRunning);
  const setHoldMode = useStore((s) => s.setInputHoldMode);
  const setPlayThrough = useStore((s) => s.setInputPlayThrough);
  const setSuppressPlayThroughWhenRunning = useStore((s) => s.setInputSuppressPlayThroughWhenRunning);

  return (
    <Panel title="Input">
      <div className="row wrap">
        <label>
          Hold{" "}
          <select value={holdMode} onChange={(e) => setHoldMode(e.target.value as any)}>
            <option value="off">OFF</option>
            <option value="toggle">TOGGLE</option>
            <option value="chord">CHORD</option>
          </select>
        </label>

        <label title="Send live noteOn/noteOff directly to the selected output">
          <input
            type="checkbox"
            checked={playThrough}
            onChange={(e) => setPlayThrough(e.target.checked)}
          />{" "}
          Play-through
        </label>

        <label title="Avoid note retrigger conflicts by silencing play-through while arp runs">
          <input
            type="checkbox"
            checked={suppressPlayThroughWhenRunning}
            onChange={(e) => setSuppressPlayThroughWhenRunning(e.target.checked)}
          />{" "}
          Suppress while running
        </label>
      </div>

      <div style={{ marginTop: "12px" }}>
        <HexKeyboardSection />
      </div>

      <div style={{ marginTop: "12px" }}>
        <PianoSection />
      </div>

      <div style={{ marginTop: "12px" }}>
        <GuitarSection />
      </div>

      <div style={{ marginTop: "12px" }}>
        <ChordSection />
      </div>
    </Panel>
  );
}
