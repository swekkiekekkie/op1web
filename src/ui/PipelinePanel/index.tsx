import { useMemo } from "react";
import { useStore } from "../../store/useStore";
import { Panel } from "../Panel";

export function PipelinePanel() {
  const pipeline = useStore((s) => s.pipeline);
  const setChordSource = useStore((s) => s.setPipelineChordSource);
  const setPatternSource = useStore((s) => s.setPipelinePatternSource);
  const setNoteMapper = useStore((s) => s.setPipelineNoteMapper);
  const setPostFx = useStore((s) => s.setPipelinePostFx);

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
            <option value="arp">arp</option>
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
      </div>
    </Panel>
  );
}

