import { useEffect, useMemo, useRef, useState } from "react";
import { useStore } from "../../store/useStore";
import { Panel } from "../Panel";

export function PatternPanel() {
  const pattern = useStore((s) => s.pattern);
  const setPatternSteps = useStore((s) => s.setPatternSteps);
  const setMode = useStore((s) => s.setPatternMode);
  const setGridSize = useStore((s) => s.setPatternGridSize);
  const setGridCell = useStore((s) => s.setPatternGridCell);
  const setRandom = useStore((s) => s.setPatternRandom);
  const setEuclid = useStore((s) => s.setPatternEuclid);
  const notePool = useStore((s) => s.notePool);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isPainting, setIsPainting] = useState(false);
  const paintValueRef = useRef<boolean>(true);

  const chordLen = Math.max(1, notePool.length);
  const grid = pattern.grid;

  const gridDims = useMemo(() => {
    const cols = Math.max(1, grid.cols);
    const rows = Math.max(1, grid.rows);
    return { rows, cols };
  }, [grid.cols, grid.rows]);

  const cellSize = 18;
  const pad = 8;
  const width = pad * 2 + gridDims.cols * cellSize;
  const height = pad * 2 + gridDims.rows * cellSize;

  const getCellAt = (evt: PointerEvent | React.PointerEvent): { row: number; col: number } | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const x = ("clientX" in evt ? evt.clientX : 0) - rect.left - pad;
    const y = ("clientY" in evt ? evt.clientY : 0) - rect.top - pad;
    const col = Math.floor(x / cellSize);
    const row = Math.floor(y / cellSize);
    if (col < 0 || col >= gridDims.cols || row < 0 || row >= gridDims.rows) return null;
    return { row, col };
  };

  const cellOn = (row: number, col: number): boolean => {
    const idx = row * gridDims.cols + col;
    return pattern.grid.cells[idx] ?? false;
  };

  // Draw canvas whenever grid changes.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = width * window.devicePixelRatio;
    canvas.height = height * window.devicePixelRatio;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.scale(window.devicePixelRatio, window.devicePixelRatio);

    // Background
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = "rgba(255,255,255,0.03)";
    ctx.fillRect(0, 0, width, height);

    // Grid lines
    ctx.strokeStyle = "rgba(255,255,255,0.08)";
    ctx.lineWidth = 1;
    for (let c = 0; c <= gridDims.cols; c++) {
      const x = pad + c * cellSize;
      ctx.beginPath();
      ctx.moveTo(x, pad);
      ctx.lineTo(x, pad + gridDims.rows * cellSize);
      ctx.stroke();
    }
    for (let r = 0; r <= gridDims.rows; r++) {
      const y = pad + r * cellSize;
      ctx.beginPath();
      ctx.moveTo(pad, y);
      ctx.lineTo(pad + gridDims.cols * cellSize, y);
      ctx.stroke();
    }

    // Cells
    for (let r = 0; r < gridDims.rows; r++) {
      for (let c = 0; c < gridDims.cols; c++) {
        const on = cellOn(r, c);
        if (!on) continue;
        const x = pad + c * cellSize + 1;
        const y = pad + r * cellSize + 1;
        // Color: based on degree modulo chordLen, just as a quick visual cue.
        const deg = r % chordLen;
        const hue = (deg / chordLen) * 280;
        ctx.fillStyle = `hsla(${hue}, 70%, 60%, 0.55)`;
        ctx.fillRect(x, y, cellSize - 2, cellSize - 2);
      }
    }

    // Axis labels (minimal)
    ctx.fillStyle = "rgba(255,255,255,0.6)";
    ctx.font = "12px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace";
    ctx.fillText("time →", 4, 14);
    ctx.save();
    ctx.translate(12, height - 4);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText("degree/oct →", 0, 0);
    ctx.restore();
  }, [pattern.grid.cells, gridDims.cols, gridDims.rows, width, height, chordLen]);

  return (
    <Panel title="Pattern">

      <div className="row wrap">
        <label>
          Mode{" "}
          <select value={pattern.mode} onChange={(e) => setMode(e.target.value as any)}>
            <option value="sequence">Sequence</option>
            <option value="grid">Grid</option>
            <option value="random">Random</option>
            <option value="euclid">Euclid</option>
          </select>
        </label>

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
            setMode("grid");
            const rows = pattern.grid.rows;
            for (let r = 0; r < rows; r++) setGridCell(r, 0, false);
            for (let r = 0; r < Math.min(3, rows); r++) setGridCell(r, 0, true);
          }}
        >
          Preset: chord stab
        </button>
      </div>

      {pattern.mode === "sequence" ? (
        <div className="pattern-steps">
          {pattern.steps.map((st, i) => (
            <div key={i} className="pattern-step">
              <span className="mono">#{i}</span>
              <label className="hint">
                deg{" "}
                <input
                  type="number"
                  value={st.degree}
                  onChange={(e) => {
                    const next = [...pattern.steps];
                    next[i] = { ...next[i], degree: Number(e.target.value) };
                    setPatternSteps(next);
                  }}
                  style={{ width: 70 }}
                />
              </label>
              <label className="hint">
                oct{" "}
                <input
                  type="number"
                  value={st.octave}
                  onChange={(e) => {
                    const next = [...pattern.steps];
                    next[i] = { ...next[i], octave: Number(e.target.value) };
                    setPatternSteps(next);
                  }}
                  style={{ width: 60 }}
                />
              </label>
              <label className="hint">
                <input
                  type="checkbox"
                  checked={!!st.rest}
                  onChange={(e) => {
                    const next = [...pattern.steps];
                    next[i] = { ...next[i], rest: e.target.checked };
                    setPatternSteps(next);
                  }}
                />{" "}
                rest
              </label>
              <label className="hint">
                <input
                  type="checkbox"
                  checked={!!st.tie}
                  onChange={(e) => {
                    const next = [...pattern.steps];
                    next[i] = { ...next[i], tie: e.target.checked };
                    setPatternSteps(next);
                  }}
                />{" "}
                tie
              </label>
              <button
                onClick={() => {
                  const next = pattern.steps.filter((_, j) => j !== i);
                  setPatternSteps(next.length ? next : [{ degree: 0, octave: 0 }]);
                }}
                title="Remove step"
              >
                −
              </button>
            </div>
          ))}
        </div>
      ) : null}

      {pattern.mode === "grid" ? (
        <>
          <div className="row wrap">
            <label className="hint">
              rows{" "}
              <input
                type="number"
                min={1}
                max={48}
                value={pattern.grid.rows}
                onChange={(e) => setGridSize(Number(e.target.value), pattern.grid.cols)}
                style={{ width: 70 }}
              />
            </label>
            <label className="hint">
              cols{" "}
              <input
                type="number"
                min={1}
                max={64}
                value={pattern.grid.cols}
                onChange={(e) => setGridSize(pattern.grid.rows, Number(e.target.value))}
                style={{ width: 70 }}
              />
            </label>
            <span className="hint">
              rows map to <span className="mono">degree=row%chordLen</span>, octave=<span className="mono">floor(row/chordLen)</span>
            </span>
          </div>

          <div className="row">
            <canvas
              ref={canvasRef}
              className="pattern-canvas"
              onPointerDown={(e) => {
                const cell = getCellAt(e);
                if (!cell) return;
                e.preventDefault();
                (e.currentTarget as HTMLCanvasElement).setPointerCapture(e.pointerId);
                const cur = cellOn(cell.row, cell.col);
                const nextVal = !cur;
                paintValueRef.current = nextVal;
                setIsPainting(true);
                setGridCell(cell.row, cell.col, nextVal);
              }}
              onPointerMove={(e) => {
                if (!isPainting) return;
                const cell = getCellAt(e);
                if (!cell) return;
                setGridCell(cell.row, cell.col, paintValueRef.current);
              }}
              onPointerUp={() => setIsPainting(false)}
              onPointerCancel={() => setIsPainting(false)}
            />
          </div>
        </>
      ) : null}

      {pattern.mode === "random" ? (
        <div className="row wrap">
          <label className="hint">
            density{" "}
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={pattern.random.density}
              onChange={(e) => setRandom({ density: Number(e.target.value) })}
            />
            <span className="mono">{pattern.random.density.toFixed(2)}</span>
          </label>
          <label className="hint">
            max notes{" "}
            <input
              type="number"
              min={1}
              max={16}
              value={pattern.random.maxNotes}
              onChange={(e) => setRandom({ maxNotes: Number(e.target.value) })}
              style={{ width: 70 }}
            />
          </label>
        </div>
      ) : null}

      {pattern.mode === "euclid" ? (
        <div className="row wrap">
          <label className="hint">
            steps{" "}
            <input
              type="number"
              min={1}
              max={128}
              value={pattern.euclid.steps}
              onChange={(e) => setEuclid({ steps: Number(e.target.value) })}
              style={{ width: 70 }}
            />
          </label>
          <label className="hint">
            pulses{" "}
            <input
              type="number"
              min={0}
              max={128}
              value={pattern.euclid.pulses}
              onChange={(e) => setEuclid({ pulses: Number(e.target.value) })}
              style={{ width: 70 }}
            />
          </label>
          <label className="hint">
            rotate{" "}
            <input
              type="number"
              min={-256}
              max={256}
              value={pattern.euclid.rotate}
              onChange={(e) => setEuclid({ rotate: Number(e.target.value) })}
              style={{ width: 70 }}
            />
          </label>
          <label className="hint">
            deg{" "}
            <input
              type="number"
              value={pattern.euclid.degree}
              onChange={(e) => setEuclid({ degree: Number(e.target.value) })}
              style={{ width: 70 }}
            />
          </label>
          <label className="hint">
            oct{" "}
            <input
              type="number"
              value={pattern.euclid.octave}
              onChange={(e) => setEuclid({ octave: Number(e.target.value) })}
              style={{ width: 60 }}
            />
          </label>
          <label className="hint" title="How many chord degrees to fire per hit">
            stab{" "}
            <input
              type="number"
              min={1}
              max={16}
              value={pattern.euclid.stabNotes}
              onChange={(e) => setEuclid({ stabNotes: Number(e.target.value) })}
              style={{ width: 60 }}
            />
          </label>
          <span className="hint">
            chordLen <span className="mono">{Math.max(1, notePool.length)}</span>
          </span>
        </div>
      ) : null}

      <div className="row wrap">
        {pattern.mode === "sequence" ? (
          <button
            onClick={() => {
              setPatternSteps([...pattern.steps, { degree: 0, octave: 0 }]);
            }}
          >
            Add step
          </button>
        ) : null}
      </div>
    </Panel>
  );
}

