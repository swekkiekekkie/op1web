---
name: MIDIArpMVP
overview: Migrate the single-file WebMIDI PoC to a Vite+React+TypeScript app with a Zustand store, then implement internal PPQ-based clock + lookahead scheduler + simple arp engine over a fixed note pool, with correct NoteOn/Off tracking and a basic control UI.
todos:
  - id: migrate-vite-react-ts
    content: Initialize Vite + React + TypeScript project in repo root; replace the single-file PoC with `src`-based app and keep WebMIDI permission prompt working.
    status: in_progress
  - id: zustand-store
    content: Add Zustand store with transport, MIDI selection, arp settings, and fixed note pool; add derived selector for `stepTicks` from `rate`.
    status: pending
    dependencies:
      - migrate-vite-react-ts
  - id: midi-manager
    content: Implement `MidiManager` + MIDI message helpers (note on/off, CC123 all notes off) with timestamped `output.send()` and hot-plug state updates.
    status: pending
    dependencies:
      - migrate-vite-react-ts
  - id: internal-clock
    content: Implement `InternalClock` (PPQ=96) with `tickAtTime()` and `timeAtTick()` APIs suitable for scheduling.
    status: pending
    dependencies:
      - migrate-vite-react-ts
  - id: arp-engine
    content: Implement `ArpEngine` that arpeggiates a fixed note pool per step with modes, gate, swing; use `ActiveNoteRegistry` for stuck-note prevention.
    status: pending
    dependencies:
      - zustand-store
  - id: lookahead-scheduler
    content: Implement `LookaheadScheduler` (25ms interval, 150ms ahead) that schedules step events via clock -> timestamped MIDI sends; resets correctly on start/stop/settings changes.
    status: pending
    dependencies:
      - midi-manager
      - internal-clock
      - arp-engine
  - id: ui-panels
    content: Build React UI panels (MIDI, Transport, Arp, NotePool) wired to store actions; create engine orchestrator that subscribes to store without recreating on each render.
    status: pending
    dependencies:
      - lookahead-scheduler
      - zustand-store
  - id: safety-polish
    content: Add Panic button, stop behavior (All Notes Off + tracked offs), and safe handling for output change/stop/unload.
    status: pending
    dependencies:
      - ui-panels
---

# MVP: Internal-clock Arp over Fixed Note Pool

## Scope (this milestone)

- **Deliverable**: A web app that can select a MIDI output (OP-1), run an **internal clock** (PPQ=96), and **schedule** timestamped NoteOn/NoteOff events (lookahead) to arpeggiate a **user-defined fixed note pool**.
- **UI**: MIDI output selection, start/stop, BPM, rate (step division), arp mode, gate, swing, channel, panic (All Notes Off), and note pool editor.
- **Out of scope (next milestones)**: external MIDI clock follower, pluggable generators, scale/degree quantization.

## Architecture (matches your separation)

```mermaid
flowchart LR
  ui[ReactUI] --> store[ZustandStore]
  store --> engine[EngineOrchestrator]
  engine --> midi[MidiManager]
  engine --> clock[InternalClock]
  engine --> sched[LookaheadScheduler]
  sched --> arp[ArpEngine]
  arp --> registry[ActiveNoteRegistry]
  sched --> midi
```

## Implementation steps

### 1) Migrate PoC to Vite + React + TypeScript

- Create a Vite React TS project in repo root and move PoC behavior into modules.
- Keep WebMIDI permissions and device selection working.

### 2) Add global state (Zustand)

- Single source of truth for:
  - MIDI selection (`outputId`)
  - Transport (`running`, `clockMode=internal`, `bpm`, `ppq=96`)
  - Musical settings (`channel`)
  - Arp settings (`mode`, `rate`, `gate`, `swing`)
  - Note pool (list of MIDI notes)
- Derived selector: `stepTicks` computed from `rate` (e.g., 1/16 => 24 ticks).

### 3) MIDI I/O layer

- Implement `MidiManager`:
  - `requestAccess()`
  - `listOutputs()`
  - `selectOutput(id)`
  - `send(bytes, timeMs?)` using `output.send(bytes, timeMs)`
  - hot-plug handling via `midiAccess.onstatechange`
- Implement message helpers: note on/off, all notes off.

### 4) Internal clock (PPQ=96)

- `InternalClock` maintains:
  - `running`, `bpm`, `ppq`, `startTimeMs`, `startTick`
  - `msPerTick = 60000/(bpm*ppq)`
  - `tickAtTime(timeMs)` and `timeAtTick(tick)`

### 5) Lookahead scheduler

- `LookaheadScheduler` loop (e.g. every 25ms) scheduling `scheduleAheadMs` (e.g. 150ms).
- Maintains `scheduledThroughTick` and schedules step boundaries (`stepTicks`).
- For each step:
  - build `StepContext`
  - ask `ArpEngine` for `NoteEvent[]`
  - convert `event.tick -> eventTimeMs` via clock
  - call `midi.send(bytes, eventTimeMs)`

### 6) Arp engine + stuck-note safety

- `ArpEngine` takes:
  - fixed `notePool` (from store)
  - `mode` (up/down/upDown/random/asPlayed)
  - `gate`, `swing`
- Produces concrete NoteOn/NoteOff with durations in ticks.
- `ActiveNoteRegistry` tracks active notes; on stop/mode change/output change:
  - send CC123 All Notes Off (+ optionally explicit tracked NoteOff)

### 7) UI panels

- MIDI panel: Request access, output dropdown, connection status.
- Transport panel: Start/Stop, BPM slider, Panic.
- Arp panel: mode, rate, gate, swing.
- Note pool panel: add/remove notes (MIDI number + quick presets like C major triad).

## Key files/directories to create

Below are **module contracts** (interfaces/types + public function signatures). Implementations can vary, but if these contracts hold, everything will “click” together cleanly.

### `src/types/music.ts`

```ts
export type MidiChannel = 1|2|3|4|5|6|7|8|9|10|11|12|13|14|15|16;
export type Tick = number; // integer

export type ClockMode = "internal" | "external"; // external planned next milestone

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
  note: number;     // 0-127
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
  gate: number;  // 0..1
  swing: number; // 0..0.5
}
```

### `src/midi/messages.ts`

```ts
import type { MidiChannel } from "../types/music";

export type MidiBytes = number[];

export function clamp7bit(n: number): number;
export function statusForNoteOn(ch: MidiChannel): number;
export function statusForNoteOff(ch: MidiChannel): number;
export function statusForCC(ch: MidiChannel): number;

export function noteOn(ch: MidiChannel, note: number, velocity: number): MidiBytes;
export function noteOff(ch: MidiChannel, note: number, velocity?: number): MidiBytes;
export function allNotesOff(ch: MidiChannel): MidiBytes; // CC123 value 0
```

### `src/midi/MidiManager.ts`

```ts
import type { MidiBytes } from "./messages";

export interface MidiPortInfo {
  id: string;
  name: string;
  manufacturer?: string;
  state?: MIDIPort["state"];
  connection?: MIDIPort["connection"];
}

export type MidiStateListener = (evt: MIDIConnectionEvent) => void;

export class MidiManager {
  requestAccess(): Promise<void>;
  hasAccess(): boolean;

  listOutputs(): MidiPortInfo[];
  getSelectedOutputId(): string | null;
  selectOutput(id: string | null): void;

  /** Schedules using Web MIDI timestamp (DOMHighResTimeStamp in ms). If timeMs omitted, sends immediately. */
  send(bytes: MidiBytes, timeMs?: number): void;

  /** Subscribe to device hot-plug changes. Returns unsubscribe. */
  onStateChange(listener: MidiStateListener): () => void;
}
```

### `src/clock/Clock.ts`

```ts
import type { Tick, TransportState } from "../types/music";

export interface Clock {
  getTransport(): TransportState;

  start(nowMs?: number): void;
  stop(nowMs?: number): void;
  setBpm(bpm: number): void;

  /** Convert real time to musical ticks, using current tempo. */
  tickAtTime(timeMs: number): Tick;
  /** Convert ticks to real time. */
  timeAtTick(tick: Tick): number;
}
```

### `src/clock/InternalClock.ts`

```ts
import type { Tick, TransportState } from "../types/music";
import type { Clock } from "./Clock";

export class InternalClock implements Clock {
  constructor(opts: { ppq: 96; bpm: number });

  getTransport(): TransportState;
  start(nowMs?: number): void;
  stop(nowMs?: number): void;
  setBpm(bpm: number): void;

  tickAtTime(timeMs: number): Tick;
  timeAtTick(tick: Tick): number;
}
```

### `src/music/ActiveNoteRegistry.ts`

```ts
import type { MidiChannel, Tick } from "../types/music";

export interface ActiveNoteKey { channel: MidiChannel; note: number; }
export interface ActiveNoteInfo { startedAtTick: Tick; }

export class ActiveNoteRegistry {
  noteOn(key: ActiveNoteKey, startedAtTick: Tick): void;
  noteOff(key: ActiveNoteKey): void;
  isActive(key: ActiveNoteKey): boolean;

  /** Returns all currently active notes (for safety NoteOff). */
  listActive(): Array<{ key: ActiveNoteKey; info: ActiveNoteInfo }>;
  clear(): void;
}
```

### `src/music/ArpEngine.ts`

```ts
import type { ArpSettings, MusicalSettings, NoteEvent, StepContext } from "../types/music";

export interface ArpEngineSettings {
  musical: MusicalSettings;
  arp: ArpSettings;
  notePool: number[]; // midi notes, 0-127
}

export class ArpEngine {
  constructor();

  setSettings(settings: ArpEngineSettings): void;

  /** Pure step -> events function, no WebMIDI dependencies. */
  generateStepEvents(step: StepContext): NoteEvent[];

  /** Reset internal sequence index (e.g. when retriggering or on start). */
  resetSequence(): void;
}
```

### `src/scheduler/LookaheadScheduler.ts`

```ts
import type { Tick, StepContext, NoteEvent, TransportState } from "../types/music";
import type { Clock } from "../clock/Clock";
import type { MidiManager } from "../midi/MidiManager";
import type { MidiBytes } from "../midi/messages";

export interface StepEventSource {
  /** Called exactly on step boundaries determined by scheduler. */
  generateStepEvents(step: StepContext): NoteEvent[];
}

export interface SchedulerOptions {
  intervalMs: number;        // e.g. 25
  scheduleAheadMs: number;   // e.g. 150
  stepTicks: number;         // derived from rate
  swing: number;             // 0..0.5
  ppq: 96;
}

export class LookaheadScheduler {
  constructor(deps: {
    clock: Clock;
    midi: MidiManager;
    source: StepEventSource;
    encodeNoteEvent: (evt: NoteEvent) => MidiBytes | null;
    getNowMs?: () => number; // default performance.now
  }, opts: SchedulerOptions);

  start(): void;
  stop(): void;
  isRunning(): boolean;

  setStepTicks(stepTicks: number): void;
  setSwing(swing: number): void;
  resetScheduling(fromTick?: Tick): void;
}
```

### `src/store/useStore.ts`

```ts
import type { ArpRate, ArpSettings, MusicalSettings, TransportState } from "../types/music";

export interface MidiPortSelection {
  outputId: string | null;
}

export interface AppState {
  midi: MidiPortSelection;
  transport: TransportState;
  musical: MusicalSettings;
  arp: ArpSettings;
  notePool: number[];

  // derived
  stepTicks: number;

  // actions
  requestMidiAccess(): Promise<void>;
  setOutputId(id: string | null): void;
  setRunning(running: boolean): void;
  setBpm(bpm: number): void;
  setChannel(channel: MusicalSettings["channel"]): void;
  setArpMode(mode: ArpSettings["mode"]): void;
  setArpRate(rate: ArpRate): void;
  setGate(gate: number): void;
  setSwing(swing: number): void;
  setNotePool(notes: number[]): void;
  panic(): void; // triggers all-notes-off via engine binding
}
```

### `src/engine/EngineOrchestrator.ts`

```ts
import type { AppState } from "../store/useStore";
import type { MidiManager } from "../midi/MidiManager";
import { LookaheadScheduler } from "../scheduler/LookaheadScheduler";
import { InternalClock } from "../clock/InternalClock";
import { ArpEngine } from "../music/ArpEngine";

export interface EngineOrchestratorDeps {
  midi: MidiManager;
  getState: () => AppState;
  subscribe: (listener: () => void) => () => void; // store subscription
}

export class EngineOrchestrator {
  constructor(deps: EngineOrchestratorDeps);
  start(): void;
  stop(): void;
  panic(): void;
  dispose(): void;
}
```

### `src/ui/*` and `src/App.tsx`

```ts
// UI contracts (component props)
export interface MidiPanelProps {}
export interface TransportPanelProps {}
export interface ArpPanelProps {}
export interface NotePoolPanelProps {}
```

> Note: `EngineOrchestrator` is intentionally the **only** place that knows about both the store and the engine modules. `ArpEngine` stays pure, `LookaheadScheduler` stays timing/I-O oriented, and `MidiManager` stays WebMIDI oriented.

## Acceptance checks

- Select OP-1 output and press Start: arp runs steadily at chosen BPM.
- Changing BPM/rate updates scheduling smoothly.
- Stop and Panic never leave stuck notes (verified by repeated start/stop).
- Switching MIDI outputs while running triggers safety stop + All Notes Off.