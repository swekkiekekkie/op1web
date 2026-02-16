import { useStore } from "../../store/useStore";
import type { ArpMode, ArpRate } from "../../types/music";
import { Panel } from "../Panel";
import { ArpEditor, EuclidEditor, GridEditor, MarkovEditor, RandomEditor, SequenceEditor } from "../PatternEditors";

const rates: ArpRate[] = ["1/32", "1/16", "1/8T", "1/8"];

export function PatternPanel() {
  const pattern = useStore((s) => s.pattern);
  const patternSourceId = useStore((s) => s.pipeline.patternSourceId);
  const setPatternSteps = useStore((s) => s.setPatternSteps);
  const setGrid = useStore((s) => s.setPatternGrid);
  const setRandom = useStore((s) => s.setPatternRandom);
  const setEuclid = useStore((s) => s.setPatternEuclid);
  const notePool = useStore((s) => s.notePool);

  const arp = useStore((s) => s.arp);
  const setArpMode = useStore((s) => s.setArpMode);
  const setArpRate = useStore((s) => s.setArpRate);
  const setGate = useStore((s) => s.setGate);
  const setSwing = useStore((s) => s.setSwing);

  const polyrhythm = useStore((s) => s.polyrhythm);
  const setPolyrhythm = useStore((s) => s.setPolyrhythm);
  const setPatternCycleSteps = useStore((s) => s.setPatternCycleSteps);

  const markov = useStore((s) => s.pipeline.markov);
  const setMarkov = useStore((s) => s.setMarkovConfig);

  const chordLen = Math.max(1, notePool.length);

  return (
    <Panel title="Sequencer">
      <div className="row wrap">
        <span className="hint">
          Pattern source: <span className="mono">{patternSourceId}</span>
        </span>
      </div>

      <div className="row wrap">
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

      <div className="row wrap">
        <label title="Pattern clock independent from chord/progression clock">
          <input type="checkbox" checked={polyrhythm.enabled} onChange={(e) => setPolyrhythm(e.target.checked)} />{" "}
          Polyrhythm
        </label>
        <label className="hint">
          cycle{" "}
          <input
            type="number"
            min={1}
            max={1024}
            value={polyrhythm.patternCycleSteps}
            onChange={(e) => setPatternCycleSteps(Number(e.target.value))}
            className="input-width-90"
            disabled={!polyrhythm.enabled}
          />
        </label>
      </div>

      {(patternSourceId === "sequence" || patternSourceId === "grid") && (
        <div className="row wrap">
          <button
            onClick={() =>
              setPatternSteps([
                { degree: 0, octave: 0 },
                { degree: 1, octave: 0 },
                { degree: 2, octave: 0 },
                { degree: 1, octave: 0 },
              ])
            }
          >
            Preset: 0-1-2-1
          </button>
          <button
            onClick={() =>
              setPatternSteps([
                { degree: 0, octave: 0 },
                { degree: 2, octave: 0 },
                { degree: 1, octave: 0 },
                { degree: 2, octave: 1 },
              ])
            }
          >
            Preset: skip + octave
          </button>
          <button
            onClick={() => {
              // Simple chord-stab grid preset: first column, first 3 degrees on.
              const g = pattern.grid;
              const rows = g.rows;
              const cells = g.cells.slice();
              for (let r = 0; r < rows; r++) cells[r * g.cols] = false;
              for (let r = 0; r < Math.min(3, rows); r++) cells[r * g.cols] = true;
              setGrid({ ...g, cells });
            }}
          >
            Preset: chord stab
          </button>
        </div>
      )}

      {patternSourceId === "arp" ? <ArpEditor mode={arp.mode} onChange={(mode) => setArpMode(mode as ArpMode)} /> : null}

      {patternSourceId === "markov" ? <MarkovEditor markov={markov} onChange={setMarkov} /> : null}

      {patternSourceId === "patternTimeline" ? (
        <div className="row wrap">
          <span className="hint">Edit blocks in the Pattern Timeline panel.</span>
        </div>
      ) : null}

      {patternSourceId === "sequence" ? <SequenceEditor steps={pattern.steps} onChange={setPatternSteps} /> : null}

      {patternSourceId === "grid" ? (
        <GridEditor grid={pattern.grid} onChange={setGrid} chordLen={chordLen} />
      ) : null}

      {patternSourceId === "random" ? <RandomEditor random={pattern.random} onChange={setRandom} /> : null}

      {patternSourceId === "euclid" ? <EuclidEditor euclid={pattern.euclid} onChange={setEuclid} chordLen={notePool.length} /> : null}
    </Panel>
  );
}

