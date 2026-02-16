import { useState } from "react";
import { audio } from "../../engine/runtime";
import { useStore } from "../../store/useStore";

export function AudioSection() {
  const audioSettings = useStore((s) => s.output.audio);
  const setAudioEnabled = useStore((s) => s.setAudioEnabled);
  const setAudioMasterGain = useStore((s) => s.setAudioMasterGain);
  const setAudioWaveform = useStore((s) => s.setAudioWaveform);
  const setAudioEnvelope = useStore((s) => s.setAudioEnvelope);

  const [started, setStarted] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  return (
    <div>
      <div className="row wrap">
        <button
          onClick={async () => {
            try {
              setErr(null);
              await audio.ensureStarted();
              audio.setSettings({
                enabled: audioSettings.enabled,
                masterGain: audioSettings.masterGain,
                waveform: audioSettings.waveform,
                attack: audioSettings.attack,
                release: audioSettings.release,
              });
              setStarted(true);
            } catch (e: any) {
              setErr(String(e?.message ?? e));
            }
          }}
        >
          {started ? "Resume Audio" : "Start Audio"}
        </button>
      </div>

      <div className="row wrap">
        <label>
          <input
            type="checkbox"
            checked={audioSettings.enabled}
            onChange={(e) => {
              setAudioEnabled(e.target.checked);
              audio.setSettings({ enabled: e.target.checked });
            }}
          />{" "}
          Enabled
        </label>

        <label className="hint">
          Wave{" "}
          <select
            value={audioSettings.waveform}
            onChange={(e) => {
              const w = e.target.value as OscillatorType;
              setAudioWaveform(w);
              audio.setSettings({ waveform: w });
            }}
          >
            <option value="sine">sine</option>
            <option value="triangle">triangle</option>
            <option value="square">square</option>
            <option value="sawtooth">sawtooth</option>
          </select>
        </label>

        <label className="hint">
          Gain{" "}
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={audioSettings.masterGain}
            onChange={(e) => {
              const v = Number(e.target.value);
              setAudioMasterGain(v);
              audio.setSettings({ masterGain: v });
            }}
          />
          <span className="mono">{audioSettings.masterGain.toFixed(2)}</span>
        </label>
      </div>

      <div className="row wrap">
        <label className="hint">
          Attack{" "}
          <input
            type="number"
            min={0.001}
            max={2}
            step={0.001}
            value={audioSettings.attack}
            onChange={(e) => {
              const a = Number(e.target.value);
              setAudioEnvelope(a, audioSettings.release);
              audio.setSettings({ attack: a });
            }}
            className="input-width-90"
          />
        </label>
        <label className="hint">
          Release{" "}
          <input
            type="number"
            min={0.01}
            max={5}
            step={0.01}
            value={audioSettings.release}
            onChange={(e) => {
              const r = Number(e.target.value);
              setAudioEnvelope(audioSettings.attack, r);
              audio.setSettings({ release: r });
            }}
            className="input-width-90"
          />
        </label>
      </div>

      {err ? <p className="hint">Audio error: {err}</p> : null}
      {!started ? <p className="hint">Click "Start Audio" once (browser requires a user gesture).</p> : null}
    </div>
  );
}

