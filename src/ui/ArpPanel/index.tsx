import type { ArpMode, ArpRate } from "../../types/music";
import { useStore } from "../../store/useStore";
import { Panel } from "../Panel";

const modes: ArpMode[] = ["up", "down", "upDown", "random", "asPlayed"];
const rates: ArpRate[] = ["1/32", "1/16", "1/8T", "1/8"];

export function ArpPanel() {
  const arp = useStore((s) => s.arp);
  const arpSource = useStore((s) => s.arpSource);
  const setArpMode = useStore((s) => s.setArpMode);
  const setArpRate = useStore((s) => s.setArpRate);
  const setGate = useStore((s) => s.setGate);
  const setSwing = useStore((s) => s.setSwing);
  const setArpSource = useStore((s) => s.setArpSource);

  return (
    <Panel title="Arp">

      <div className="row">
        <label>
          Source{" "}
          <select value={arpSource} onChange={(e) => setArpSource(e.target.value as any)}>
            <option value="classic">Classic</option>
            <option value="pattern">Pattern</option>
          </select>
        </label>

        <label>
          Mode{" "}
          <select value={arp.mode} onChange={(e) => setArpMode(e.target.value as ArpMode)}>
            {modes.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </label>

        <label>
          Rate{" "}
          <select value={arp.rate} onChange={(e) => setArpRate(e.target.value as ArpRate)}>
            {rates.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="row">
        <label>
          Gate{" "}
          <input
            type="range"
            min={0.05}
            max={1}
            step={0.01}
            value={arp.gate}
            onChange={(e) => setGate(Number(e.target.value))}
          />
          <span className="mono">{arp.gate.toFixed(2)}</span>
        </label>
      </div>

      <div className="row">
        <label>
          Swing{" "}
          <input
            type="range"
            min={0}
            max={0.5}
            step={0.01}
            value={arp.swing}
            onChange={(e) => setSwing(Number(e.target.value))}
          />
          <span className="mono">{arp.swing.toFixed(2)}</span>
        </label>
      </div>
    </Panel>
  );
}

