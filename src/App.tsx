import "./App.css";
import { Sidebar } from "./ui/Sidebar";
import { OutputPanel } from "./ui/OutputPanel";
import { TransportPanel } from "./ui/TransportPanel";
import { PatternPanel } from "./ui/PatternPanel";
import { ProgressionPanel } from "./ui/ProgressionPanel";
import { PipelinePanel } from "./ui/PipelinePanel";
import { PatternTimelinePanel } from "./ui/PatternTimelinePanel";
import { PatternLibraryPanel } from "./ui/PatternLibraryPanel";
import { PatternEditorPanel } from "./ui/PatternEditorPanel";
import { InputRepresentationsPanel } from "./ui/InputRepresentationsPanel";
import { usePanelVisibility } from "./ui/usePanelVisibility";
import { SplitPane } from "./ui/SplitPane";
import { useHotkeys } from "./ui/useHotkeys";
import { KeyboardInputRouter } from "./ui/KeyboardInputRouter";
import { useStore } from "./store/useStore";
import { useCallback } from "react";

function App() {
  const visibility = usePanelVisibility();
  const onSaveChord = useCallback(() => {
    const { detectedChord, addChordToProgression } = useStore.getState();
    if (!detectedChord?.notes?.length) return;
    addChordToProgression(detectedChord);
  }, []);
  useHotkeys({ onSaveChord });

  return (
    <div className="app">
      <KeyboardInputRouter />
      <header className="header">
        <h1>OP-1 Web</h1>
      </header>

      <main className="layout2">
        <section className="demo-shell">
          <Sidebar defaultOpen width={340}>
            <div className="paneControls">
              <OutputPanel />
              <TransportPanel />
            </div>
          </Sidebar>

          <div className="demo-main">
            <SplitPane
              direction="vertical"
              defaultRatio={0.6}
              minSize={200}
              primary={
                <div className="app-split-pane-primary">
                  <div className="topRow topRow--flex">
                    <div className="pane">
                      {visibility.showPatternTimelinePanel && <PatternTimelinePanel />}
                      {visibility.showProgressionPanel && <ProgressionPanel />}
                    </div>

                    <div className="pane">
                      {visibility.showPatternPanel && <PatternPanel />}
                      {visibility.showPatternLibraryPanel && <PatternLibraryPanel />}
                      {visibility.showPatternEditorPanel && <PatternEditorPanel />}
                      <PipelinePanel />
                    </div>
                  </div>
                </div>
              }
              secondary={
                <div className="app-split-pane-secondary">
                  <InputRepresentationsPanel />
                </div>
              }
            />
          </div>
        </section>
      </main>
    </div>
  );
}

export default App;
