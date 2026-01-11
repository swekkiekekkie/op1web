import type { MidiChannel, Tick } from "../types/music";

export interface ActiveNoteKey {
  channel: MidiChannel;
  note: number;
}

export interface ActiveNoteInfo {
  startedAtTick: Tick;
}

function keyToString(key: ActiveNoteKey): string {
  return `${key.channel}:${key.note}`;
}

export class ActiveNoteRegistry {
  private active = new Map<string, ActiveNoteInfo>();

  noteOn(key: ActiveNoteKey, startedAtTick: Tick): void {
    this.active.set(keyToString(key), { startedAtTick });
  }

  noteOff(key: ActiveNoteKey): void {
    this.active.delete(keyToString(key));
  }

  isActive(key: ActiveNoteKey): boolean {
    return this.active.has(keyToString(key));
  }

  listActive(): Array<{ key: ActiveNoteKey; info: ActiveNoteInfo }> {
    const res: Array<{ key: ActiveNoteKey; info: ActiveNoteInfo }> = [];
    for (const [k, info] of this.active.entries()) {
      const [chStr, noteStr] = k.split(":");
      res.push({
        key: { channel: Number(chStr) as MidiChannel, note: Number(noteStr) },
        info,
      });
    }
    return res;
  }

  clear(): void {
    this.active.clear();
  }
}

