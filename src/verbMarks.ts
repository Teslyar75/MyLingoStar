/** Логика свайп-сортировки глаголов (вправо = Знаю, влево = Не знаю). */

export type VerbSortView = 'main' | 'known' | 'unknown';
export type VerbMarkValue = '' | 'known' | 'unknown';

export const VERB_SWIPE_THRESHOLD = 72;

export function resolveVerbSwipeTarget(
  view: VerbSortView,
  direction: 'right' | 'left',
): VerbMarkValue {
  if (view === 'main') {
    return direction === 'right' ? 'known' : 'unknown';
  }
  if (view === 'known') {
    return direction === 'right' ? '' : 'unknown';
  }
  return direction === 'right' ? 'known' : '';
}

export function applyVerbMark(
  marks: Record<string, VerbMarkValue>,
  lemma: string,
  mark: VerbMarkValue,
): Record<string, VerbMarkValue> {
  const key = lemma.trim().toLowerCase();
  const next = { ...marks };
  if (mark === 'known' || mark === 'unknown') {
    next[key] = mark;
  } else {
    delete next[key];
  }
  return next;
}

export function getVerbMark<T extends { lemma: string; mark?: VerbMarkValue }>(
  item: T,
  marks: Record<string, VerbMarkValue>,
): VerbMarkValue {
  const key = item.lemma.trim().toLowerCase();
  const m = marks[key] ?? item.mark ?? '';
  return m === 'known' || m === 'unknown' ? m : '';
}

export function countVerbMarks<T extends { lemma: string; mark?: VerbMarkValue }>(
  items: T[],
  marks: Record<string, VerbMarkValue>,
): { main: number; known: number; unknown: number } {
  let main = 0;
  let known = 0;
  let unknown = 0;
  for (const item of items) {
    const m = getVerbMark(item, marks);
    if (m === 'known') known += 1;
    else if (m === 'unknown') unknown += 1;
    else main += 1;
  }
  return { main, known, unknown };
}

export function filterVerbsByView<T extends { lemma: string; mark?: VerbMarkValue }>(
  items: T[],
  marks: Record<string, VerbMarkValue>,
  view: VerbSortView,
): T[] {
  return items.filter((item) => {
    const m = getVerbMark(item, marks);
    if (view === 'known') return m === 'known';
    if (view === 'unknown') return m === 'unknown';
    return m === '';
  });
}
