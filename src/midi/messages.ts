import type { MidiChannel } from "../types/music";

export type MidiBytes = number[];

export function clamp7bit(n: number): number {
  if (Number.isNaN(n)) return 0;
  return Math.max(0, Math.min(127, Math.floor(n)));
}

export function statusForNoteOn(ch: MidiChannel): number {
  return 0x90 + (ch - 1);
}

export function statusForNoteOff(ch: MidiChannel): number {
  return 0x80 + (ch - 1);
}

export function statusForCC(ch: MidiChannel): number {
  return 0xb0 + (ch - 1);
}

export function noteOn(
  ch: MidiChannel,
  note: number,
  velocity: number,
): MidiBytes {
  return [statusForNoteOn(ch), clamp7bit(note), clamp7bit(velocity)];
}

export function noteOff(
  ch: MidiChannel,
  note: number,
  velocity = 0,
): MidiBytes {
  return [statusForNoteOff(ch), clamp7bit(note), clamp7bit(velocity)];
}

export function allNotesOff(ch: MidiChannel): MidiBytes {
  // CC 123 value 0
  return [statusForCC(ch), 123, 0];
}

