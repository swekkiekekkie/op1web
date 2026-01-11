import type { AppState } from "../store/useStore";
import { useStore } from "../store/useStore";
import { allNotesOff, noteOff, noteOn } from "../midi/messages";
import type { MidiManager } from "../midi/MidiManager";
import type { Clock } from "../clock/Clock";
import { InternalClock } from "../clock/InternalClock";
import { MidiClockFollower } from "../clock/MidiClockFollower";
import { LookaheadScheduler } from "../scheduler/LookaheadScheduler";
import { ActiveNoteRegistry } from "../music/ActiveNoteRegistry";
import { ArpEngine } from "../music/ArpEngine";
import { PatternArpEngine } from "../music/PatternArpEngine";
import type { NoteEvent } from "../types/music";
import { OutputRouter } from "./OutputRouter";
import { audio } from "./runtime";

export interface EngineOrchestratorDeps {
  midi: MidiManager;
  getState: () => AppState;
  subscribe: (listener: () => void) => () => void;
}

export class EngineOrchestrator {
  private readonly midi: MidiManager;
  private readonly getState: () => AppState;
  private readonly unsubscribe: () => void;
  private readonly unsubscribeMidi: () => void;

  private readonly internalClock: InternalClock;
  private readonly midiClock: MidiClockFollower;
  private activeClock: Clock;
  private readonly arp: ArpEngine;
  private readonly patternArp: PatternArpEngine;
  private readonly registry = new ActiveNoteRegistry();
  private scheduler: LookaheadScheduler;
  private readonly unsubscribeClockMessages: () => void;

  private lastState: AppState | null = null;
  private syncing = false;
  private needsResync = false;

  private lastBpmUpdateAt = 0;

  constructor(deps: EngineOrchestratorDeps) {
    this.midi = deps.midi;
    this.getState = deps.getState;

    const s = this.getState();
    this.internalClock = new InternalClock({ ppq: 96, bpm: s.transport.bpm });
    this.midiClock = new MidiClockFollower({ ppq: 96 });
    this.activeClock = s.transport.clockMode === "external" ? this.midiClock : this.internalClock;
    this.arp = new ArpEngine();
    this.arp.setSettings({ musical: s.musical, arp: s.arp, notePool: s.notePool });
    this.patternArp = new PatternArpEngine();
    this.patternArp.setSettings({
      channel: s.musical.channel,
      gate: s.arp.gate,
      chordFallback: s.notePool,
      progression: s.progression,
      pattern: s.pattern,
      pipeline: s.pipeline,
      patternTimeline: s.patternTimeline,
      polyrhythm: s.polyrhythm,
      theory: s.theory,
    });

    this.scheduler = this.buildScheduler(s);

    this.lastState = s;
    this.unsubscribe = deps.subscribe(() => this.sync());
    this.unsubscribeMidi = this.midi.onStateChange(() => this.onMidiStateChange());
    this.unsubscribeClockMessages = this.midi.onClockMessage((data, timeMs) =>
      this.onClockMessage(data, timeMs),
    );

    window.addEventListener("beforeunload", this.beforeUnload);
  }

  start(): void {
    const s = this.getState();
    if (s.transport.clockMode === "internal") {
      this.internalClock.setBpm(s.transport.bpm);
      this.internalClock.start();
    }
    this.arp.resetSequence();
    if (s.transport.clockMode === "external") {
      // Important: do NOT schedule anything until we've seen F8 and are locked.
      // Otherwise we can't "unsend" already-queued timestamps when the first lock occurs.
      if (!this.midiClock.isLocked()) return;
    }

    this.scheduler.resetScheduling(this.activeClock.getTransport().tick);
    this.scheduler.start();
  }

  stop(): void {
    this.scheduler.stop();
    if (this.getState().transport.clockMode === "internal") {
      this.internalClock.stop();
    }
    this.panic();
  }

  panic(): void {
    const s = this.getState();
    const ch = s.musical.channel;

    // Best-effort safety: CC123 plus explicit note-offs for anything we believe is active.
    this.midi.send(allNotesOff(ch));
    for (const { key } of this.registry.listActive()) {
      this.midi.send(noteOff(key.channel, key.note));
    }
    this.registry.clear();
  }

  nudgeTransportClockSteps(steps: number): void {
    if (!Number.isFinite(steps) || steps === 0) return;
    const s = this.getState();
    const deltaTicks = s.stepTicks * steps;
    if (s.transport.clockMode === "external") {
      this.midiClock.nudgePhaseTicks(deltaTicks);
    } else {
      this.internalClock.nudgePhaseTicks(deltaTicks);
    }
    if (s.transport.running) {
      this.scheduler.resetScheduling(this.activeClock.getTransport().tick);
    }
  }

  dispose(): void {
    this.stop();
    this.unsubscribe();
    this.unsubscribeMidi();
    this.unsubscribeClockMessages();
    window.removeEventListener("beforeunload", this.beforeUnload);
  }

  private beforeUnload = () => {
    this.panic();
  };

  private sync(): void {
    if (this.syncing) {
      this.needsResync = true;
      return;
    }
    this.syncing = true;

    const next = this.getState();
    const prev = this.lastState;
    this.lastState = next;
    if (!prev) {
      this.syncing = false;
      return;
    }

    if (next.transport.bpm !== prev.transport.bpm) {
      if (next.transport.clockMode === "internal") {
        this.internalClock.setBpm(next.transport.bpm);
      }
    }

    if (next.stepTicks !== prev.stepTicks) {
      this.scheduler.setStepTicks(next.stepTicks);
      this.scheduler.resetScheduling(this.activeClock.getTransport().tick);
    }

    if (
      next.arp.mode !== prev.arp.mode ||
      next.arp.gate !== prev.arp.gate ||
      next.arp.swing !== prev.arp.swing ||
      next.arp.rate !== prev.arp.rate ||
      next.musical.channel !== prev.musical.channel ||
      next.notePool.join(",") !== prev.notePool.join(",") ||
      next.arpSource !== prev.arpSource ||
      JSON.stringify(next.pattern) !== JSON.stringify(prev.pattern) ||
      JSON.stringify(next.progression) !== JSON.stringify(prev.progression) ||
      JSON.stringify(next.pipeline) !== JSON.stringify(prev.pipeline) ||
      JSON.stringify(next.patternTimeline) !== JSON.stringify(prev.patternTimeline) ||
      JSON.stringify(next.polyrhythm) !== JSON.stringify(prev.polyrhythm)
    ) {
      this.arp.setSettings({
        musical: next.musical,
        arp: next.arp,
        notePool: next.notePool,
      });
      this.patternArp.setSettings({
        channel: next.musical.channel,
        gate: next.arp.gate,
        chordFallback: next.notePool,
        progression: next.progression,
        pattern: next.pattern,
        pipeline: next.pipeline,
        patternTimeline: next.patternTimeline,
        polyrhythm: next.polyrhythm,
        theory: next.theory,
      });
      // If the pool changed while running, restart the arp sequence so changes take effect immediately.
      if (next.notePool.join(",") !== prev.notePool.join(",") && next.transport.running) {
        this.arp.resetSequence();
        this.scheduler.resetScheduling(this.activeClock.getTransport().tick);
      }
      if (
        (next.arpSource !== prev.arpSource ||
          JSON.stringify(next.pattern) !== JSON.stringify(prev.pattern) ||
          JSON.stringify(next.progression) !== JSON.stringify(prev.progression) ||
          JSON.stringify(next.pipeline) !== JSON.stringify(prev.pipeline) ||
          JSON.stringify(next.patternTimeline) !== JSON.stringify(prev.patternTimeline) ||
          JSON.stringify(next.polyrhythm) !== JSON.stringify(prev.polyrhythm)) &&
        next.transport.running
      ) {
        this.arp.resetSequence();
        this.scheduler.resetScheduling(this.activeClock.getTransport().tick);
      }
    }

    if (next.midi.outputId !== prev.midi.outputId) {
      this.midi.selectOutput(next.midi.outputId);
      // If output changes while running, force-stop via store so UI stays consistent.
      if (next.transport.running) useStore.getState().setRunning(false);
      else this.panic();
    }

    if (next.midi.inputClockId !== prev.midi.inputClockId) {
      this.midi.selectClockInput(next.midi.inputClockId);
    }

    if (next.transport.clockMode !== prev.transport.clockMode) {
      // Stop scheduling + clear notes, then rebuild scheduler with the chosen clock.
      this.stop();
      this.activeClock =
        next.transport.clockMode === "external" ? this.midiClock : this.internalClock;
      this.scheduler = this.buildScheduler(next);
    }

    if (next.transport.running !== prev.transport.running) {
      if (next.transport.running) this.start();
      else this.stop();
    }

    this.syncing = false;
    if (this.needsResync) {
      this.needsResync = false;
      this.sync();
    }
  }

  private encode(evt: NoteEvent): number[] | null {
    if (evt.type === "noteOn") {
      this.registry.noteOn({ channel: evt.channel, note: evt.note }, evt.tick);
      return noteOn(evt.channel, evt.note, evt.velocity);
    }
    this.registry.noteOff({ channel: evt.channel, note: evt.note });
    return noteOff(evt.channel, evt.note, evt.velocity);
  }

  private onMidiStateChange(): void {
    const s = this.getState();
    // If the currently selected output disappeared, clear store selection and stop.
    if (s.midi.outputId && this.midi.getSelectedOutputId() === null) {
      useStore.getState().setRunning(false);
      useStore.getState().setOutputId(null);
    }
    // If selected clock input disappeared, clear selection.
    if (s.midi.inputClockId && this.midi.getSelectedClockInputId() === null) {
      useStore.getState().setInputClockId(null);
    }
  }

  private onClockMessage(data: Uint8Array, timeMs: number): void {
    const s = this.getState();
    if (s.transport.clockMode !== "external") return;
    const { relocked } = this.midiClock.onMidiMessage(data, timeMs);
    const locked = this.midiClock.isLocked();

    // Keep store BPM roughly in sync for display; throttle updates.
    const now = performance.now();
    if (now - this.lastBpmUpdateAt > 100) {
      this.lastBpmUpdateAt = now;
      useStore.getState().setEstimatedBpm(this.midiClock.getTransport().bpm);
    }

    // If armed and we just achieved our first lock, start scheduling now (and only now).
    if (s.transport.running && locked && !this.scheduler.isRunning()) {
      this.arp.resetSequence();
      this.scheduler.resetScheduling(this.midiClock.getTransport().tick);
      this.scheduler.start();
      return;
    }

    if (relocked && this.scheduler.isRunning()) {
      // Hard re-lock means previously scheduled (future) events are likely mis-phased.
      // Safest behavior: stop scheduler, kill notes, restart scheduling from the new tick.
      this.scheduler.stop();
      this.panic();
      this.arp.resetSequence();
      this.scheduler.resetScheduling(this.midiClock.getTransport().tick);
      this.scheduler.start();
      return;
    }

    if (relocked && !this.scheduler.isRunning()) {
      // Not currently scheduling, but keep boundary aligned for when user arms.
      this.scheduler.resetScheduling(this.midiClock.getTransport().tick);
    }
  }

  private buildScheduler(state: AppState): LookaheadScheduler {
    const out = new OutputRouter({
      midi: this.midi,
      audio,
      getOutputMode: () => useStore.getState().output.mode,
    });
    return new LookaheadScheduler(
      {
        clock: this.activeClock,
        midi: out,
        source: {
          generateStepEvents: (step) => {
            const s = this.getState();
            if (s.arpSource === "pattern") {
              const { events, chordIndex, patternBlockIndex } = this.patternArp.generateStepEvents(step);
              // Best-effort playhead update for UI.
              if (s.progression.playhead.chordIndex !== chordIndex) {
                useStore.setState((prev) => ({
                  progression: { ...prev.progression, playhead: { chordIndex } },
                }));
              }
              if (
                s.pipeline.patternSourceId === "patternTimeline" &&
                typeof patternBlockIndex === "number" &&
                s.patternTimeline.playhead.blockIndex !== patternBlockIndex
              ) {
                useStore.setState((prev) => ({
                  patternTimeline: { ...prev.patternTimeline, playhead: { blockIndex: patternBlockIndex } },
                }));
              }
              return events;
            }
            return this.arp.generateStepEvents(step);
          },
        },
        encodeNoteEvent: (evt) => this.encode(evt),
      },
      {
        intervalMs: 25,
        scheduleAheadMs: 150,
        minLeadMs: 75,
        stepTicks: state.stepTicks,
        swing: state.arp.swing,
        ppq: 96,
      },
    );
  }
}
