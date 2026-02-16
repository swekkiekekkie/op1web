import { midi, audio } from "../engine/runtime";
import { noteOff, noteOn } from "../midi/messages";
import type { HexHoldMode } from "../store/useStore";
import { useStore } from "../store/useStore";
import type { MidiChannel } from "../types/music";

type Listener = () => void;

function clampMidiNote(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(127, Math.floor(n)));
}

function clampVelocity(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(127, Math.floor(v)));
}

function noteKey(channel: MidiChannel, note: number): string {
  return `${channel}:${note}`;
}

export class NoteHoldController {
  private keysDown = new Map<string, string>(); // keyId -> noteKey
  private noteDownCounts = new Map<string, number>(); // noteKey -> #physical sources down
  private notesActive = new Map<string, { note: number; channel: MidiChannel }>(); // sounding notes
  private listeners = new Set<Listener>();
  private opts?: { syncToNotePool?: boolean };

  constructor(opts?: { syncToNotePool?: boolean }) {
    this.opts = opts;
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  getActiveNotes(): Set<number> {
    const res = new Set<number>();
    for (const v of this.notesActive.values()) res.add(v.note);
    return res;
  }

  allOff(): void {
    if (this.notesActive.size === 0 && this.keysDown.size === 0) return;
    for (const v of this.notesActive.values()) this.sendNoteOff(v.channel, v.note);
    this.notesActive.clear();
    this.keysDown.clear();
    this.noteDownCounts.clear();
    this.notify();
  }

  press(keyId: string, note: number, velocity = 100): void {
    const s = useStore.getState();
    const channel = s.musical.channel as MidiChannel;
    this.pressWithChannel(keyId, note, channel, velocity);
  }

  pressWithChannel(keyId: string, note: number, channel: MidiChannel, velocity = 100): void {
    if (this.keysDown.has(keyId)) return;
    const n = clampMidiNote(note);
    const v = clampVelocity(velocity);
    const nk = noteKey(channel, n);

    this.keysDown.set(keyId, nk);
    this.noteDownCounts.set(nk, (this.noteDownCounts.get(nk) ?? 0) + 1);

    const mode: HexHoldMode = useStore.getState().input.holdMode;
    if (mode === "off") {
      // Only send noteOn on the first physical press of that note.
      if ((this.noteDownCounts.get(nk) ?? 0) === 1 && !this.notesActive.has(nk)) {
        this.sendNoteOn(channel, n, v);
        this.notesActive.set(nk, { note: n, channel });
        this.notify();
      }
      return;
    }

    if (mode === "toggle") {
      if (this.notesActive.has(nk)) {
        const prev = this.notesActive.get(nk) ?? { note: n, channel };
        this.sendNoteOff(prev.channel, prev.note);
        this.notesActive.delete(nk);
      } else {
        this.sendNoteOn(channel, n, v);
        this.notesActive.set(nk, { note: n, channel });
      }
      this.notify();
      return;
    }

    // chord (latched-on-keydown only)
    this.resyncChord(v);
  }

  release(keyId: string): void {
    const nk = this.keysDown.get(keyId);
    if (nk === undefined) return;

    this.keysDown.delete(keyId);
    const nextCount = (this.noteDownCounts.get(nk) ?? 0) - 1;
    if (nextCount <= 0) this.noteDownCounts.delete(nk);
    else this.noteDownCounts.set(nk, nextCount);

    const mode: HexHoldMode = useStore.getState().input.holdMode;
    if (mode === "off") {
      // Only send noteOff when the last physical source releases that note.
      if (!this.noteDownCounts.has(nk) && this.notesActive.has(nk)) {
        const prev = this.notesActive.get(nk);
        if (prev) this.sendNoteOff(prev.channel, prev.note);
        this.notesActive.delete(nk);
        this.notify();
      }
      return;
    }

    // toggle: keyUp does nothing except debouncing (keysDown tracking).
    // chord: keyUp updates held set, but does not change sounding notes until next keyDown.
  }

  private shouldPlayThrough(): boolean {
    const s = useStore.getState();
    if (!s.input.playThrough) return false;
    if (s.transport.running && s.input.suppressPlayThroughWhenRunning) return false;
    return true;
  }

  private sendNoteOn(channel: MidiChannel, note: number, velocity: number): void {
    if (!this.shouldPlayThrough()) return;
    const bytes = noteOn(channel, note, velocity);
    const mode = useStore.getState().output.mode;
    if (mode === "midi" || mode === "both") midi.send(bytes);
    if (mode === "audio" || mode === "both") audio.send(bytes);
  }

  private sendNoteOff(channel: MidiChannel, note: number): void {
    if (!this.shouldPlayThrough()) return;
    const bytes = noteOff(channel, note);
    const mode = useStore.getState().output.mode;
    if (mode === "midi" || mode === "both") midi.send(bytes);
    if (mode === "audio" || mode === "both") audio.send(bytes);
  }

  private resyncChord(velocity: number): void {
    const desired = new Set<string>();
    for (const nk of this.keysDown.values()) desired.add(nk);

    let changed = false;
    const nextActive = new Map<string, { note: number; channel: MidiChannel }>();

    for (const [nk, prev] of this.notesActive.entries()) {
      if (!desired.has(nk)) {
        this.sendNoteOff(prev.channel, prev.note);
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
      this.sendNoteOn(channel, note, velocity);
      nextActive.set(nk, { note, channel });
      changed = true;
    }

    this.notesActive = nextActive;
    if (changed) this.notify();
  }

  private notify(): void {
    if (this.opts?.syncToNotePool ?? true) {
      const notes = [...this.getActiveNotes()].sort((a, b) => a - b);
      useStore.getState().setNotePool(notes);
    }
    for (const l of this.listeners) l();
  }
}

