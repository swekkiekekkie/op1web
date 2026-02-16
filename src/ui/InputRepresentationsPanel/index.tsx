import { useState, useEffect, type ReactElement } from "react";
import { useStore, type ScaleMode, type HexHoldMode } from "../../store/useStore";
import { HexKeyboardSection } from "../InputPanel/HexKeyboardSection";
import { PianoSection } from "../InputPanel/PianoSection";
import { GuitarSection } from "../InputPanel/GuitarSection";
import { ChordGridSection } from "../InputPanel/ChordGridSection";
import { SplitPane } from "../SplitPane";
import { pitchClassName } from "../../music/theory";

export function InputRepresentationsPanel() {
  const hexEnabled = useStore((s) => s.hexKeyboard.enabled);
  const pianoEnabled = useStore((s) => s.noteDisplay.pianoEnabled);
  const guitarEnabled = useStore((s) => s.noteDisplay.guitarEnabled);
  const chordGridEnabled = useStore((s) => s.noteDisplay.chordGridEnabled);
  const setHexEnabled = useStore((s) => s.setHexEnabled);
  const setPianoEnabled = useStore((s) => s.setPianoEnabled);
  const setGuitarEnabled = useStore((s) => s.setGuitarEnabled);
  const setChordGridEnabled = useStore((s) => s.setChordGridEnabled);

  // GenerationPanel controls
  const theory = useStore((s) => s.theory);
  const setKeyRootPc = useStore((s) => s.setTheoryKeyRootPc);
  const setScaleMode = useStore((s) => s.setTheoryScaleMode);
  const setKeyEnabled = useStore((s) => s.setTheoryKeyEnabled);

  // InputPanel controls
  const holdMode = useStore((s) => s.input.holdMode);
  const keyboardDestination = useStore((s) => s.input.keyboardDestination);
  const playThrough = useStore((s) => s.input.playThrough);
  const suppressPlayThroughWhenRunning = useStore((s) => s.input.suppressPlayThroughWhenRunning);
  const setHoldMode = useStore((s) => s.setInputHoldMode);
  const setKeyboardDestination = useStore((s) => s.setInputKeyboardDestination);
  const setPlayThrough = useStore((s) => s.setInputPlayThrough);
  const setSuppressPlayThroughWhenRunning = useStore((s) => s.setInputSuppressPlayThroughWhenRunning);

  const [multiple, setMultiple] = useState(false);

  const hasAnyEnabled = hexEnabled || pianoEnabled || guitarEnabled || chordGridEnabled;
  
  // Count enabled representations
  const enabledCount = [hexEnabled, pianoEnabled, guitarEnabled, chordGridEnabled].filter(Boolean).length;
  const canSideBySide = enabledCount >= 2;

  // When multiple is unchecked, ensure only the first selected item remains
  useEffect(() => {
    if (!multiple) {
      const enabled = [
        { name: "hex" as const, enabled: hexEnabled },
        { name: "piano" as const, enabled: pianoEnabled },
        { name: "guitar" as const, enabled: guitarEnabled },
        { name: "chordGrid" as const, enabled: chordGridEnabled },
      ];
      const enabledItems = enabled.filter((e) => e.enabled);
      if (enabledItems.length > 1) {
        // Keep only the first one
        const first = enabledItems[0];
        if (first.name === "hex") {
          setPianoEnabled(false);
          setGuitarEnabled(false);
          setChordGridEnabled(false);
        } else if (first.name === "piano") {
          setHexEnabled(false);
          setGuitarEnabled(false);
          setChordGridEnabled(false);
        } else if (first.name === "guitar") {
          setHexEnabled(false);
          setPianoEnabled(false);
          setChordGridEnabled(false);
        } else if (first.name === "chordGrid") {
          setHexEnabled(false);
          setPianoEnabled(false);
          setGuitarEnabled(false);
        }
      }
    }
  }, [multiple, hexEnabled, pianoEnabled, guitarEnabled, chordGridEnabled, setHexEnabled, setPianoEnabled, setGuitarEnabled, setChordGridEnabled]);

  const handleSingleSelect = (selected: "hex" | "piano" | "guitar" | "chordGrid") => {
    setHexEnabled(selected === "hex");
    setPianoEnabled(selected === "piano");
    setGuitarEnabled(selected === "guitar");
    setChordGridEnabled(selected === "chordGrid");
  };

  return (
    <div className="input-representations-panel">
      <div className="input-representations-panel__header">
        <div className="input-representations-panel__header-left">
          {/* GenerationPanel controls */}
          <label>
            <input
              type="checkbox"
              checked={theory.keyEnabled}
              onChange={(e) => setKeyEnabled(e.target.checked)}
            />{" "}
            Key enabled
          </label>

          <label className={`hint ${theory.keyEnabled ? "" : "hint--disabled"}`}>
            Tonic{" "}
            <select
              value={theory.keyRootPc}
              onChange={(e) => setKeyRootPc(Number(e.target.value))}
              disabled={!theory.keyEnabled}
            >
              {Array.from({ length: 12 }, (_, i) => (
                <option key={i} value={i}>
                  {pitchClassName(i)}
                </option>
              ))}
            </select>
          </label>

          <label className={`hint ${theory.keyEnabled ? "" : "hint--disabled"}`}>
            Mode{" "}
            <select
              value={theory.scaleMode}
              onChange={(e) => setScaleMode(e.target.value as ScaleMode)}
              disabled={!theory.keyEnabled}
            >
              <option value="major">major</option>
              <option value="minor">minor</option>
            </select>
          </label>

          {/* vbar divider */}
          <span className="input-representations-panel__divider" aria-hidden="true" />

          {/* Representation selectors */}
          {multiple ? (
            <>
              <label>
                <input
                  type="checkbox"
                  checked={hexEnabled}
                  onChange={(e) => setHexEnabled(e.target.checked)}
                />{" "}
                Hex Keyboard
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={pianoEnabled}
                  onChange={(e) => setPianoEnabled(e.target.checked)}
                />{" "}
                Piano
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={guitarEnabled}
                  onChange={(e) => setGuitarEnabled(e.target.checked)}
                />{" "}
                Guitar
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={chordGridEnabled}
                  onChange={(e) => setChordGridEnabled(e.target.checked)}
                />{" "}
                Chords
              </label>
            </>
          ) : (
            <>
              <label>
                <input
                  type="radio"
                  name="input-representation"
                  checked={hexEnabled}
                  onChange={() => handleSingleSelect("hex")}
                />{" "}
                Hex Keyboard
              </label>
              <label>
                <input
                  type="radio"
                  name="input-representation"
                  checked={pianoEnabled}
                  onChange={() => handleSingleSelect("piano")}
                />{" "}
                Piano
              </label>
              <label>
                <input
                  type="radio"
                  name="input-representation"
                  checked={guitarEnabled}
                  onChange={() => handleSingleSelect("guitar")}
                />{" "}
                Guitar
              </label>
              <label>
                <input
                  type="radio"
                  name="input-representation"
                  checked={chordGridEnabled}
                  onChange={() => handleSingleSelect("chordGrid")}
                />{" "}
                Chords
              </label>
            </>
          )}

          {/* vbar divider */}
          <span className="input-representations-panel__divider" aria-hidden="true" />

          <label>
            <input
              type="checkbox"
              checked={multiple}
              onChange={(e) => setMultiple(e.target.checked)}
            />{" "}
            Multiple
          </label>
        </div>

        {/* Right-floating InputPanel controls */}
        <div className="input-representations-panel__header-right">
          <label>
            Hold{" "}
            <select value={holdMode} onChange={(e) => setHoldMode(e.target.value as HexHoldMode)}>
              <option value="off">OFF</option>
              <option value="toggle">TOGGLE</option>
              <option value="chord">CHORD</option>
            </select>
          </label>

          <label title="Route computer keyboard (QWERTY) input">
            Keyboard{" "}
            <select
              value={keyboardDestination}
              onChange={(e) => setKeyboardDestination(e.target.value as "off" | "hex" | "piano")}
            >
              <option value="off">OFF</option>
              <option value="hex">HEX</option>
              <option value="piano">PIANO</option>
            </select>
          </label>

          <label title="Send live noteOn/noteOff directly to the selected output">
            <input
              type="checkbox"
              checked={playThrough}
              onChange={(e) => setPlayThrough(e.target.checked)}
            />{" "}
            Play-through
          </label>

          <label title="Avoid note retrigger conflicts by silencing play-through while arp runs">
            <input
              type="checkbox"
              checked={suppressPlayThroughWhenRunning}
              onChange={(e) => setSuppressPlayThroughWhenRunning(e.target.checked)}
            />{" "}
            Suppress while running
          </label>
        </div>
      </div>


        

      {hasAnyEnabled && (
        <div className="input-representations-panel__content">
          
          {multiple && canSideBySide ? (
            <div className="input-representations-panel__multi-container">
              {(() => {
                const enabledSections: Array<{ type: "hex" | "piano" | "guitar" | "chordGrid"; component: ReactElement }> = [];
                if (hexEnabled) enabledSections.push({ type: "hex", component: <HexKeyboardSection /> });
                if (pianoEnabled) enabledSections.push({ type: "piano", component: <PianoSection /> });
                if (guitarEnabled) enabledSections.push({ type: "guitar", component: <GuitarSection /> });
                if (chordGridEnabled) enabledSections.push({ type: "chordGrid", component: <ChordGridSection /> });

                if (enabledSections.length === 2) {
                  return (
                    <SplitPane
                      direction="horizontal"
                      defaultRatio={0.5}
                      minSize={200}
                      primary={
                        <div className="input-representations-panel__split-pane-wrapper">
                          {enabledSections[0].component}
                        </div>
                      }
                      secondary={
                        <div className="input-representations-panel__split-pane-wrapper">
                          {enabledSections[1].component}
                        </div>
                      }
                    />
                  );
                } else if (enabledSections.length === 3) {
                  // For 3 sections, split into left (first) and right (second + third)
                  return (
                    <SplitPane
                      direction="horizontal"
                      defaultRatio={0.33}
                      minSize={200}
                      primary={
                        <div className="input-representations-panel__split-pane-wrapper">
                          {enabledSections[0].component}
                        </div>
                      }
                      secondary={
                        <SplitPane
                          direction="horizontal"
                          defaultRatio={0.5}
                          minSize={200}
                          primary={
                            <div className="input-representations-panel__split-pane-wrapper">
                              {enabledSections[1].component}
                            </div>
                          }
                          secondary={
                            <div className="input-representations-panel__split-pane-wrapper">
                              {enabledSections[2].component}
                            </div>
                          }
                        />
                      }
                    />
                  );
                }
                return null;
              })()}
            </div>
          ) : (
            <div className="input-representations-panel__single-container">
              {hexEnabled && (
                <div className="input-representations-panel__single-wrapper input-representations-panel__single-wrapper--hex">
                  <HexKeyboardSection />
                </div>
              )}
              {pianoEnabled && (
                <div className="input-representations-panel__single-wrapper">
                  <PianoSection />
                </div>
              )}
              {guitarEnabled && (
                <div className="input-representations-panel__single-wrapper">
                  <GuitarSection />
                </div>
              )}
              {chordGridEnabled && (
                <div className="input-representations-panel__single-wrapper">
                  <ChordGridSection />
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {!hasAnyEnabled && (
        <div className="row">
          <span className="hint">Select at least one representation above to display it.</span>
        </div>
      )}
    </div>
  );
}
