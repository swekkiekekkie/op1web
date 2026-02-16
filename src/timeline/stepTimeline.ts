export type StepTimelineLoop = { enabled: boolean; startIndex: number; endIndex: number };

export interface StepTimelineItem {
  lengthSteps: number;
}

export function normalizeLoopRange(itemsLength: number, loop: StepTimelineLoop) {
  if (itemsLength <= 0) return { start: 0, end: 0, ok: false };
  const start = clampIndex(loop.startIndex, itemsLength);
  const end = clampIndex(loop.endIndex, itemsLength);
  return { start, end, ok: start <= end };
}

export function timelineStepOffset<T extends StepTimelineItem>(
  items: T[],
  loop: StepTimelineLoop,
  stepIndex: number,
) {
  const seg = timelineSegment(items, loop);
  if (seg.totalSteps <= 0) return { stepOffset: 0, totalSteps: 0 };
  return { stepOffset: mod(stepIndex, seg.totalSteps), totalSteps: seg.totalSteps };
}

export function timelineIndexAtStep<T extends StepTimelineItem>(
  items: T[],
  loop: StepTimelineLoop,
  stepIndex: number,
): { index: number; stepInBlock: number } {
  const seg = timelineSegment(items, loop);
  if (seg.segment.length === 0) return { index: 0, stepInBlock: stepIndex };
  if (seg.totalSteps <= 0) return { index: seg.start, stepInBlock: stepIndex };
  const pos = mod(stepIndex, seg.totalSteps);
  let acc = 0;
  for (let i = 0; i < seg.lengths.length; i++) {
    const len = seg.lengths[i];
    if (pos < acc + len) return { index: seg.start + i, stepInBlock: pos - acc };
    acc += len;
  }
  return { index: seg.end, stepInBlock: 0 };
}

function timelineSegment<T extends StepTimelineItem>(items: T[], loop: StepTimelineLoop) {
  const n = items.length;
  if (n === 0) return { start: 0, end: 0, segment: [] as T[], lengths: [] as number[], totalSteps: 0 };
  const norm = normalizeLoopRange(n, loop);
  const start = loop.enabled ? norm.start : 0;
  const end = loop.enabled ? Math.max(start, norm.end) : n - 1;
  const segment = items.slice(start, end + 1);
  const lengths = segment.map((it) => Math.max(1, Math.floor(it.lengthSteps)));
  const totalSteps = lengths.reduce((a, b) => a + b, 0);
  return { start, end, segment, lengths, totalSteps };
}

function clampIndex(value: number, len: number) {
  if (len <= 0) return 0;
  return Math.max(0, Math.min(len - 1, Math.floor(value)));
}

function mod(value: number, modulo: number) {
  if (modulo <= 0) return 0;
  return ((value % modulo) + modulo) % modulo;
}
