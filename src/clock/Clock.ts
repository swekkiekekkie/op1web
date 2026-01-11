import type { Tick, TransportState } from "../types/music";

export interface Clock {
  getTransport(): TransportState;

  start(nowMs?: number): void;
  stop(nowMs?: number): void;
  setBpm(bpm: number): void;

  tickAtTime(timeMs: number): Tick;
  timeAtTick(tick: Tick): number;
}

