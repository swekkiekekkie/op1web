import { useMemo } from "react";
import { useStore } from "../../store/useStore";
import { Panel } from "../Panel";

export function PipelinePanel() {
  const pipeline = useStore((s) => s.pipeline);
  const polyrhythm = useStore((s) => s.polyrhythm);
  const setChordSource = useStore((s) => s.setPipelineChordSource);
  const setPatternSource = useStore((s) => s.setPipelinePatternSource);
  const setNoteMapper = useStore((s) => s.setPipelineNoteMapper);
  const setPostFx = useStore((s) => s.setPipelinePostFx);
  const setPolyrhythm = useStore((s) => s.setPolyrhythm);
  const setPatternCycleSteps = useStore((s) => s.setPatternCycleSteps);
  const setMarkov = useStore((s) => s.setMarkovConfig);

  const routing = useMemo(() => {
    const fx = pipeline.postFxIds.length ? pipeline.postFxIds.join(",") : "(none)";
    return `Chord=${pipeline.chordSourceId} → Pattern=${pipeline.patternSourceId} → Mapper=${pipeline.noteMapperId} → FX=[${fx}]`;
  }, [pipeline.chordSourceId, pipeline.patternSourceId, pipeline.noteMapperId, pipeline.postFxIds]);

  const quantizeOn = pipeline.postFxIds.includes("quantize");

  return (
    <Panel title="Pipeline">

      <div className="row wrap">
        <span className="hint mono">{routing}</span>
      </div>

      <div className="row wrap">
        <label>
          Chord source{" "}
          <select value={pipeline.chordSourceId} onChange={(e) => setChordSource(e.target.value as any)}>
            <option value="progressionChord">progressionChord</option>
            <option value="liveChord">liveChord</option>
          </select>
        </label>

        <label>
          Pattern source{" "}
          <select value={pipeline.patternSourceId} onChange={(e) => setPatternSource(e.target.value as any)}>
            <option value="currentPattern">currentPattern</option>
            <option value="sequence">sequence</option>
            <option value="grid">grid</option>
            <option value="random">random</option>
            <option value="euclid">euclid</option>
            <option value="markov">markov</option>
            <option value="patternTimeline">patternTimeline</option>
          </select>
        </label>

        <label>
          Note mapper{" "}
          <select value={pipeline.noteMapperId} onChange={(e) => setNoteMapper(e.target.value as any)}>
            <option value="chordDegreesWrap">chordDegreesWrap</option>
          </select>
        </label>
      </div>

      <div className="row wrap">
        <label title="Apply scale quantize post-fx">
          <input
            type="checkbox"
            checked={quantizeOn}
            onChange={(e) => setPostFx(e.target.checked ? ["quantize"] : [])}
          />{" "}
          Quantize FX
        </label>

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
            style={{ width: 90 }}
            disabled={!polyrhythm.enabled}
          />
        </label>
      </div>

      {pipeline.patternSourceId === "markov" ? (
        <div className="row wrap">
          <label className="hint">
            steps{" "}
            <input
              type="number"
              min={1}
              max={256}
              value={pipeline.markov.steps}
              onChange={(e) => setMarkov({ steps: Number(e.target.value) })}
              style={{ width: 80 }}
            />
          </label>
          <label className="hint">
            startDeg{" "}
            <input
              type="number"
              value={pipeline.markov.startDegree}
              onChange={(e) => setMarkov({ startDegree: Number(e.target.value) })}
              style={{ width: 80 }}
            />
          </label>
          <label className="hint">
            oct{" "}
            <input
              type="number"
              value={pipeline.markov.octave}
              onChange={(e) => setMarkov({ octave: Number(e.target.value) })}
              style={{ width: 70 }}
            />
          </label>
          <label className="hint">
            stab{" "}
            <input
              type="number"
              min={1}
              max={16}
              value={pipeline.markov.stabNotes}
              onChange={(e) => setMarkov({ stabNotes: Number(e.target.value) })}
              style={{ width: 70 }}
            />
          </label>
          <label className="hint">
            seed{" "}
            <input
              type="number"
              value={pipeline.markov.seed}
              onChange={(e) => setMarkov({ seed: Number(e.target.value) })}
              style={{ width: 90 }}
            />
          </label>
          <span className="hint">matrix editing next</span>
        </div>
      ) : null}
    </Panel>
  );
}

