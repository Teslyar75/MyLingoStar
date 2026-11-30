import assert from 'node:assert/strict';
import test from 'node:test';

import {
  filterLessons,
  grammarCheckPayload,
  groupLessonsByModule,
  displayLessonNumber,
  isAdvancedId,
  lessonNumber,
  moduleTitle,
  sourceOfLesson,
  type GrammarLessonLike,
  type GrammarModule,
} from '../src/grammarCatalog.ts';

const rows: GrammarLessonLike[] = [
  { id: 'u001', n: 1, level: 'A1', module: 'm1', source: 'murphy' },
  { id: 'adv001', n: 'adv001', number: 1, level: 'C1', module: 'c1-frame', source: 'advanced' },
  { id: 'adv010', n: 'adv010', number: 10, level: 'C1', module: 'c1-link', source: 'advanced' },
  { id: 'adv011', n: 'adv011', number: 1, level: 'C2', module: 'c2-focus', source: 'advanced' },
  { id: 'adv020', n: 'adv020', number: 10, level: 'C2', module: 'c2-style', source: 'advanced' },
];

const modules: GrammarModule[] = [
  { id: 'c1-frame', title: 'Каркас предложения и смысл наречий', level: 'C1' },
  { id: 'c1-link', title: 'Связи между частями и условия', level: 'C1' },
  { id: 'c2-focus', title: 'Акцент и порядок слов', level: 'C2' },
  { id: 'c2-style', title: 'Модальность и стиль', level: 'C2' },
];

test('номер урока одинаково читается у Мёрфи и Advanced', () => {
  assert.equal(lessonNumber(1), '01');
  assert.equal(lessonNumber('u001'), '01');
  assert.equal(lessonNumber('adv001'), '01');
  assert.equal(lessonNumber('adv020'), '20');
});

test('на экране Advanced номер идёт с начала уровня, а не по ключу advNNN', () => {
  assert.equal(displayLessonNumber(rows[3]), '01');
  assert.equal(displayLessonNumber(rows[4]), '10');
  assert.equal(displayLessonNumber({ id: 'adv021', n: 'adv021', number: 11, level: 'C1' }), '11');
  assert.equal(displayLessonNumber({ id: 'adv051', n: 'adv051', number: 11, level: 'C2' }), '11');
  assert.equal(displayLessonNumber(rows[0]), '01');
});

test('источник определяется по Id даже без поля source', () => {
  assert.equal(isAdvancedId('adv020'), true);
  assert.equal(isAdvancedId('u001'), false);
  assert.equal(sourceOfLesson({ id: 'adv020' }), 'advanced');
  assert.equal(sourceOfLesson({ id: 'u001', source: 'murphy' }), 'murphy');
});

test('книга и уровень фильтруются вместе', () => {
  assert.equal(filterLessons(rows, 'advanced', 'C1').length, 2);
  assert.equal(filterLessons(rows, 'advanced', 'c2').length, 2);
  assert.equal(filterLessons(rows, 'murphy', undefined).length, 1);
  assert.equal(filterLessons(rows, undefined, 'C1').length, 2);
});

test('модули группируют уроки в порядке появления', () => {
  const groups = groupLessonsByModule(filterLessons(rows, 'advanced', undefined));
  assert.deepEqual(groups.map(([id, items]) => [id, items.length]), [
    ['c1-frame', 1],
    ['c1-link', 1],
    ['c2-focus', 1],
    ['c2-style', 1],
  ]);
});

test('заголовок модуля берётся с сервера, а не из технического Id', () => {
  assert.equal(moduleTitle(modules, 'c1-frame', 'C1'), 'Каркас предложения и смысл наречий');
  assert.equal(moduleTitle(modules, 'c1-frame', 'C2'), 'c1-frame');
  assert.equal(moduleTitle([], 'c2-style'), 'c2-style');
});

test('тело проверки несёт source только для английского', () => {
  assert.deepEqual(grammarCheckPayload('adv001', 'e1', 'The plan was abandoned.', 'advanced'), {
    lesson_id: 'adv001',
    drill_id: 'e1',
    answer: 'The plan was abandoned.',
    source: 'advanced',
  });
  assert.deepEqual(grammarCheckPayload('u001', 'e1', 'works'), {
    lesson_id: 'u001',
    drill_id: 'e1',
    answer: 'works',
  });
});
