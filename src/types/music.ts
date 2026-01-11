export type MidiChannel =
  | 1
  | 2
  | 3
  | 4
  | 5
  | 6
  | 7
  | 8
  | 9
  | 10
  | 11
  | 12
  | 13
  | 14
  | 15
  | 16;

export type Tick = number; // integer

export type ClockMode = "internal" | "external";

export interface TransportState {
  running: boolean;
  tick: Tick;
  bpm: number;
  clockMode: ClockMode;
  ppq: 96;
}

export interface StepContext {
  stepIndex: number;
  stepTick: Tick;
  stepTicks: number;
  transport: TransportState;
  rngSeed: number;
}

export interface NoteEvent {
  type: "noteOn" | "noteOff";
  tick: Tick;
  channel: MidiChannel;
  note: number; // 0-127
  velocity: number; // 0-127 (0 ok for noteOff)
}

export type ArpMode = "up" | "down" | "upDown" | "random" | "asPlayed";
export type ArpRate = "1/16" | "1/8" | "1/8T" | "1/32";

export interface MusicalSettings {
  channel: MidiChannel;
}

export interface ArpSettings {
  mode: ArpMode;
  rate: ArpRate;
  gate: number; // 0..1
  swing: number; // 0..0.5
}

