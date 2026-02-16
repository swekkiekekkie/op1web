import { NoteHoldController } from "./NoteHoldController";

let singleton: NoteHoldController | null = null;

export function getPianoController(): NoteHoldController {
  if (!singleton) singleton = new NoteHoldController({ syncToNotePool: true });
  return singleton;
}

