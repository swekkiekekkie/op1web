import { MidiManager } from "../midi/MidiManager";
import { bindStoreEffects, useStore } from "../store/useStore";
import { EngineOrchestrator } from "./EngineOrchestrator";
import { AudioSynth } from "../audio/AudioSynth";

export const midi = new MidiManager();
export const audio = new AudioSynth();

let engine: EngineOrchestrator | null = null;

export function initEngine(): EngineOrchestrator {
  if (engine) return engine;
  engine = new EngineOrchestrator({
    midi,
    getState: useStore.getState,
    subscribe: useStore.subscribe,
  });

  bindStoreEffects({
    requestMidiAccess: async () => midi.requestAccess(),
    panic: () => engine?.panic(),
    nudgeTransportClock: (steps) => engine?.nudgeTransportClockSteps(steps),
  });

  return engine;
}

export function disposeEngine(): void {
  engine?.dispose();
  engine = null;
}
