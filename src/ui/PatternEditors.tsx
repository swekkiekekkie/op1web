import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ArpMode } from "../types/music";
import type {
  ArpPatternStep,
  EuclidPatternSettings,
  GridPattern,
  MarkovPatternSettings,
  RandomPatternSettings,
} from "../store/useStore";

interface SequenceEditorProps {
  steps: ArpPatternStep[];
  onChange: (next: ArpPatternStep[]) => void;
  showAddButton?: boolean;
}

export function SequenceEditor({ steps, onChange, showAddButton = true }: SequenceEditorProps) {
  return (
    <>
      <div className="pattern-steps">
        {steps.map((st, i) => (
          <div key={i} className="pattern-step">
            <span className="mono">#{i}</span>
            <label className="hint">
              deg{" "}
              <input
                type="number"
                value={st.degree}
                onChange={(e) => {
                  const next = [...steps];
                  next[i] = { ...next[i], degree: Number(e.target.value) };
                  onChange(next);
                }}
                className="input-width-70"
              />
            </label>
            <label className="hint">
              oct{" "}
              <input
                type="number"
                value={st.octave}
                onChange={(e) => {
                  const next = [...steps];
                  next[i] = { ...next[i], octave: Number(e.target.value) };
                  onChange(next);
                }}
                className="input-width-60"
              />
            </label>
            <label className="hint">
              <input
                type="checkbox"
                checked={!!st.rest}
                onChange={(e) => {
                  const next = [...steps];
                  next[i] = { ...next[i], rest: e.target.checked };
                  onChange(next);
                }}
              />{" "}
              rest
            </label>
            <label className="hint">
              <input
                type="checkbox"
                checked={!!st.tie}
                onChange={(e) => {
                  const next = [...steps];
                  next[i] = { ...next[i], tie: e.target.checked };
                  onChange(next);
                }}
              />{" "}
              tie
            </label>
            <button
              onClick={() => {
                const next = steps.filter((_, j) => j !== i);
                onChange(next.length ? next : [{ degree: 0, octave: 0 }]);
              }}
              title="Remove step"
            >
              −
            </button>
          </div>
        ))}
      </div>
      {showAddButton ? (
        <div className="row wrap">
          <button
            onClick={() => {
              onChange([...steps, { degree: 0, octave: 0 }]);
            }}
          >
            Add step
          </button>
        </div>
      ) : null}
    </>
  );
}

interface GridEditorProps {
  grid: GridPattern;
  onChange: (next: GridPattern) => void;
  chordLen?: number;
  cellSize?: number;
  pad?: number;
}

export function GridEditor({ grid, onChange, chordLen = 1, cellSize = 18, pad = 8 }: GridEditorProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isPainting, setIsPainting] = useState(false);
  const paintValueRef = useRef<boolean>(true);

  const gridDims = useMemo(() => {
    const cols = Math.max(1, grid.cols);
    const rows = Math.max(1, grid.rows);
    return { rows, cols };
  }, [grid.cols, grid.rows]);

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

  const cellOn = useCallback((row: number, col: number): boolean => {
    const idx = row * gridDims.cols + col;
    return grid.cells[idx] ?? false;
  }, [gridDims.cols, grid.cells]);

  const resizeGrid = useCallback(
    (rows: number, cols: number) => {
      const r = Math.max(1, Math.min(48, Math.floor(rows)));
      const c = Math.max(1, Math.min(64, Math.floor(cols)));
      const nextCells = Array.from({ length: r * c }, () => false);
      const minR = Math.min(grid.rows, r);
      const minC = Math.min(grid.cols, c);
      for (let y = 0; y < minR; y++) {
        for (let x = 0; x < minC; x++) {
          nextCells[y * c + x] = grid.cells[y * grid.cols + x] ?? false;
        }
      }
      onChange({ rows: r, cols: c, cells: nextCells });
    },
    [grid.rows, grid.cols, grid.cells, onChange],
  );

  const setCell = useCallback(
    (row: number, col: number, value: boolean) => {
      if (row < 0 || row >= grid.rows || col < 0 || col >= grid.cols) return;
      const idx = row * grid.cols + col;
      const cells = grid.cells.slice();
      cells[idx] = !!value;
      onChange({ ...grid, cells });
    },
    [grid, onChange],
  );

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

    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = "rgba(255,255,255,0.03)";
    ctx.fillRect(0, 0, width, height);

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

    const len = Math.max(1, chordLen);
    for (let r = 0; r < gridDims.rows; r++) {
      for (let c = 0; c < gridDims.cols; c++) {
        const on = cellOn(r, c);
        if (!on) continue;
        const x = pad + c * cellSize + 1;
        const y = pad + r * cellSize + 1;
        const deg = r % len;
        const hue = (deg / len) * 280;
        ctx.fillStyle = `hsla(${hue}, 70%, 60%, 0.55)`;
        ctx.fillRect(x, y, cellSize - 2, cellSize - 2);
      }
    }

    ctx.fillStyle = "rgba(255,255,255,0.6)";
    ctx.font = "12px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace";
    ctx.fillText("time →", 4, 14);
    ctx.save();
    ctx.translate(12, height - 4);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText("degree/oct →", 0, 0);
    ctx.restore();
  }, [gridDims.cols, gridDims.rows, width, height, pad, cellSize, grid.cells, cellOn, chordLen]);

  return (
    <>
      <div className="row wrap">
        <label className="hint">
          rows{" "}
          <input
            type="number"
            min={1}
            max={48}
            value={grid.rows}
            onChange={(e) => resizeGrid(Number(e.target.value), grid.cols)}
            className="input-width-70"
          />
        </label>
        <label className="hint">
          cols{" "}
          <input
            type="number"
            min={1}
            max={64}
            value={grid.cols}
            onChange={(e) => resizeGrid(grid.rows, Number(e.target.value))}
            className="input-width-70"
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
            setCell(cell.row, cell.col, nextVal);
          }}
          onPointerMove={(e) => {
            if (!isPainting) return;
            const cell = getCellAt(e);
            if (!cell) return;
            setCell(cell.row, cell.col, paintValueRef.current);
          }}
          onPointerUp={() => setIsPainting(false)}
          onPointerCancel={() => setIsPainting(false)}
        />
      </div>
    </>
  );
}

interface GridPreviewProps {
  grid: GridPattern;
  width?: number;
  height?: number;
}

export function GridPreview({ grid, width = 64, height = 40 }: GridPreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const cols = Math.max(1, grid.cols);
    const rows = Math.max(1, grid.rows);
    const cellW = Math.max(1, Math.floor(width / cols));
    const cellH = Math.max(1, Math.floor(height / rows));
    const w = cols * cellW;
    const h = rows * cellH;
    canvas.width = w * window.devicePixelRatio;
    canvas.height = h * window.devicePixelRatio;
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "rgba(255,255,255,0.04)";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "rgba(100, 108, 255, 0.65)";
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const idx = r * cols + c;
        if (!grid.cells[idx]) continue;
        ctx.fillRect(c * cellW, r * cellH, cellW - 1, cellH - 1);
      }
    }
  }, [grid, width, height]);

  return <canvas ref={canvasRef} className="pattern-grid-preview" />;
}

interface RandomEditorProps {
  random: RandomPatternSettings;
  onChange: (next: Partial<RandomPatternSettings>) => void;
}

export function RandomEditor({ random, onChange }: RandomEditorProps) {
  return (
    <div className="row wrap">
      <label className="hint">
        density{" "}
        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={random.density}
          onChange={(e) => onChange({ density: Number(e.target.value) })}
        />
        <span className="mono">{random.density.toFixed(2)}</span>
      </label>
      <label className="hint">
        max notes{" "}
        <input
          type="number"
          min={1}
          max={16}
          value={random.maxNotes}
          onChange={(e) => onChange({ maxNotes: Number(e.target.value) })}
          className="input-width-70"
        />
      </label>
    </div>
  );
}

interface EuclidEditorProps {
  euclid: EuclidPatternSettings;
  onChange: (next: Partial<EuclidPatternSettings>) => void;
  chordLen?: number;
}

export function EuclidEditor({ euclid, onChange, chordLen }: EuclidEditorProps) {
  return (
    <div className="row wrap">
      <label className="hint">
        steps{" "}
        <input
          type="number"
          min={1}
          max={128}
          value={euclid.steps}
          onChange={(e) => onChange({ steps: Number(e.target.value) })}
          className="input-width-70"
        />
      </label>
      <label className="hint">
        pulses{" "}
        <input
          type="number"
          min={0}
          max={128}
          value={euclid.pulses}
          onChange={(e) => onChange({ pulses: Number(e.target.value) })}
          className="input-width-70"
        />
      </label>
      <label className="hint">
        rotate{" "}
        <input
          type="number"
          min={-256}
          max={256}
          value={euclid.rotate}
          onChange={(e) => onChange({ rotate: Number(e.target.value) })}
          className="input-width-70"
        />
      </label>
      <label className="hint">
        deg{" "}
        <input
          type="number"
          value={euclid.degree}
          onChange={(e) => onChange({ degree: Number(e.target.value) })}
          className="input-width-70"
        />
      </label>
      <label className="hint">
        oct{" "}
        <input
          type="number"
          value={euclid.octave}
          onChange={(e) => onChange({ octave: Number(e.target.value) })}
          className="input-width-60"
        />
      </label>
      <label className="hint" title="How many chord degrees to fire per hit">
        stab{" "}
        <input
          type="number"
          min={1}
          max={16}
          value={euclid.stabNotes}
          onChange={(e) => onChange({ stabNotes: Number(e.target.value) })}
          className="input-width-60"
        />
      </label>
      {typeof chordLen === "number" ? (
        <span className="hint">
          chordLen <span className="mono">{Math.max(1, chordLen)}</span>
        </span>
      ) : null}
    </div>
  );
}

interface MarkovEditorProps {
  markov: MarkovPatternSettings;
  onChange: (next: Partial<MarkovPatternSettings>) => void;
}

export function MarkovEditor({ markov, onChange }: MarkovEditorProps) {
  return (
    <div className="row wrap">
      <label className="hint">
        steps{" "}
        <input
          type="number"
          min={1}
          max={256}
          value={markov.steps}
          onChange={(e) => onChange({ steps: Number(e.target.value) })}
          className="input-width-80"
        />
      </label>
      <label className="hint">
        startDeg{" "}
        <input
          type="number"
          value={markov.startDegree}
          onChange={(e) => onChange({ startDegree: Number(e.target.value) })}
          className="input-width-80"
        />
      </label>
      <label className="hint">
        oct{" "}
        <input
          type="number"
          value={markov.octave}
          onChange={(e) => onChange({ octave: Number(e.target.value) })}
          className="input-width-70"
        />
      </label>
      <label className="hint">
        stab{" "}
        <input
          type="number"
          min={1}
          max={16}
          value={markov.stabNotes}
          onChange={(e) => onChange({ stabNotes: Number(e.target.value) })}
          className="input-width-70"
        />
      </label>
      <label className="hint">
        seed{" "}
        <input
          type="number"
          value={markov.seed}
          onChange={(e) => onChange({ seed: Number(e.target.value) })}
          className="input-width-90"
        />
      </label>
      <span className="hint">matrix editing next</span>
    </div>
  );
}

interface ArpEditorProps {
  mode: ArpMode;
  onChange: (mode: ArpMode) => void;
}

const arpModes: ArpMode[] = ["up", "down", "upDown", "random", "asPlayed"];

export function ArpEditor({ mode, onChange }: ArpEditorProps) {
  return (
    <div className="row wrap">
      <label>
        Mode{" "}
        <select value={mode} onChange={(e) => onChange(e.target.value as ArpMode)}>
          {arpModes.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
      </label>
      <span className="hint">Classic arp (1 note per step)</span>
    </div>
  );
}
