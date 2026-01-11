import { Panel } from "../Panel";
import { useStore } from "../../store/useStore";

import { AudioSection } from "./AudioSection";
import { MidiAccessRow, MidiInputSelectors, useMidiUiState } from "./MidiSection";

export function OutputPanel() {
  const midiState = useMidiUiState();
  const outputMode = useStore((s) => s.output.mode);
  const setOutputMode = useStore((s) => s.setOutputMode);

  const showMidiOut = outputMode === "midi" || outputMode === "both";
  const showAudio = outputMode === "audio" || outputMode === "both";

  return (
    <Panel title="Output">
      <MidiAccessRow state={midiState} />

      <div className="row wrap">
        <label>
          Output{" "}
          <select value={outputMode} onChange={(e) => setOutputMode(e.target.value as any)}>
            <option value="midi">MIDI</option>
            <option value="audio">Audio</option>
            <option value="both">Both</option>
          </select>
        </label>

        {showMidiOut ? (
          <label>
            MIDI Out{" "}
            <select
              value={midiState.outputId ?? ""}
              onChange={(e) => midiState.setOutputId(e.target.value || null)}
              disabled={!midiState.hasAccess}
            >
              <option value="">(none)</option>
              {midiState.outputs.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </select>
          </label>
        ) : null}
      </div>

      <MidiInputSelectors state={midiState} />
      {showAudio ? (
        <div style={{ marginTop: "12px" }}>
          <AudioSection />
        </div>
      ) : null}
    </Panel>
  );
}
