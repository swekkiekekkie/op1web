import { useEffect } from "react";

function isTypingTarget(t: EventTarget | null): boolean {
  if (!t) return false;
  if (!(t instanceof HTMLElement)) return false;
  const tag = t.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  return t.isContentEditable;
}

export function useHotkeys(handlers: {
  onSaveChord?: () => void;
}) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (isTypingTarget(e.target)) return;

      // Save chord: Enter OR RightShift
      if (e.key === "Enter" || e.code === "ShiftRight") {
        e.preventDefault();
        handlers.onSaveChord?.();
      }
    };
    window.addEventListener("keydown", onKeyDown, { passive: false });
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handlers]);
}

