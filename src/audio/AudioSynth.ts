import type { MidiBytes } from "../midi/messages";

type Waveform = OscillatorType;

export interface AudioSynthSettings {
  enabled: boolean;
  masterGain: number; // 0..1
  waveform: Waveform;
  attack: number; // seconds
  release: number; // seconds
}

type VoiceKey = string; // "ch:note"

export class AudioSynth {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private voices = new Map<VoiceKey, { osc: OscillatorNode; gain: GainNode; note: number; ch: number }>();
  private settings: AudioSynthSettings = {
    enabled: false,
    masterGain: 0.2,
    waveform: "sawtooth",
    attack: 0.005,
    release: 0.12,
  };

  setSettings(next: Partial<AudioSynthSettings>): void {
    this.settings = { ...this.settings, ...next };
    if (this.master) {
      this.master.gain.setValueAtTime(clamp01(this.settings.masterGain), this.ctx!.currentTime);
    }
  }

  /** Must be called from a user gesture at least once to start audio. */
  async ensureStarted(): Promise<void> {
    if (this.ctx) {
      if (this.ctx.state === "suspended") await this.ctx.resume();
      return;
    }
    const ctx = new AudioContext();
    const master = ctx.createGain();
    master.gain.value = clamp01(this.settings.masterGain);
    master.connect(ctx.destination);
    this.ctx = ctx;
    this.master = master;
    if (ctx.state === "suspended") await ctx.resume();
  }

  stopAll(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    for (const [k, v] of this.voices.entries()) {
      try {
        v.gain.gain.cancelScheduledValues(now);
        v.gain.gain.setValueAtTime(v.gain.gain.value, now);
        v.gain.gain.linearRampToValueAtTime(0, now + this.settings.release);
        v.osc.stop(now + this.settings.release + 0.02);
      } catch {}
      this.voices.delete(k);
    }
  }

  /** Accepts MIDI bytes (note on/off + CC123/120) and schedules in AudioContext time. */
  send(bytes: MidiBytes, timeMs?: number): void {
    if (!this.settings.enabled) return;
    if (!this.ctx || !this.master) return;

    const nowMs = performance.now();
    const nowT = this.ctx.currentTime;
    const t = typeof timeMs === "number" ? nowT + (timeMs - nowMs) / 1000 : nowT;
    const when = Math.max(nowT, t);

    const status = bytes[0] ?? 0;
    const hi = status & 0xf0;
    const ch = (status & 0x0f) + 1;
    const d1 = bytes[1] ?? 0;
    const d2 = bytes[2] ?? 0;

    if (hi === 0x90) {
      const note = d1;
      const vel = d2;
      if (vel === 0) this.noteOff(ch, note, when);
      else this.noteOn(ch, note, vel, when);
      return;
    }
    if (hi === 0x80) {
      this.noteOff(ch, d1, when);
      return;
    }
    if (hi === 0xb0) {
      // all notes off / all sound off
      if (d1 === 123 || d1 === 120) this.stopAll();
      return;
    }
  }

  private noteOn(ch: number, note: number, velocity: number, when: number): void {
    if (!this.ctx || !this.master) return;
    const key = `${ch}:${note}`;
    // retrigger
    if (this.voices.has(key)) this.noteOff(ch, note, when);

    const osc = this.ctx.createOscillator();
    osc.type = this.settings.waveform;
    osc.frequency.setValueAtTime(midiNoteToHz(note), when);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, when);
    g.connect(this.master);
    osc.connect(g);
    osc.start(when);

    const amp = (Math.max(0, Math.min(127, velocity)) / 127) * 1.0;
    const a = clampRange(this.settings.attack, 0.001, 1);
    g.gain.linearRampToValueAtTime(amp, when + a);

    this.voices.set(key, { osc, gain: g, note, ch });
  }

  private noteOff(ch: number, note: number, when: number): void {
    if (!this.ctx) return;
    const key = `${ch}:${note}`;
    const v = this.voices.get(key);
    if (!v) return;
    const r = clampRange(this.settings.release, 0.01, 5);

    try {
      v.gain.gain.cancelScheduledValues(when);
      v.gain.gain.setValueAtTime(v.gain.gain.value, when);
      v.gain.gain.linearRampToValueAtTime(0, when + r);
      v.osc.stop(when + r + 0.02);
    } catch {}
    this.voices.delete(key);
  }
}

function midiNoteToHz(note: number): number {
  const n = Math.max(0, Math.min(127, Math.floor(note)));
  return 440 * Math.pow(2, (n - 69) / 12);
}

function clamp01(x: number): number {
  return clampRange(x, 0, 1);
}

function clampRange(x: number, min: number, max: number): number {
  if (!Number.isFinite(x)) return min;
  return Math.max(min, Math.min(max, x));
}

