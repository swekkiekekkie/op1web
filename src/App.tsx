import "./App.css";
import { Sidebar } from "./ui/Sidebar";
import { SplitPane } from "./ui/SplitPane";
import { AddableSplitRow } from "./ui/AddableSplitRow";

function App() {
  return (
    <div className="app">
      <header className="header">
        <h1>UI Components Demo</h1>
        <p className="hint">Sidebar, split pane, and addable bottom row.</p>
      </header>

      <main className="layout2">
        <section className="demo-shell">
          <Sidebar defaultOpen width={340}>
            <div className="demo-panel">
              <h2>Sidebar Content</h2>
              <p className="hint">Put I/O, MIDI, audio, transport here.</p>
            </div>
          </Sidebar>

          <div className="demo-main">
            <SplitPane
              direction="horizontal"
              primary={
                <div className="demo-panel">
                  <h2>Left Pane</h2>
                  <p className="hint">Drag the divider to resize.</p>
                </div>
              }
              secondary={
                <div className="demo-panel">
                  <h2>Right Pane</h2>
                  <p className="hint">Padding + scale adapt to size.</p>
                </div>
              }
            />

            <div className="demo-vertical">
              <SplitPane
                direction="vertical"
                primary={
                  <div className="demo-panel">
                    <h2>Top Pane</h2>
                    <p className="hint">Vertical split demo.</p>
                  </div>
                }
                secondary={
                  <div className="demo-panel">
                    <h2>Bottom Pane</h2>
                    <p className="hint">Drag up/down.</p>
                  </div>
                }
              />
            </div>

            <div className="demo-bottom">
              <AddableSplitRow
                defaultItems={[
                  { id: "piano_1", type: "piano" },
                ]}
                maxItems={3}
                choices={[
                  { id: "piano", label: "Piano" },
                  { id: "guitar", label: "Guitar" },
                  { id: "hex", label: "Hex" },
                ]}
                renderItem={(item) => (
                  <div className="demo-panel">
                    <h2>{item.type}</h2>
                    <p className="hint">Add from edges, drag to reorder.</p>
                  </div>
                )}
              />
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

export default App;
