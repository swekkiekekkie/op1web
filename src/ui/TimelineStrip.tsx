import { useEffect, useMemo, useRef, useState } from "react";
import type { HTMLAttributes, ReactNode } from "react";

type IdGetter<T> = (item: T) => string;
type LengthGetter<T> = (item: T) => number;

interface TimelineStripProps<T> {
  ariaLabel: string;
  items: T[];
  getId: IdGetter<T>;
  getLengthSteps: LengthGetter<T>;
  playheadStepOffset?: number;
  totalSteps?: number;
  showRuler?: boolean;
  stepWidth?: number;
  snapToGrid?: boolean;
  emptyContent?: ReactNode;
  onReorder?: (from: number, to: number) => void;
  onSelect?: (item: T) => void;
  isSelected?: (item: T, idx: number) => boolean;
  isPlaying?: (item: T, idx: number) => boolean;
  blockClassName?: (item: T, idx: number) => string | undefined;
  renderTitle?: (item: T, idx: number) => ReactNode;
  renderSummary?: (item: T, idx: number) => ReactNode;
  containerProps?: HTMLAttributes<HTMLDivElement>;
}

interface DragState {
  index: number;
  pointerId: number;
  pointerOffsetSteps: number;
  startStep: number;
  currentStep: number;
}

export function TimelineStrip<T>(props: TimelineStripProps<T>) {
  const {
    ariaLabel,
    items,
    getId,
    getLengthSteps,
    playheadStepOffset,
    totalSteps,
    showRuler = true,
    stepWidth = 12,
    snapToGrid = true,
    emptyContent,
    onReorder,
    onSelect,
    isSelected,
    isPlaying,
    blockClassName,
    renderTitle,
    renderSummary,
    containerProps,
  } = props;
  const stageRef = useRef<HTMLDivElement>(null);
  const [dragState, setDragState] = useState<DragState | null>(null);
  const dragEnabled = typeof onReorder === "function";
  const outerClassName = ["timeline-strip", containerProps?.className].filter(Boolean).join(" ");
  const lengths = useMemo(() => items.map((item) => Math.max(1, Math.floor(getLengthSteps(item)))), [items, getLengthSteps]);
  const resolvedTotalSteps = useMemo(() => {
    if (typeof totalSteps === "number") return Math.max(0, Math.floor(totalSteps));
    return lengths.reduce((sum, len) => sum + len, 0);
  }, [lengths, totalSteps]);
  const contentWidth = `${Math.max(1, resolvedTotalSteps) * stepWidth}px`;
  const majorStep = 4;
  const labelStep = 16;
  const rulerLabels = useMemo(() => {
    if (!showRuler || resolvedTotalSteps <= 0) return [];
    const total = Math.floor(resolvedTotalSteps / labelStep) + 1;
    return Array.from({ length: total }, (_, i) => i * labelStep);
  }, [showRuler, resolvedTotalSteps, labelStep]);
  const starts = useMemo(() => {
    const acc: number[] = [];
    let pos = 0;
    for (const len of lengths) {
      acc.push(pos);
      pos += len;
    }
    return acc;
  }, [lengths]);
  const indexById = useMemo(() => {
    const map = new Map<string, number>();
    items.forEach((item, idx) => map.set(getId(item), idx));
    return map;
  }, [items, getId]);

  const preview = useMemo(() => {
    if (!dragState) return { order: items, targetIndex: -1 };
    const { index, currentStep } = dragState;
    const draggedLen = lengths[index] ?? 1;
    const baseStart = starts[index] ?? 0;
    let targetIndex = index;
    if (currentStep > baseStart) {
      for (let i = index + 1; i < items.length; i++) {
        if (currentStep >= (starts[i] ?? 0) && draggedLen >= (lengths[i] ?? 1)) {
          targetIndex = i;
        } else {
          break;
        }
      }
    } else if (currentStep < baseStart) {
      for (let i = index - 1; i >= 0; i--) {
        if (currentStep <= (starts[i] ?? 0) && draggedLen >= (lengths[i] ?? 1)) {
          targetIndex = i;
        } else {
          break;
        }
      }
    }
    const order = items.slice();
    const [dragged] = order.splice(index, 1);
    order.splice(targetIndex, 0, dragged);
    return { order, targetIndex };
  }, [dragState, items, lengths, starts]);

  useEffect(() => {
    if (!dragState) return;
    const move = (event: PointerEvent) => {
      if (event.pointerId !== dragState.pointerId) return;
      const rect = stageRef.current?.getBoundingClientRect();
      if (!rect) return;
      const stepRaw = (event.clientX - rect.left) / stepWidth - dragState.pointerOffsetSteps;
      const step = snapToGrid ? Math.round(stepRaw) : stepRaw;
      const clamped = Math.max(0, Math.min(step, Math.max(0, resolvedTotalSteps - (lengths[dragState.index] ?? 1))));
      setDragState((prev) => (prev ? { ...prev, currentStep: clamped } : prev));
    };
    const up = (event: PointerEvent) => {
      if (event.pointerId !== dragState.pointerId) return;
      setDragState((prev) => {
        if (!prev) return prev;
        if (dragEnabled && preview.targetIndex >= 0 && preview.targetIndex !== prev.index) {
          onReorder?.(prev.index, preview.targetIndex);
        }
        return null;
      });
    };
    const cancel = (event: PointerEvent) => {
      if (event.pointerId !== dragState.pointerId) return;
      setDragState(null);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
    };
  }, [dragState, dragEnabled, lengths, onReorder, preview.targetIndex, resolvedTotalSteps, snapToGrid, stepWidth]);

  return (
    <div {...containerProps} className={outerClassName} aria-label={ariaLabel}>
      <div
        className="timeline-strip__stage"
        ref={stageRef}
        onContextMenu={(event) => {
          if (!dragState) return;
          event.preventDefault();
          setDragState(null);
        }}
      >
        {showRuler ? (
          <div
            className="timeline-ruler"
            aria-hidden
            style={{
              ["--step-width" as string]: `${stepWidth}px`,
              ["--major-step" as string]: `${stepWidth * majorStep}px`,
            }}
          >
            <div className="timeline-ruler__track" style={{ width: contentWidth }}>
              {rulerLabels.map((step) => (
                <span
                  key={`label_${step}`}
                  className="timeline-ruler__label"
                  style={{ left: `${step * stepWidth}px` }}
                >
                  {step}
                </span>
              ))}
            </div>
          </div>
        ) : null}

        <div className={`timeline-track${dragState ? " timeline-track--dragging" : ""}`} style={{ width: contentWidth }}>
          {items.length === 0 ? (
            emptyContent ?? <span className="hint">(empty)</span>
          ) : (
            (dragState ? preview.order : items).map((item, idx) => {
              const originalIdx = indexById.get(getId(item)) ?? idx;
              const active = isPlaying ? isPlaying(item, originalIdx) : false;
              const selected = isSelected ? isSelected(item, originalIdx) : false;
              const extraClass = blockClassName ? blockClassName(item, idx) : "";
              const dragging = dragState ? originalIdx === dragState.index : false;
              const className = [
                "timeline-block",
                active ? "active" : "",
                selected ? "selected" : "",
                dragging ? "dragging" : "",
                extraClass ?? "",
              ]
                .filter(Boolean)
                .join(" ");
              return (
                <div
                  key={getId(item)}
                  className={className}
                  draggable={false}
                  style={{ width: `${Math.max(1, Math.floor(getLengthSteps(item))) * stepWidth}px` }}
                  onClick={() => onSelect?.(item)}
                  onPointerDown={(event) => {
                    if (!dragEnabled || event.button !== 0) return;
                    if (!stageRef.current) return;
                    const target = event.target as HTMLElement | null;
                    if (target && target.closest("input, button, select, textarea")) return;
                    const rect = stageRef.current.getBoundingClientRect();
                    const itemStart = starts[originalIdx] ?? 0;
                    const pointerOffsetSteps = (event.clientX - rect.left) / stepWidth - itemStart;
                    setDragState({
                      index: originalIdx,
                      pointerId: event.pointerId,
                      pointerOffsetSteps,
                      startStep: itemStart,
                      currentStep: itemStart,
                    });
                  }}
                >
                  {renderTitle ? <div className="timeline-block__title">{renderTitle(item, idx)}</div> : null}
                  {renderSummary ? <div className="timeline-block__summary">{renderSummary(item, idx)}</div> : null}
                </div>
              );
            })
          )}
        </div>

        {typeof playheadStepOffset === "number" ? (
          <div className="timeline-playhead timeline-playhead--full" style={{ left: `${playheadStepOffset * stepWidth}px` }} />
        ) : null}
      </div>
    </div>
  );
}
