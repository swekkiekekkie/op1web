import type { PointerEvent as ReactPointerEvent, ReactNode } from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

type SplitDirection = "horizontal" | "vertical";

interface SplitPaneProps {
  primary: ReactNode;
  secondary: ReactNode;
  direction?: SplitDirection;
  defaultRatio?: number;
  minSize?: number;
  className?: string;
}

type PaneMetrics = {
  pad: number;
  scale: number;
};

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function computeMetrics(size: number): PaneMetrics {
  const pad = clamp(size * 0.045, 10, 24);
  const scale = clamp(size / 540, 0.9, 1);
  return { pad, scale };
}

export function SplitPane({
  primary,
  secondary,
  direction = "horizontal",
  defaultRatio = 0.5,
  minSize = 240,
  className,
}: SplitPaneProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [ratio, setRatio] = useState(clamp(defaultRatio, 0.1, 0.9));
  const [containerSize, setContainerSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const { width, height } = entry.contentRect;
      setContainerSize({ width, height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const isHorizontal = direction === "horizontal";
  const total = isHorizontal ? containerSize.width : containerSize.height;

  const minRatio = total > 0 ? minSize / total : 0.1;
  const maxRatio = total > 0 ? 1 - minSize / total : 0.9;
  const safeRatio = clamp(ratio, minRatio, maxRatio);

  useEffect(() => {
    if (safeRatio !== ratio) setRatio(safeRatio);
  }, [safeRatio, ratio]);

  const onPointerDown = useCallback(
    (evt: ReactPointerEvent) => {
      const el = containerRef.current;
      if (!el) return;
      const start = isHorizontal ? evt.clientX : evt.clientY;
      const startRatio = safeRatio;
      const rect = el.getBoundingClientRect();
      const size = isHorizontal ? rect.width : rect.height;

      const move = (e: PointerEvent) => {
        const delta = (isHorizontal ? e.clientX : e.clientY) - start;
        const next = clamp(startRatio + delta / size, minRatio, maxRatio);
        setRatio(next);
      };
      const up = () => {
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
      };
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
    },
    [isHorizontal, minRatio, maxRatio, safeRatio],
  );

  const primaryMetrics = useMemo(() => {
    const size = isHorizontal ? containerSize.width * safeRatio : containerSize.height * safeRatio;
    return computeMetrics(size);
  }, [containerSize.height, containerSize.width, isHorizontal, safeRatio]);

  const secondaryMetrics = useMemo(() => {
    const size = isHorizontal
      ? containerSize.width * (1 - safeRatio)
      : containerSize.height * (1 - safeRatio);
    return computeMetrics(size);
  }, [containerSize.height, containerSize.width, isHorizontal, safeRatio]);

  return (
    <div
      ref={containerRef}
      className={`split-pane split-pane--${direction}${className ? ` ${className}` : ""}`}
    >
      <div
        className="split-pane__pane"
        style={{
          ["--pane-pad" as any]: `${primaryMetrics.pad}px`,
          ["--pane-scale" as any]: primaryMetrics.scale.toFixed(3),
          flexBasis: `${safeRatio * 100}%`,
        }}
      >
        <div className="split-pane__inner">{primary}</div>
      </div>
      <div className="split-pane__divider" onPointerDown={onPointerDown} role="separator" />
      <div
        className="split-pane__pane"
        style={{
          ["--pane-pad" as any]: `${secondaryMetrics.pad}px`,
          ["--pane-scale" as any]: secondaryMetrics.scale.toFixed(3),
          flexBasis: `${(1 - safeRatio) * 100}%`,
        }}
      >
        <div className="split-pane__inner">{secondary}</div>
      </div>
    </div>
  );
}
