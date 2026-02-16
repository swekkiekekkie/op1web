import { useMemo } from "react";
import { romanNumeralForChord } from "../../music/theory";
import { useStore } from "../../store/useStore";
import { normalizeLoopRange, timelineStepOffset } from "../../timeline/stepTimeline";
import { Panel } from "../Panel";
import { TimelineStrip } from "../TimelineStrip";

export function ProgressionPanel() {
  const progression = useStore((s) => s.progression);
  const theory = useStore((s) => s.theory);
  const detectedChord = useStore((s) => s.detectedChord);
  const setEnabled = useStore((s) => s.setProgressionEnabled);
  const setVoiceLeading = useStore((s) => s.setVoiceLeading);
  const setVoiceLeadingCenterNote = useStore((s) => s.setVoiceLeadingCenterNote);
  const setLoop = useStore((s) => s.setProgressionLoop);
  const move = useStore((s) => s.moveProgressionItem);
  const remove = useStore((s) => s.removeProgressionItem);
  const setLength = useStore((s) => s.setProgressionItemLengthSteps);
  const addChordToProgression = useStore((s) => s.addChordToProgression);
  const chordSourceId = useStore((s) => s.pipeline.chordSourceId);
  const transport = useStore((s) => s.transport);
  const stepTicks = useStore((s) => s.stepTicks);

  const loopInfo = useMemo(
    () => normalizeLoopRange(progression.items.length, progression.loop),
    [progression.items.length, progression.loop],
  );

  const stepPosition = transport.tick / Math.max(1, stepTicks);
  const playheadInfo = useMemo(
    () => timelineStepOffset(progression.items, progression.loop, stepPosition),
    [progression.items, progression.loop, stepPosition],
  );

  return (
    <Panel title="Progression">

      <div className="row wrap">
        <label>
          <input
            type="checkbox"
            checked={progression.enabled}
            onChange={(e) => setEnabled(e.target.checked)}
            disabled={progression.items.length === 0 || chordSourceId !== "progressionChord"}
          />{" "}
          Enabled
        </label>
        {chordSourceId !== "progressionChord" ? (
          <span className="hint">Enable via Pipeline → Chord source</span>
        ) : null}

        <label>
          <input
            type="checkbox"
            checked={progression.loop.enabled}
            onChange={(e) => setLoop(e.target.checked, progression.loop.startIndex, progression.loop.endIndex)}
            disabled={progression.items.length === 0}
          />{" "}
          Loop
        </label>

        <label title="Simple voice leading for progression chords">
          <input
            type="checkbox"
            checked={progression.voiceLeading.enabled}
            onChange={(e) => setVoiceLeading(e.target.checked)}
            disabled={progression.items.length === 0}
          />{" "}
          VoiceLead
        </label>
        <label className="hint">
          center{" "}
          <input
            type="number"
            min={0}
            max={127}
            value={progression.voiceLeading.centerNote}
            onChange={(e) => setVoiceLeadingCenterNote(Number(e.target.value))}
            className="input-width-70"
            disabled={progression.items.length === 0 || !progression.voiceLeading.enabled}
          />
        </label>

        <label className="hint">
          Loop start{" "}
          <input
            type="number"
            min={0}
            max={Math.max(0, progression.items.length - 1)}
            value={progression.loop.startIndex}
            onChange={(e) => setLoop(progression.loop.enabled, Number(e.target.value), progression.loop.endIndex)}
            className="input-width-70"
            disabled={progression.items.length === 0}
          />
        </label>
        <label className="hint">
          end{" "}
          <input
            type="number"
            min={0}
            max={Math.max(0, progression.items.length - 1)}
            value={progression.loop.endIndex}
            onChange={(e) => setLoop(progression.loop.enabled, progression.loop.startIndex, Number(e.target.value))}
            className="input-width-70"
            disabled={progression.items.length === 0}
          />
        </label>

        <span className="hint">
          playhead: <span className="mono">{progression.playhead.chordIndex}</span>
        </span>
        {!loopInfo.ok && progression.items.length > 0 ? (
          <span className="hint">Loop indices invalid (start &gt; end)</span>
        ) : null}
      </div>

      <TimelineStrip
        ariaLabel="Chord progression timeline"
        items={progression.items}
        getId={(item) => item.id}
        getLengthSteps={(item) => item.lengthSteps}
        playheadStepOffset={playheadInfo.totalSteps > 0 ? playheadInfo.stepOffset : undefined}
        totalSteps={playheadInfo.totalSteps}
        onReorder={(from, to) => move(from, to)}
        isPlaying={(_, idx) => progression.enabled && idx === progression.playhead.chordIndex}
        blockClassName={() => "timeline-block--progression"}
        containerProps={{
          tabIndex: 0,
          onKeyDown: (e) => {
            if (e.key !== "Enter") return;
            if (!detectedChord?.notes?.length) return;
            addChordToProgression(detectedChord);
          },
        }}
        emptyContent={
          <span className="hint">
            (empty) press Enter or{" "}
            <button
              onClick={() => {
                if (!detectedChord?.notes?.length) return;
                addChordToProgression(detectedChord);
              }}
            >
              Add current chord
            </button>
          </span>
        }
        renderTitle={(it) => {
          const rn = romanNumeralForChord({
            chord: it.chord,
            keyRootPc: theory.keyRootPc,
            scaleMode: theory.scaleMode,
          }).numeral;
          return (
            <>
              <span className="mono">{it.chord.name}</span>
              <span className="hint">{rn}</span>
            </>
          );
        }}
        renderSummary={(it) => (
          <>
            <label className="hint">
              len{" "}
              <input
                type="number"
                min={1}
                max={512}
                value={it.lengthSteps}
                onChange={(e) => setLength(it.id, Number(e.target.value))}
                className="input-width-60"
              />
            </label>
            <button className="timeline-block__remove" onClick={() => remove(it.id)} title="Remove">
              ×
            </button>
          </>
        )}
      />
    </Panel>
  );
}

