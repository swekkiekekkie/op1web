import type { MidiBytes } from "../midi/messages";

export interface MidiSender {
  send(bytes: MidiBytes, timeMs?: number): void;
}

