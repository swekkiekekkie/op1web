import { useEffect, useMemo, useState } from "react";
import { midi } from "../../engine/runtime";
import { useStore } from "../../store/useStore";

export type MidiUiState = {
  hasAccess: boolean;
  requestAccess: () => Promise<void>;
  outputs: { id: string; name: string }[];
  inputs: { id: string; name: string }[];
  outputId: string | null;
  inputClockId: string | null;
  inputNoteId: string | null;
  setOutputId: (id: string | null) => void;
  setInputClockId: (id: string | null) => void;
  setInputNoteId: (id: string | null) => void;
};

export function useMidiUiState(): MidiUiState {
  const outputId = useStore((s) => s.midi.outputId);
  const inputClockId = useStore((s) => s.midi.inputClockId);
  const inputNoteId = useStore((s) => s.midi.inputNoteId);
  const setOutputId = useStore((s) => s.setOutputId);
  const setInputClockId = useStore((s) => s.setInputClockId);
  const setInputNoteId = useStore((s) => s.setInputNoteId);
  const requestMidiAccess = useStore((s) => s.requestMidiAccess);

  const [hasAccess, setHasAccess] = useState(midi.hasAccess());
  const [portsVersion, setPortsVersion] = useState(0);

  useEffect(() => {
    return midi.onStateChange(() => setPortsVersion((v) => v + 1));
  }, []);

  const outputs = useMemo(() => {
    void portsVersion;
    return midi.listOutputs();
  }, [portsVersion]);

  const inputs = useMemo(() => {
    void portsVersion;
    return midi.listInputs();
  }, [portsVersion]);

  useEffect(() => {
    if (hasAccess && outputId === null && inputClockId === null && inputNoteId === null) {
      setOutputId(outputs[0]?.id ?? null);
      setInputClockId(inputs[0]?.id ?? null);
      setInputNoteId(inputs[0]?.id ?? null);
    }
  }, [hasAccess, outputs, inputs, outputId, inputClockId, inputNoteId, setOutputId, setInputClockId, setInputNoteId]);

  return {
    hasAccess,
    requestAccess: async () => {
      await requestMidiAccess();
      setHasAccess(true);
      setPortsVersion((v) => v + 1);
    },
    outputs,
    inputs,
    outputId,
    inputClockId,
    inputNoteId,
    setOutputId,
    setInputClockId,
    setInputNoteId,
  };
}

export function MidiAccessRow({ state }: { state: MidiUiState }) {
  return (
    <div className="row" style={{ justifyContent: "flex-start" }}>
      <button onClick={state.requestAccess}>Request MIDI Access</button>
      <span className="hint">{state.hasAccess ? "Access granted" : "No access"}</span>
    </div>
  );
}

export function MidiInputSelectors({ state }: { state: MidiUiState }) {
  return (
    <>
      <div className="row">
        <label>
          Clock input{" "}
          <select
            value={state.inputClockId ?? ""}
            onChange={(e) => state.setInputClockId(e.target.value || null)}
            disabled={!state.hasAccess}
          >
            <option value="">(none)</option>
            {state.inputs.map((i) => (
              <option key={i.id} value={i.id}>
                {i.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="row" style={{ marginBottom: 0 }}>
        <label>
          Note input{" "}
          <select
            value={state.inputNoteId ?? ""}
            onChange={(e) => state.setInputNoteId(e.target.value || null)}
            disabled={!state.hasAccess}
          >
            <option value="">(none)</option>
            {state.inputs.map((i) => (
              <option key={i.id} value={i.id}>
                {i.name}
              </option>
            ))}
          </select>
        </label>
      </div>
    </>
  );
}

// Back-compat: renders access + input selectors (no MIDI output device selector)
export function MidiSection() {
  const state = useMidiUiState();
  return (
    <div>
      <MidiAccessRow state={state} />
      <MidiInputSelectors state={state} />
    </div>
  );
}

