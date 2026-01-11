import { useEffect, useMemo, useState } from "react";
import { midi } from "../../engine/runtime";
import {
  getHexKeyboardController,
  listHexKeys,
  noteForXY,
  xyForKeyChar,
} from "../../hex/HexKeyboardController";
import { useStore } from "../../store/useStore";

const SQRT3 = Math.sqrt(3);

function isTypingTarget(t: EventTarget | null): boolean {
  if (!t) return false;
  if (!(t instanceof HTMLElement)) return false;
  const tag = t.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  return t.isContentEditable;
}

function normalizeKeyChar(key: string): string | null {
  if (!key) return null;
  // We only support the explicit 1-character keys in the layout.
  if (key.length !== 1) return null;
  return key.toLowerCase();
}

function parseMidiNoteMessages(
  data: Uint8Array,
): Array<
  | { type: "noteOn" | "noteOff"; note: number; velocity: number; channel: number }
  | { type: "allNotesOff"; channel: number }
> {
  // WebMIDI usually delivers one message per event, but some devices/drivers batch.
  // We support basic channel voice parsing (+ running status) for note on/off.
  // Also handle system realtime bytes (0xF8-0xFF) which may be interleaved.
  const res: Array<
    | { type: "noteOn" | "noteOff"; note: number; velocity: number; channel: number }
    | { type: "allNotesOff"; channel: number }
  > = [];
  let i = 0;
  let runningStatus: number | null = null;

  const readByte = () => (i < data.length ? data[i++] : null);
  while (i < data.length) {
    let statusByte = readByte();
    if (statusByte === null) break;

    // System realtime messages are single-byte and can appear anywhere.
    // Ignore them without affecting running status.
    if (statusByte >= 0xf8) {
      continue;
    }

    // SysEx start: we don't attempt to parse inside; bail out of this buffer.
    if (statusByte === 0xf0) {
      break;
    }
    // SysEx end: ignore.
    if (statusByte === 0xf7) {
      continue;
    }

    if ((statusByte & 0x80) === 0) {
      // Data byte: use running status if available.
      if (runningStatus === null) break;
      i--; // put it back; it's actually the first data byte
      statusByte = runningStatus;
    } else {
      // New explicit status.
      runningStatus = statusByte;
    }

    // System common messages (0xF1..0xF6) have fixed lengths; ignore safely.
    if ((statusByte & 0xf0) === 0xf0) {
      // 0xF1: 2 bytes, 0xF2: 3 bytes, 0xF3: 2 bytes, 0xF6: 1 byte.
      if (statusByte === 0xf1 || statusByte === 0xf3) {
        readByte();
      } else if (statusByte === 0xf2) {
        readByte();
        readByte();
      }
      continue;
    }

    const status = statusByte & 0xf0;
    const channel = (statusByte & 0x0f) + 1;

    // CC all-notes-off / all-sound-off can come instead of explicit note-offs.
    if (status === 0xb0) {
      const cc = readByte();
      const val = readByte();
      if (cc === null || val === null) break;
      if (cc === 123 || cc === 120) {
        res.push({ type: "allNotesOff", channel });
      }
      continue;
    }

    // Only handle note on/off (3 bytes).
    if (status !== 0x80 && status !== 0x90) {
      // Skip other channel voice msg lengths:
      // Program change (0xC0) + Channel pressure (0xD0) are 2 bytes, others 3.
      if (status === 0xc0 || status === 0xd0) {
        readByte();
      } else {
        readByte();
        readByte();
      }
      continue;
    }

    const note = readByte();
    const velocity = readByte();
    if (note === null || velocity === null) break;

    if (status === 0x90) {
      if (velocity === 0) res.push({ type: "noteOff", note, velocity, channel });
      else res.push({ type: "noteOn", note, velocity, channel });
    } else {
      res.push({ type: "noteOff", note, velocity, channel });
    }
  }

  return res;
}

export function HexKeyboardSection() {
  const enabled = useStore((s) => s.hexKeyboard.enabled);
  const holdMode = useStore((s) => s.input.holdMode); // Still needed for useEffect dependency
  const rowStep = useStore((s) => s.hexKeyboard.rowStep);
  const rootNote = useStore((s) => s.hexKeyboard.rootNote);
  const velocity = useStore((s) => s.hexKeyboard.velocity);
  const gap = useStore((s) => s.hexKeyboard.gap);
  const size = useStore((s) => s.hexKeyboard.size);
  const tileX = useStore((s) => s.hexKeyboard.tileX);
  const tileY = useStore((s) => s.hexKeyboard.tileY);
  const syncToArp = useStore((s) => s.hexKeyboard.syncToArp);
  const inputNoteId = useStore((s) => s.midi.inputNoteId);
  const channel = useStore((s) => s.musical.channel);
  const notePool = useStore((s) => s.notePool);

  const setEnabled = useStore((s) => s.setHexEnabled);
  const setRowStep = useStore((s) => s.setHexRowStep);
  const setRootNote = useStore((s) => s.setHexRootNote);
  const setVelocity = useStore((s) => s.setHexVelocity);
  const setGap = useStore((s) => s.setHexGap);
  const setSize = useStore((s) => s.setHexSize);
  const setTileX = useStore((s) => s.setHexTileX);
  const setTileY = useStore((s) => s.setHexTileY);
  const setSyncToArp = useStore((s) => s.setHexSyncToArp);

  const controller = useMemo(() => getHexKeyboardController(), []);

  const [, bump] = useState(0);
  useEffect(() => controller.subscribe(() => bump((v) => v + 1)), [controller]);

  const activeNotes = controller.getActiveNotes();

  const svgModel = useMemo(() => {
    const physical = listHexKeys();

    const maxPhysY = Math.max(...physical.map((k) => k.y));
    const minPhysY = Math.min(...physical.map((k) => k.y));
    const maxXByRow = new Map<number, number>();
    const minXByRow = new Map<number, number>();
    for (const k of physical) {
      maxXByRow.set(k.y, Math.max(maxXByRow.get(k.y) ?? -Infinity, k.x));
      minXByRow.set(k.y, Math.min(minXByRow.get(k.y) ?? Infinity, k.x));
    }

    const cellMap = new Map<string, { keyChar: string; x: number; y: number }>();
    for (const k of physical) cellMap.set(`${k.x},${k.y}`, k);

    const yStart = minPhysY - tileY;
    const yEnd = maxPhysY + tileY;

    const allCells: Array<{ keyChar?: string; x: number; y: number; isPhysical: boolean }> = [];
    for (let y = yStart; y <= yEnd; y++) {
      const clampRowY = Math.min(Math.max(y, minPhysY), maxPhysY);
      const rowMinX = (minXByRow.get(clampRowY) ?? 0) - tileX;
      const rowMaxX = (maxXByRow.get(clampRowY) ?? 0) + tileX;
      for (let x = rowMinX; x <= rowMaxX; x++) {
        const phys = cellMap.get(`${x},${y}`);
        if (phys) allCells.push({ keyChar: phys.keyChar, x, y, isPhysical: true });
        else allCells.push({ x, y, isPhysical: false });
      }
    }

    const cells = allCells.map((k) => {
      const bottomY = 3;
      const shiftCols = (bottomY - k.y) * 0.5; // NW-up shifts left visually
      const w = SQRT3 * size;
      const dx = w + gap;
      const dy = 1.5 * size + gap;
      const cx = (k.x - shiftCols) * dx;
      const cy = k.y * dy;
      const note = noteForXY(k.x, k.y);

      const pts: Array<[number, number]> = [
        [cx, cy - size],
        [cx + w / 2, cy - size / 2],
        [cx + w / 2, cy + size / 2],
        [cx, cy + size],
        [cx - w / 2, cy + size / 2],
        [cx - w / 2, cy - size / 2],
      ];

      return { ...k, cx, cy, note, pts };
    });

    const minX = Math.min(...cells.map((c) => c.cx - (SQRT3 * size) / 2));
    const maxX = Math.max(...cells.map((c) => c.cx + (SQRT3 * size) / 2));
    const minCy = Math.min(...cells.map((c) => c.cy - size));
    const maxCy = Math.max(...cells.map((c) => c.cy + size));
    const pad = 12;
    const viewBox = `${minX - pad} ${minCy - pad} ${maxX - minX + pad * 2} ${maxCy - minCy + pad * 2}`;

    const keySet = new Set(cells.map((c) => `${c.x},${c.y}`));
    const has = (x: number, y: number) => keySet.has(`${x},${y}`);
    // Edge order (pointy-top): NE, E, SE, SW, W, NW.
    const edgeDirs: Array<[dx: number, dy: number]> = [
      [1, -1], // NE: (x+1,y-1)
      [1, 0], // E
      [0, 1], // SE: (x,y+1)
      [-1, 1], // SW: (x-1,y+1)
      [-1, 0], // W
      [0, -1], // NW: (x,y-1)
    ];

    let outlineD = "";
    for (const c of cells) {
      for (let i = 0; i < 6; i++) {
        const [nx, ny] = edgeDirs[i];
        if (has(c.x + nx, c.y + ny)) continue;
        const p1 = c.pts[i];
        const p2 = c.pts[(i + 1) % 6];
        outlineD += `M ${p1[0]} ${p1[1]} L ${p2[0]} ${p2[1]} `;
      }
    }

    return { cells, viewBox, outlineD };
  }, [gap, rowStep, rootNote, size, tileX, tileY]);

  // Keep MidiManager selection in sync with store.
  useEffect(() => {
    midi.selectNoteInput(inputNoteId);
  }, [inputNoteId]);

  // If selected input disappears, clear selection in store so UI stays honest.
  useEffect(() => {
    return midi.onStateChange(() => {
      const sel = midi.getSelectedNoteInputId();
      const want = useStore.getState().midi.inputNoteId;
      if (want && sel === null) {
        useStore.getState().setInputNoteId(null);
      }
    });
  }, []);

  // Global typing + mode changes: safety stop to avoid stuck notes.
  useEffect(() => {
    if (!enabled) controller.allOff();
  }, [enabled, controller]);

  useEffect(() => {
    // Settings that affect pitch/mode/channel should hard-reset sounding notes.
    // (Otherwise we'd need more complex state tracking across remaps.)
    controller.allOff();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [holdMode, rowStep, rootNote, velocity, channel]);

  // QWERTY keyboard listeners.
  useEffect(() => {
    if (!enabled) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (isTypingTarget(e.target)) return;
      const k = normalizeKeyChar(e.key);
      if (!k) return;
      if (!xyForKeyChar(k)) return;
      e.preventDefault();
      controller.pressByKeyChar(k);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target)) return;
      const k = normalizeKeyChar(e.key);
      if (!k) return;
      if (!xyForKeyChar(k)) return;
      e.preventDefault();
      controller.releaseByKeyChar(k);
    };

    window.addEventListener("keydown", onKeyDown, { passive: false });
    window.addEventListener("keyup", onKeyUp, { passive: false });
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [enabled, controller]);

  // Performance MIDI input -> behave like tile presses/releases (hold modes apply).
  useEffect(() => {
    if (!enabled) return;
    return midi.onNoteMessage((data) => {
      const msgs = parseMidiNoteMessages(data);
      for (const msg of msgs) {
        if (msg.type === "allNotesOff") {
          controller.allOff();
          continue;
        }
        if (msg.type === "noteOn") controller.pressByMidiNote(msg.note, msg.channel as any);
        else controller.releaseByMidiNote(msg.note, msg.channel as any);
      }
    });
  }, [enabled, controller]);

  return (
    <div>
      <div className="row">
        <label>
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => setEnabled(e.target.checked)}
          />{" "}
          Enabled
        </label>
      </div>

      <div className="row wrap">
        <label>
          Row step (NW-up){" "}
          <input
            type="number"
            value={rowStep}
            onChange={(e) => setRowStep(Number(e.target.value))}
            style={{ width: 80 }}
          />{" "}
          <span className="hint">semitones</span>
        </label>

        <label>
          Root note (z){" "}
          <input
            type="number"
            min={0}
            max={127}
            value={rootNote}
            onChange={(e) => setRootNote(Number(e.target.value))}
            style={{ width: 80 }}
          />
        </label>

        <label>
          Velocity{" "}
          <input
            type="number"
            min={0}
            max={127}
            value={velocity}
            onChange={(e) => setVelocity(Number(e.target.value))}
            style={{ width: 80 }}
          />
        </label>

        <label>
          Gap{" "}
          <input
            type="number"
            min={0}
            max={24}
            value={gap}
            onChange={(e) => setGap(Number(e.target.value))}
            style={{ width: 80 }}
          />{" "}
          <span className="hint">px</span>
        </label>

        <label>
          Size{" "}
          <input
            type="number"
            min={12}
            max={90}
            value={size}
            onChange={(e) => setSize(Number(e.target.value))}
            style={{ width: 80 }}
          />{" "}
          <span className="hint">px</span>
        </label>

        <label>
          Tile X{" "}
          <input
            type="number"
            min={0}
            max={24}
            value={tileX}
            onChange={(e) => setTileX(Number(e.target.value))}
            style={{ width: 70 }}
          />
        </label>

        <label>
          Tile Y{" "}
          <input
            type="number"
            min={0}
            max={24}
            value={tileY}
            onChange={(e) => setTileY(Number(e.target.value))}
            style={{ width: 70 }}
          />
        </label>

        <label title="Keep arp note pool synced to the current active notes">
          <input
            type="checkbox"
            checked={syncToArp}
            onChange={(e) => setSyncToArp(e.target.checked)}
          />{" "}
          Sync to Arp
        </label>
      </div>

      <div className="hex-stage" aria-label="Hex keyboard grid">
        <svg className="hex-svg" viewBox={svgModel.viewBox} role="img">
          <path className="hex-outline" d={svgModel.outlineD} />
          {svgModel.cells.map((c) => {
            const isActive = activeNotes.has(c.note);
            const keyIdForPointer = (pointerId: number) => `ptr:${pointerId}:${c.x},${c.y}`;
            const points = c.pts.map((p) => `${p[0]},${p[1]}`).join(" ");
            const isBlack = [1, 3, 6, 8, 10].includes(((c.note % 12) + 12) % 12);
            const isC = ((c.note % 12) + 12) % 12 === 0;

            return (
              <g key={`${c.keyChar}:${c.x},${c.y}`}>
                <polygon
                  className={`hex-poly${isActive ? " active" : ""}${
                    isBlack ? " black" : " white"
                  }${isC ? " cnote" : ""}${c.isPhysical ? " physical" : " tiled"}`}
                  points={points}
                  onPointerDown={(e) => {
                    if (!enabled) return;
                    e.preventDefault();
                    (e.currentTarget as any).setPointerCapture?.(e.pointerId);
                    controller.pressByXY(c.x, c.y, keyIdForPointer(e.pointerId));
                  }}
                  onPointerUp={(e) => controller.releaseByKeyId(keyIdForPointer(e.pointerId))}
                  onPointerCancel={(e) => controller.releaseByKeyId(keyIdForPointer(e.pointerId))}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    // Make clicked tile's current note become the new root for 'z' (x=0,y=3).
                    const bottomY = 3;
                    const nextRoot = c.note - c.x - (bottomY - c.y) * rowStep;
                    setRootNote(nextRoot);
                  }}
                />
                {c.isPhysical ? (
                  <>
                    <text className="hex-text hex-text-key" x={c.cx} y={c.cy - 4} textAnchor="middle">
                      {c.keyChar}
                    </text>
                    <text className="hex-text hex-text-note mono" x={c.cx} y={c.cy + 14} textAnchor="middle">
                      {c.note}
                    </text>
                  </>
                ) : null}
              </g>
            );
          })}
        </svg>
      </div>

      <p className="hint">
        Mapping: right = +1 semitone, NW-up = +{rowStep}. Root is <span className="mono">z</span> ={" "}
        <span className="mono">{rootNote}</span>.
        {" "}
        <span className="mono">notePool</span> = [{notePool.join(", ")}]
      </p>
    </div>
  );
}

