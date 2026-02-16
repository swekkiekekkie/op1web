import { useEffect, useMemo } from "react";
import { getHexKeyboardController, xyForKeyChar } from "../hex/HexKeyboardController";
import { getPianoController } from "../input/getPianoController";
import { getGuitarController } from "../input/getGuitarController";
import { useStore } from "../store/useStore";

function isTypingTarget(t: EventTarget | null): boolean {
  if (!t) return false;
  if (!(t instanceof HTMLElement)) return false;
  const tag = t.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  return t.isContentEditable;
}

function normalizeKeyChar(key: string): string | null {
  if (!key) return null;
  if (key.length !== 1) return null;
  return key.toLowerCase();
}

function whiteStep(note: number): number {
  const pc = ((note % 12) + 12) % 12;
  // White keys: ... E->F and B->C are semitone steps; the rest are whole tones.
  if (pc === 4 || pc === 11) return 1;
  return 2;
}

function buildPianoKeyMap(): Map<string, number> {
  const m = new Map<string, number>();
  const base = 72; // C5 (MIDI)

  // White keys
  const upperWhite = "qwertyuiop[]";
  const lowerWhite = "zxcvbnm,./";

  let n = base;
  for (const ch of upperWhite) {
    m.set(ch, n);
    n += whiteStep(n);
  }

  n = base - 12;
  for (const ch of lowerWhite) {
    m.set(ch, n);
    n += whiteStep(n);
  }

  // Black keys for upper row: 23, 567, 90
  m.set("2", base + 1); // C#5
  m.set("3", base + 3); // D#5
  m.set("5", base + 6); // F#5
  m.set("6", base + 8); // G#5
  m.set("7", base + 10); // A#5
  m.set("9", base + 13); // C#6
  m.set("0", base + 15); // D#6

  // Black keys for lower row: sd ghj l;
  m.set("s", base - 12 + 1); // C#4
  m.set("d", base - 12 + 3); // D#4
  m.set("g", base - 12 + 6); // F#4
  m.set("h", base - 12 + 8); // G#4
  m.set("j", base - 12 + 10); // A#4
  m.set("l", base - 12 + 13); // C#5
  m.set(";", base - 12 + 15); // D#5

  return m;
}

export function KeyboardInputRouter() {
  const destination = useStore((s) => s.input.keyboardDestination);
  const holdMode = useStore((s) => s.input.holdMode);
  const channel = useStore((s) => s.musical.channel);
  const rowStep = useStore((s) => s.hexKeyboard.rowStep);
  const rootNote = useStore((s) => s.hexKeyboard.rootNote);
  const velocity = useStore((s) => s.hexKeyboard.velocity);

  const pianoMap = useMemo(() => buildPianoKeyMap(), []);

  // Global safety reset: ensure hidden representations don't accumulate stuck notes across remaps.
  useEffect(() => {
    getHexKeyboardController().allOff();
    getPianoController().allOff();
    getGuitarController().allOff();
  }, [destination, holdMode, channel, rowStep, rootNote, velocity]);

  useEffect(() => {
    const hex = getHexKeyboardController();
    const piano = getPianoController();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (isTypingTarget(e.target)) return;
      const k = normalizeKeyChar(e.key);
      if (!k) return;

      if (destination === "hex") {
        if (!xyForKeyChar(k)) return;
        e.preventDefault();
        hex.pressByKeyChar(k);
        return;
      }

      if (destination === "piano") {
        const note = pianoMap.get(k);
        if (note === undefined) return;
        e.preventDefault();
        piano.press(`kbd:${k}`, note, 100);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target)) return;
      const k = normalizeKeyChar(e.key);
      if (!k) return;

      if (destination === "hex") {
        if (!xyForKeyChar(k)) return;
        e.preventDefault();
        hex.releaseByKeyChar(k);
        return;
      }

      if (destination === "piano") {
        const note = pianoMap.get(k);
        if (note === undefined) return;
        e.preventDefault();
        piano.release(`kbd:${k}`);
      }
    };

    if (destination === "off") return;

    window.addEventListener("keydown", onKeyDown, { passive: false });
    window.addEventListener("keyup", onKeyUp, { passive: false });
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [destination, pianoMap]);

  return null;
}

