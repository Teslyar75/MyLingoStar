import assert from 'node:assert/strict';
import test from 'node:test';

import {
  VERB_SWIPE_THRESHOLD,
  applyVerbMark,
  countVerbMarks,
  filterVerbsByView,
  resolveVerbSwipeTarget,
  type VerbMarkValue,
} from '../src/verbMarks.ts';

const sampleVerbs = [
  { lemma: 'go', worked: true },
  { lemma: 'make', worked: false },
  { lemma: 'write', worked: true },
];

test('порог свайпа глаголов соответствует SwipeWordRow (72px)', () => {
  assert.equal(VERB_SWIPE_THRESHOLD, 72);
});

test('свайп вправо из main -> known, свайп влево -> unknown', () => {
  assert.equal(resolveVerbSwipeTarget('main', 'right'), 'known');
  assert.equal(resolveVerbSwipeTarget('main', 'left'), 'unknown');
  assert.equal(resolveVerbSwipeTarget('known', 'right'), '');
  assert.equal(resolveVerbSwipeTarget('known', 'left'), 'unknown');
  assert.equal(resolveVerbSwipeTarget('unknown', 'right'), 'known');
  assert.equal(resolveVerbSwipeTarget('unknown', 'left'), '');
});

test('сортировка глаголов сохраняет worked и корректно пересчитывает счётчики', () => {
  let marks: Record<string, VerbMarkValue> = {};
  assert.deepEqual(countVerbMarks(sampleVerbs, marks), { main: 3, known: 0, unknown: 0 });

  // Swipe right on "go" -> known
  marks = applyVerbMark(marks, 'go', 'known');
  // Swipe left on "make" -> unknown
  marks = applyVerbMark(marks, 'make', 'unknown');

  assert.deepEqual(countVerbMarks(sampleVerbs, marks), { main: 1, known: 1, unknown: 1 });

  const knownList = filterVerbsByView(sampleVerbs, marks, 'known');
  assert.equal(knownList.length, 1);
  assert.equal(knownList[0].lemma, 'go');
  assert.equal(knownList[0].worked, true);

  const unknownList = filterVerbsByView(sampleVerbs, marks, 'unknown');
  assert.equal(unknownList.length, 1);
  assert.equal(unknownList[0].lemma, 'make');

  const mainList = filterVerbsByView(sampleVerbs, marks, 'main');
  assert.equal(mainList.length, 1);
  assert.equal(mainList[0].lemma, 'write');
  assert.equal(mainList[0].worked, true);

  // Return "go" to main
  marks = applyVerbMark(marks, 'go', '');
  assert.deepEqual(countVerbMarks(sampleVerbs, marks), { main: 2, known: 0, unknown: 1 });
});
