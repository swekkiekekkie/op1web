import { midi } from "../engine/runtime";
import { noteOff, noteOn } from "../midi/messages";
import type { HexHoldMode } from "../store/useStore";
import { useStore } from "../store/useStore";
import type { MidiChannel } from "../types/music";

// 4 physical rows; we include a few extra keys on the upper three rows per request.
// Note: `"` is a physical key on some layouts; this uses the literal character for mapping.
const KEY_ROWS = [
  "1234567890-=",
  "qwertyuiop[]",
  'asdfghjkl;"',
  "zxcvbnm,./",
] as const;
const BOTTOM_Y = KEY_ROWS.length - 1;

type XY = { x: number; y: number };

function buildKeyToXY(): Map<string, XY> {
  const m = new Map<string, XY>();
  for (let y = 0; y < KEY_ROWS.length; y++) {
    const row = KEY_ROWS[y];
    for (let x = 0; x < row.length; x++) {
      const ch = row[x].toLowerCase();
      m.set(ch, { x, y });
      // Convenience alias: if layout contains `"`, also allow `'` (unshifted key on many layouts).
      if (ch === '"') m.set("'", { x, y });
    }
  }
  return m;
}

const KEY_TO_XY = buildKeyToXY();

function clampMidiNote(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(127, Math.floor(n)));
}

function clampVelocity(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(127, Math.floor(v)));
}

export function noteForXY(x: number, y: number): number {
  const s = useStore.getState();
  const root = clampMidiNote(s.hexKeyboard.rootNote);
  const rowStep = Number.isFinite(s.hexKeyboard.rowStep) ? s.hexKeyboard.rowStep : 0;
  // z is bottom-left (x=0,y=3) => root.
  return clampMidiNote(root + x + (BOTTOM_Y - y) * rowStep);
}

type Listener = () => void;

export class HexKeyboardController {
  private keysDown = new Map<string, string>(); // keyId -> noteKey
  private noteDownCounts = new Map<string, number>(); // noteKey -> #physical sources down
  private notesActive = new Map<string, { note: number; channel: MidiChannel }>(); // logical active set (may be play-through suppressed)
  private listeners = new Set<Listener>();

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Current sounding notes (copy). */
  getActiveNotes(): Set<number> {
    const res = new Set<number>();
    for (const v of this.notesActive.values()) res.add(v.note);
    return res;
  }

  allOff(): void {
    if (this.notesActive.size === 0 && this.keysDown.size === 0) return;
    for (const v of this.notesActive.values()) {
      if (this.shouldPlayThrough()) midi.send(noteOff(v.channel, v.note));
    }
    this.notesActive.clear();
    this.keysDown.clear();
    this.noteDownCounts.clear();
    this.notify();
  }

  pressByKeyChar(keyChar: string): void {
    const ch = keyChar.toLowerCase();
    const xy = KEY_TO_XY.get(ch);
    if (!xy) return;
    this.pressKey(`key:${ch}`, noteForXY(xy.x, xy.y), useStore.getState().musical.channel);
  }

  releaseByKeyChar(keyChar: string): void {
    const ch = keyChar.toLowerCase();
    this.releaseKey(`key:${ch}`);
  }

  pressByXY(x: number, y: number, keyId = `xy:${x},${y}`): void {
    this.pressKey(keyId, noteForXY(x, y), useStore.getState().musical.channel);
  }

  releaseByKeyId(keyId: string): void {
    this.releaseKey(keyId);
  }

  pressByMidiNote(note: number, channel: MidiChannel): void {
    const n = clampMidiNote(note);
    this.pressKey(`midi:${channel}:${n}`, n, channel);
  }

  releaseByMidiNote(note: number, channel: MidiChannel): void {
    const n = clampMidiNote(note);
    const keyId = `midi:${channel}:${n}`;
    const nk = this.noteKey(channel, n);
    
    // Check if keyId exists before attempting release
    const keyIdExisted = this.keysDown.has(keyId);
    
    // Try normal release path first
    this.releaseKey(keyId);
    
    // Fallback: if keyId didn't exist in keysDown but note is still active,
    // release it directly. This handles cases where state might be inconsistent
    // (e.g., simultaneous releases, timing issues, or previous errors).
    // Only do fallback if the keyId didn't exist (meaning releaseKey() returned early)
    // and the note is still active, and there are no other sources holding it.
    if (!keyIdExisted && this.notesActive.has(nk) && !this.noteDownCounts.has(nk)) {
      const s = useStore.getState();
      const mode: HexHoldMode = s.input.holdMode;
      if (mode === "off") {
        const prev = this.notesActive.get(nk);
        if (prev && this.shouldPlayThrough()) midi.send(noteOff(prev.channel, prev.note));
        this.notesActive.delete(nk);
        this.notify();
      }
    }
  }

  private noteKey(channel: MidiChannel, note: number): string {
    return `${channel}:${note}`;
  }

  private shouldPlayThrough(): boolean {
    const s = useStore.getState();
    if (!s.input.playThrough) return false;
    if (s.transport.running && s.input.suppressPlayThroughWhenRunning) return false;
    return true;
  }

  private pressKey(keyId: string, note: number, channel: MidiChannel): void {
    if (this.keysDown.has(keyId)) return;
    const nk = this.noteKey(channel, note);
    this.keysDown.set(keyId, nk);
    this.noteDownCounts.set(nk, (this.noteDownCounts.get(nk) ?? 0) + 1);

    const s = useStore.getState();
    const mode: HexHoldMode = s.input.holdMode;
    const velocity = clampVelocity(s.hexKeyboard.velocity);

    if (mode === "off") {
      // Only send noteOn on the first physical press of that note.
      if ((this.noteDownCounts.get(nk) ?? 0) === 1 && !this.notesActive.has(nk)) {
        if (this.shouldPlayThrough()) midi.send(noteOn(channel, note, velocity));
        this.notesActive.set(nk, { note, channel });
        this.notify();
      }
      return;
    }

    if (mode === "toggle") {
      if (this.notesActive.has(nk)) {
        const prev = this.notesActive.get(nk) ?? { note, channel };
        if (this.shouldPlayThrough()) midi.send(noteOff(prev.channel, prev.note));
        this.notesActive.delete(nk);
      } else {
        if (this.shouldPlayThrough()) midi.send(noteOn(channel, note, velocity));
        this.notesActive.set(nk, { note, channel });
      }
      this.notify();
      return;
    }

    // chord (latched-on-keydown only)
    this.resyncChord();
  }

  private releaseKey(keyId: string): void {
    const nk = this.keysDown.get(keyId);
    if (nk === undefined) return;

    this.keysDown.delete(keyId);
    const nextCount = (this.noteDownCounts.get(nk) ?? 0) - 1;
    if (nextCount <= 0) this.noteDownCounts.delete(nk);
    else this.noteDownCounts.set(nk, nextCount);

    const s = useStore.getState();
    const mode: HexHoldMode = s.input.holdMode;
    if (mode === "off") {
      // Only send noteOff when the last physical source releases that note.
      if (!this.noteDownCounts.has(nk) && this.notesActive.has(nk)) {
        const prev = this.notesActive.get(nk);
        if (prev && this.shouldPlayThrough()) midi.send(noteOff(prev.channel, prev.note));
        this.notesActive.delete(nk);
        this.notify();
      }
      return;
    }

    // toggle: keyUp does nothing except debouncing (keysDown tracking).
    // chord: keyUp updates held set, but does not change sounding notes until next keyDown.
  }

  private resyncChord(): void {
    const s = useStore.getState();
    const velocity = clampVelocity(s.hexKeyboard.velocity);

    const desired = new Set<string>();
    for (const nk of this.keysDown.values()) desired.add(nk);

    let changed = false;
    const nextActive = new Map<string, { note: number; channel: MidiChannel }>();

    for (const [nk, prev] of this.notesActive.entries()) {
      if (!desired.has(nk)) {
        if (this.shouldPlayThrough()) midi.send(noteOff(prev.channel, prev.note));
        changed = true;
      }
    }

    for (const nk of desired) {
      const prev = this.notesActive.get(nk);
      if (prev !== undefined) {
        nextActive.set(nk, prev);
        continue;
      }
      const [chStr, noteStr] = nk.split(":");
      const channel = Number(chStr) as MidiChannel;
      const note = Number(noteStr);
      if (this.shouldPlayThrough()) midi.send(noteOn(channel, note, velocity));
      nextActive.set(nk, { note, channel });
      changed = true;
    }

    if (changed) {
      this.notesActive = nextActive;
      this.notify();
    } else {
      // Ensure internal map stays accurate if we had duplicates in desired.
      this.notesActive = nextActive;
    }
  }

  private notify(): void {
    // Optional: keep arp note pool synced to currently sounding notes.
    const s = useStore.getState();
    if (s.hexKeyboard.syncToArp) {
      const notes = [...this.getActiveNotes()].sort((a, b) => a - b);
      s.setNotePool(notes);
    }
    for (const l of this.listeners) l();
  }
}

let singleton: HexKeyboardController | null = null;

/** Global controller instance so other code can press/release programmatically. */
export function getHexKeyboardController(): HexKeyboardController {
  if (!singleton) singleton = new HexKeyboardController();
  return singleton;
}

export function xyForKeyChar(keyChar: string): XY | null {
  const ch = keyChar.toLowerCase();
  return KEY_TO_XY.get(ch) ?? null;
}

export function listHexKeys(): Array<{ keyChar: string; x: number; y: number }> {
  const res: Array<{ keyChar: string; x: number; y: number }> = [];
  for (let y = 0; y < KEY_ROWS.length; y++) {
    const row = KEY_ROWS[y];
    for (let x = 0; x < row.length; x++) {
      res.push({ keyChar: row[x], x, y });
    }
  }
  return res;
}

