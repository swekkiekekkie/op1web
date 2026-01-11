import type { ReactNode } from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

type AddSide = "start" | "end";
type Direction = "row" | "column";

export interface AddChoice<T extends string> {
  id: T;
  label: string;
}

export interface AddableItem<T extends string> {
  id: string;
  type: T;
}

interface AddableSplitRowProps<T extends string> {
  items?: AddableItem<T>[];
  defaultItems?: AddableItem<T>[];
  choices: AddChoice<T>[];
  renderItem: (item: AddableItem<T>) => ReactNode;
  onItemsChange?: (items: AddableItem<T>[]) => void;
  minItemWidth?: number;
  maxItems?: number;
  direction?: Direction;
  allowReorder?: boolean;
}

function makeId(prefix: string) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(16).slice(2)}`;
}

export function AddableSplitRow<T extends string>({
  items,
  defaultItems = [],
  choices,
  renderItem,
  onItemsChange,
  minItemWidth = 260,
  maxItems,
  direction = "row",
  allowReorder = true,
}: AddableSplitRowProps<T>) {
  const [internalItems, setInternalItems] = useState<AddableItem<T>[]>(defaultItems);
  const currentItems = items ?? internalItems;
  const setItems = (next: AddableItem<T>[]) => {
    if (!items) setInternalItems(next);
    onItemsChange?.(next);
  };

  const containerRef = useRef<HTMLDivElement | null>(null);
  const itemRefs = useRef(new Map<string, HTMLDivElement>());
  const [edgeHover, setEdgeHover] = useState<AddSide | null>(null);
  const [menu, setMenu] = useState<{ index: number; side: AddSide } | null>(null);
  const [dragState, setDragState] = useState<{
    id: string;
    startIndex: number;
    dropIndex: number;
    pointerStart: number;
    pointerPos: number;
    size: number;
  } | null>(null);

  const isRow = direction === "row";
  const canAdd = maxItems === undefined || currentItems.length < maxItems;
  const canReorder = allowReorder && currentItems.length > 1;
  const dragAxis = isRow ? "x" : "y";

  useEffect(() => {
    if (!menu) return;
    const onClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (target.closest(".addable-menu")) return;
      setMenu(null);
    };
    window.addEventListener("mousedown", onClick);
    return () => window.removeEventListener("mousedown", onClick);
  }, [menu]);

  const addAt = (index: number, side: AddSide, choiceId: T) => {
    if (!canAdd) return;
    const next = [...currentItems];
    const insertAt = side === "start" ? index : index + 1;
    next.splice(insertAt, 0, { id: makeId("pane"), type: choiceId });
    setItems(next);
    setMenu(null);
  };

  const menuStyle = useMemo(() => {
    if (!menu) return undefined;
    return { ["--menu-side" as any]: menu.side };
  }, [menu]);

  const clearEdgeHover = () => setEdgeHover(null);

  const updateDropIndex = useCallback(
    (pointerPos: number, draggingId: string) => {
      const others = currentItems.filter((it) => it.id !== draggingId);
      let target = 0;
      for (const item of others) {
        const el = itemRefs.current.get(item.id);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        const mid = isRow ? rect.left + rect.width / 2 : rect.top + rect.height / 2;
        if (pointerPos < mid) break;
        target += 1;
      }
      setDragState((prev) => (prev ? { ...prev, dropIndex: target, pointerPos } : prev));
    },
    [currentItems, isRow],
  );

  const onPointerDown = useCallback(
    (evt: React.PointerEvent, itemId: string, index: number) => {
      if (!canReorder) return;
      if (evt.button !== 0) return;
      const target = evt.target as HTMLElement | null;
      if (
        target?.closest(".addable-plus") ||
        target?.closest(".addable-menu") ||
        target?.closest("button, input, select, textarea, a")
      ) {
        return;
      }

      const el = itemRefs.current.get(itemId);
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const pointerStart = dragAxis === "x" ? evt.clientX : evt.clientY;
      const size = dragAxis === "x" ? rect.width : rect.height;

      setDragState({
        id: itemId,
        startIndex: index,
        dropIndex: index,
        pointerStart,
        pointerPos: pointerStart,
        size,
      });

      const onMove = (e: PointerEvent) => {
        const pos = dragAxis === "x" ? e.clientX : e.clientY;
        updateDropIndex(pos, itemId);
      };
      const onUp = () => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        setDragState((prev) => {
          if (!prev) return null;
          const from = prev.startIndex;
          const to = prev.dropIndex;
          if (from !== to) {
            const next = currentItems.filter((it) => it.id !== prev.id);
            next.splice(to, 0, currentItems[from]);
            setItems(next);
          }
          return null;
        });
      };
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
    },
    [canReorder, currentItems, dragAxis, setItems, updateDropIndex],
  );

  if (currentItems.length === 0) {
    return (
      <div className={`addable-row addable-row--empty addable-row--${direction}`}>
        <div className="addable-empty">
          <span className="hint">No items</span>
          <div className="addable-menu addable-menu--center">
            {choices.map((c) => (
              <button key={c.id} onClick={() => addAt(0, "end", c.id)} disabled={!canAdd}>
                + {c.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={`addable-row addable-row--${direction}`}
      style={{ ["--min-item" as any]: `${minItemWidth}px` }}
      data-edge-hover={edgeHover ?? undefined}
      onMouseLeave={clearEdgeHover}
    >
      {currentItems.map((item, index) => {
        const isFirst = index === 0;
        const isLast = index === currentItems.length - 1;
        const showMenu = menu?.index === index && canAdd;
        const dragStartIndex = dragState?.startIndex ?? -1;
        const dragDropIndex = dragState?.dropIndex ?? -1;
        const isDragging = dragState?.id === item.id;
        let shift = 0;
        if (dragState) {
          if (dragStartIndex < dragDropIndex && index > dragStartIndex && index <= dragDropIndex) {
            shift = -dragState.size;
          }
          if (dragStartIndex > dragDropIndex && index >= dragDropIndex && index < dragStartIndex) {
            shift = dragState.size;
          }
          if (isDragging) {
            shift = dragState.pointerPos - dragState.pointerStart;
          }
        }

        if (!dragState && edgeHover) {
          const edgeShift = edgeHover === "start" ? 6 : -6;
          shift += edgeShift;
        }

        const transform = isRow ? `translateX(${shift}px)` : `translateY(${shift}px)`;
        return (
          <div
            key={item.id}
            className="addable-item"
            data-dragging={isDragging ? "true" : undefined}
            style={{ transform }}
            ref={(el) => {
              if (!el) {
                itemRefs.current.delete(item.id);
                return;
              }
              itemRefs.current.set(item.id, el);
            }}
            onPointerDown={(evt) => onPointerDown(evt, item.id, index)}
          >
            {isFirst && canAdd ? (
              <div
                className="addable-hover-zone addable-hover-zone--start"
                onMouseEnter={() => setEdgeHover("start")}
              >
                <button
                  className="addable-plus"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMenu({ index, side: "start" });
                  }}
                  aria-label="Add to start"
                >
                  +
                </button>
              </div>
            ) : null}
            {isLast && canAdd ? (
              <div
                className="addable-hover-zone addable-hover-zone--end"
                onMouseEnter={() => setEdgeHover("end")}
              >
                <button
                  className="addable-plus"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMenu({ index, side: "end" });
                  }}
                  aria-label="Add to end"
                >
                  +
                </button>
              </div>
            ) : null}
            <div className="addable-item__content">{renderItem(item)}</div>
            {showMenu ? (
              <div
                className={`addable-menu addable-menu--${menu?.side ?? "end"}`}
                style={menuStyle}
              >
                {choices.map((c) => (
                  <button key={c.id} onClick={() => addAt(index, menu?.side ?? "end", c.id)}>
                    + {c.label}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
