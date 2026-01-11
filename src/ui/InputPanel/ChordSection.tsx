import { useEffect, useMemo } from "react";
import { detectChord } from "../../music/chords";
import { pitchClassName, romanNumeralForChord } from "../../music/theory";
import { useStore } from "../../store/useStore";

export function ChordSection() {
  const notePool = useStore((s) => s.notePool);
  const detected = useStore((s) => s.detectedChord);
  const setDetectedChord = useStore((s) => s.setDetectedChord);
  const theory = useStore((s) => s.theory);

  const chord = useMemo(() => detectChord(notePool), [notePool]);
  const roman = useMemo(
    () => romanNumeralForChord({ chord: detected, keyRootPc: theory.keyRootPc, scaleMode: theory.scaleMode }),
    [detected, theory.keyRootPc, theory.scaleMode],
  );

  useEffect(() => {
    setDetectedChord(chord);
  }, [chord, setDetectedChord]);

  return (
    <div>
      <div className="row">
        <strong style={{ fontSize: 18 }}>{detected.name}</strong>
        <span className="mono">{roman.numeral}</span>
        <span className="hint mono">
          conf {(detected.confidence * 100).toFixed(0)}%
        </span>
      </div>
      <div className="row wrap">
        <span className="hint">
          Notes: <span className="mono">{detected.notes.join(", ") || "(none)"}</span>
        </span>
      </div>
      <div className="row wrap">
        <span className="hint">
          PCs: <span className="mono">{detected.pitchClasses.join(", ") || "(none)"}</span>
        </span>
        <span className="hint">
          inv: <span className="mono">{detected.inversion}</span>
        </span>
      </div>
    </div>
  );
}

