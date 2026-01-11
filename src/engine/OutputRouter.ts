import type { MidiBytes } from "../midi/messages";
import type { MidiSender } from "../scheduler/MidiSender";
import type { MidiManager } from "../midi/MidiManager";
import type { AudioSynth } from "../audio/AudioSynth";

export type OutputMode = "midi" | "audio" | "both";

export class OutputRouter implements MidiSender {
  private readonly deps: {
    midi: MidiManager;
    audio: AudioSynth;
    getOutputMode: () => OutputMode;
  };

  constructor(deps: { midi: MidiManager; audio: AudioSynth; getOutputMode: () => OutputMode }) {
    this.deps = deps;
  }

  send(bytes: MidiBytes, timeMs?: number): void {
    const mode = this.deps.getOutputMode();
    if (mode === "midi" || mode === "both") this.deps.midi.send(bytes, timeMs);
    if (mode === "audio" || mode === "both") this.deps.audio.send(bytes, timeMs);
  }
}

