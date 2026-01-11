import type { MidiBytes } from "./messages";

export interface MidiPortInfo {
  id: string;
  name: string;
  manufacturer?: string;
  state?: MIDIPort["state"];
  connection?: MIDIPort["connection"];
}

export type MidiStateListener = (evt: MIDIConnectionEvent) => void;
export type MidiMessageHandler = (data: Uint8Array, timeMs: number) => void;

export class MidiManager {
  private access: MIDIAccess | null = null;
  private selectedOutputId: string | null = null;
  private selectedOutput: MIDIOutput | null = null;
  private selectedClockInputId: string | null = null;
  private selectedClockInput: MIDIInput | null = null;
  private selectedNoteInputId: string | null = null;
  private selectedNoteInput: MIDIInput | null = null;
  private listeners = new Set<MidiStateListener>();
  private clockHandlers = new Set<MidiMessageHandler>();
  private noteHandlers = new Set<MidiMessageHandler>();

  async requestAccess(): Promise<void> {
    if (!navigator.requestMIDIAccess) {
      throw new Error("Web MIDI is not supported in this browser.");
    }

    this.access = await navigator.requestMIDIAccess();
    this.access.onstatechange = (evt) => {
      // If selected output disappeared, clear it.
      if (this.selectedOutputId) {
        const stillThere = this.access?.outputs.get(this.selectedOutputId) ?? null;
        this.selectedOutput = stillThere;
        if (!stillThere) this.selectedOutputId = null;
      }
      // If selected clock input disappeared, clear it.
      if (this.selectedClockInputId) {
        const stillThere =
          this.access?.inputs.get(this.selectedClockInputId) ?? null;
        this.selectedClockInput = stillThere;
        if (!stillThere) this.selectedClockInputId = null;
      }
      // If selected performance note input disappeared, clear it.
      if (this.selectedNoteInputId) {
        const stillThere = this.access?.inputs.get(this.selectedNoteInputId) ?? null;
        this.selectedNoteInput = stillThere;
        if (!stillThere) this.selectedNoteInputId = null;
      }
      for (const l of this.listeners) l(evt);
    };

    // Re-bind selected output if it was set before access.
    if (this.selectedOutputId) {
      this.selectedOutput = this.access.outputs.get(this.selectedOutputId) ?? null;
      if (!this.selectedOutput) this.selectedOutputId = null;
    }

    // Re-bind selected clock input if it was set before access.
    if (this.selectedClockInputId) {
      this.selectedClockInput =
        this.access.inputs.get(this.selectedClockInputId) ?? null;
      if (!this.selectedClockInput) this.selectedClockInputId = null;
      this.attachClockInputListener();
    }

    // Re-bind selected performance note input if it was set before access.
    if (this.selectedNoteInputId) {
      this.selectedNoteInput = this.access.inputs.get(this.selectedNoteInputId) ?? null;
      if (!this.selectedNoteInput) this.selectedNoteInputId = null;
      this.attachNoteInputListener();
    }
  }

  hasAccess(): boolean {
    return this.access !== null;
  }

  listOutputs(): MidiPortInfo[] {
    if (!this.access) return [];
    return [...this.access.outputs.values()].map((o) => ({
      id: o.id,
      name: o.name ?? "(unnamed)",
      manufacturer: o.manufacturer ?? undefined,
      state: o.state,
      connection: o.connection,
    }));
  }

  listInputs(): MidiPortInfo[] {
    if (!this.access) return [];
    return [...this.access.inputs.values()].map((i) => ({
      id: i.id,
      name: i.name ?? "(unnamed)",
      manufacturer: i.manufacturer ?? undefined,
      state: i.state,
      connection: i.connection,
    }));
  }

  getSelectedOutputId(): string | null {
    return this.selectedOutputId;
  }

  selectOutput(id: string | null): void {
    this.selectedOutputId = id;
    if (!this.access || !id) {
      this.selectedOutput = null;
      return;
    }
    this.selectedOutput = this.access.outputs.get(id) ?? null;
    if (!this.selectedOutput) this.selectedOutputId = null;
  }

  getSelectedClockInputId(): string | null {
    return this.selectedClockInputId;
  }

  selectClockInput(id: string | null): void {
    this.selectedClockInputId = id;
    if (!this.access || !id) {
      if (this.selectedClockInput) this.selectedClockInput.onmidimessage = null;
      this.selectedClockInput = null;
      return;
    }
    if (this.selectedClockInput) this.selectedClockInput.onmidimessage = null;
    this.selectedClockInput = this.access.inputs.get(id) ?? null;
    if (!this.selectedClockInput) this.selectedClockInputId = null;
    this.attachClockInputListener();
  }

  getSelectedNoteInputId(): string | null {
    return this.selectedNoteInputId;
  }

  selectNoteInput(id: string | null): void {
    this.selectedNoteInputId = id;
    if (!this.access || !id) {
      if (this.selectedNoteInput) this.selectedNoteInput.onmidimessage = null;
      this.selectedNoteInput = null;
      return;
    }
    if (this.selectedNoteInput) this.selectedNoteInput.onmidimessage = null;
    this.selectedNoteInput = this.access.inputs.get(id) ?? null;
    if (!this.selectedNoteInput) this.selectedNoteInputId = null;
    this.attachNoteInputListener();
  }

  send(bytes: MidiBytes, timeMs?: number): void {
    if (!this.selectedOutput) return;
    try {
      if (typeof timeMs === "number") {
        this.selectedOutput.send(bytes, timeMs);
      } else {
        this.selectedOutput.send(bytes);
      }
    } catch (err) {
      // If output is gone, fail silently; UI will show state change via onstatechange.
      console.warn("MIDI send failed:", err);
    }
  }

  onStateChange(listener: MidiStateListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Subscribe to raw MIDI bytes from the selected clock input. */
  onClockMessage(handler: MidiMessageHandler): () => void {
    this.clockHandlers.add(handler);
    return () => this.clockHandlers.delete(handler);
  }

  /** Subscribe to raw MIDI bytes from the selected performance note input. */
  onNoteMessage(handler: MidiMessageHandler): () => void {
    this.noteHandlers.add(handler);
    return () => this.noteHandlers.delete(handler);
  }

  private attachClockInputListener(): void {
    if (!this.selectedClockInput) return;
    this.selectedClockInput.onmidimessage = (evt) => {
      const data = evt.data;
      if (!data) return;
      const timeMs = evt.timeStamp;
      for (const h of this.clockHandlers) h(data, timeMs);
    };
  }

  private attachNoteInputListener(): void {
    if (!this.selectedNoteInput) return;
    this.selectedNoteInput.onmidimessage = (evt) => {
      const data = evt.data;
      if (!data) return;
      const timeMs = evt.timeStamp;
      for (const h of this.noteHandlers) h(data, timeMs);
    };
  }
}

