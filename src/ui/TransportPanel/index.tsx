import { useStore } from "../../store/useStore";
import { getHexKeyboardController } from "../../hex/HexKeyboardController";
import { Panel } from "../Panel";

export function TransportPanel() {
  const running = useStore((s) => s.transport.running);
  const bpm = useStore((s) => s.transport.bpm);
  const clockMode = useStore((s) => s.transport.clockMode);
  const setRunning = useStore((s) => s.setRunning);
  const setBpm = useStore((s) => s.setBpm);
  const setClockMode = useStore((s) => s.setClockMode);
  const panic = useStore((s) => s.panic);
  const nudgeTransportClock = useStore((s) => s.nudgeTransportClock);

  const nudgeSteps = [3, 2, 1, 0.5, 0.25, 0.125, 0.0675];

  return (
    <Panel title="Transport">
      <div className="row">
        <label>
          Clock{" "}
          <select value={clockMode} onChange={(e) => setClockMode(e.target.value as any)}>
            <option value="internal">Internal</option>
            <option value="external">External</option>
          </select>
        </label>

        <button onClick={() => setRunning(!running)}>
          {clockMode === "external" ? (running ? "Disarm" : "Arm") : running ? "Stop" : "Start"}
        </button>
        <button
          onClick={() => {
            getHexKeyboardController().allOff();
            panic();
          }}
        >
          Panic (All Notes Off)
        </button>
      </div>

      {clockMode === "internal" ? (
        <div className="row">
          <label>
            BPM{" "}
            <input
              type="range"
              min={30}
              max={240}
              value={bpm}
              onChange={(e) => setBpm(Number(e.target.value))}
            />
            <span className="mono">{bpm.toFixed(0)}</span>
          </label>
        </div>
      ) : (
        <div className="row">
          <span className="hint">
            Estimated BPM: <span className="mono">{bpm.toFixed(1)}</span>
          </span>
        </div>
      )}

      <div className="row wrap">
        <span className="hint">
          Nudge (steps){clockMode === "external" ? " – align to external bars" : ""}
        </span>
        {nudgeSteps.map((amount) => (
          <div key={amount}>
            <button onClick={() => nudgeTransportClock(-amount)}>{"< " + amount}</button>
            <button onClick={() => nudgeTransportClock(amount)}>{amount + " >"}</button>
          </div>
        ))}
      </div>
    </Panel>
  );
}
