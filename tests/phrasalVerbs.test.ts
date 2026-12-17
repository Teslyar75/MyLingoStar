import assert from 'node:assert/strict';
import test from 'node:test';

import { verbHubs, filterEntries, getVerbInfo, type PhrasalVerbsResponse } from '../src/phrasalVerbs.ts';

const mockData: PhrasalVerbsResponse = {
  version: 1,
  verbs: [
    {
      verb: 'give',
      ru: 'давать',
      entries: [
        {
          id: 'give-up-1',
          phrase: 'give up',
          particles: ['up'],
          meaning_ru: 'сдаваться',
          level: 'A2',
          examples: [
            { en: 'Never give up!', ru: 'Никогда не сдавайся!' },
            { en: 'He gave up smoking.', ru: 'Он бросил курить.' },
          ],
          source: 'easy_english_academmy',
        },
        {
          id: 'give-in-1',
          phrase: 'give in',
          particles: ['in'],
          meaning_ru: 'уступать',
          level: 'B1',
          examples: [
            { en: 'Don\'t give in to pressure.', ru: 'Не поддавайся давлению.' },
          ],
          source: 'easy_english_academmy',
        },
      ],
    },
    {
      verb: 'look',
      ru: 'смотреть',
      entries: [
        {
          id: 'look-up-1',
          phrase: 'look up',
          particles: ['up'],
          meaning_ru: 'искать (информацию)',
          level: 'A2',
          examples: [
            { en: 'Look up the word.', ru: 'Найди слово.' },
          ],
          source: 'easy_english_academmy',
        },
      ],
    },
    {
      verb: 'take',
      ru: 'брать',
      entries: [
        {
          id: 'take-off-1',
          phrase: 'take off',
          particles: ['off'],
          meaning_ru: 'снять / взлететь',
          level: 'A2',
          examples: [
            { en: 'Take off your coat.', ru: 'Сними куртку.' },
            { en: 'The plane took off.', ru: 'Самолёт взлетел.' },
          ],
          source: 'easy_english_academmy',
        },
      ],
    },
  ],
};

test('verbHubs возвращает список глаголов с количеством записей', () => {
  const hubs = verbHubs(mockData);
  assert.equal(hubs.length, 3);
  assert.deepEqual(hubs[0], { verb: 'give', ru: 'давать', count: 2 });
  assert.deepEqual(hubs[1], { verb: 'look', ru: 'смотреть', count: 1 });
  assert.deepEqual(hubs[2], { verb: 'take', ru: 'брать', count: 1 });
});

test('filterEntries при пустом запросе возвращает записи выбранного глагола', () => {
  const result = filterEntries(mockData, 'give', '');
  assert.equal(result.length, 2);
  assert.equal(result[0].phrase, 'give up');
  assert.equal(result[1].phrase, 'give in');
});

test('filterEntries при пустом запросе с пробелами возвращает записи выбранного глагола', () => {
  const result = filterEntries(mockData, 'give', '   ');
  assert.equal(result.length, 2);
});

test('filterEntries ищет по фразе', () => {
  const result = filterEntries(mockData, 'give', 'give up');
  assert.equal(result.length, 1);
  assert.equal(result[0].phrase, 'give up');
});

test('filterEntries ищет по частицам', () => {
  const result = filterEntries(mockData, 'give', 'off');
  assert.equal(result.length, 0);
});

test('filterEntries ищет по значению (на русском)', () => {
  const result = filterEntries(mockData, 'give', 'сдаваться');
  assert.equal(result.length, 1);
  assert.equal(result[0].phrase, 'give up');
});

test('filterEntries ищет по примерам (EN и RU)', () => {
  const result = filterEntries(mockData, 'give', 'Never');
  assert.equal(result.length, 1);
  assert.equal(result[0].phrase, 'give up');
});

test('filterEntries нечувствителен к регистру', () => {
  const result = filterEntries(mockData, 'give', 'GIVE UP');
  assert.equal(result.length, 1);
  assert.equal(result[0].phrase, 'give up');
});

test('filterEntries возвращает пустой массив для несуществующего глагола', () => {
  const result = filterEntries(mockData, 'nonexistent', 'test');
  assert.equal(result.length, 0);
});

test('getVerbInfo возвращает информацию о глаголе', () => {
  const info = getVerbInfo(mockData, 'give');
  assert.deepEqual(info, { verb: 'give', ru: 'давать', count: 2 });
});

test('getVerbInfo возвращает null для несуществующего глагола', () => {
  const info = getVerbInfo(mockData, 'nonexistent');
  assert.equal(info, null);
});

test('filterEntries поиск работает по всем глаголам при пустом имени глагола', () => {
  const result = filterEntries(mockData, '', 'up');
  assert.equal(result.length, 2);
  assert.ok(result.some((e) => e.phrase === 'give up'));
  assert.ok(result.some((e) => e.phrase === 'look up'));
});

import {
  DEFAULT_HIDE_TRANSLATION,
  buildPracticeSentences,
  isHintRevealed,
  micTargetText,
  toggleKnownId,
  verbKnownCounts,
} from '../src/phrasalVerbs.ts';

test('по умолчанию перевод и EN оригинал скрыты; снятие чекбокса открывает всё', () => {
  assert.equal(DEFAULT_HIDE_TRANSLATION, true);
  assert.equal(isHintRevealed('give-up', true, null), false);
  assert.equal(isHintRevealed('give-up', false, null), true);
});

test('удержание 💡 открывает скрытые строки только у этой карточки, отпускание скрывает без смены чекбокса', () => {
  const hideTranslation = true;
  assert.equal(isHintRevealed('give-up', hideTranslation, 'give-up'), true);
  assert.equal(isHintRevealed('look-up', hideTranslation, 'give-up'), false);
  assert.equal(isHintRevealed('give-up', hideTranslation, null), false);
  assert.equal(hideTranslation, true);
});

test('микрофон 🎤 проверяет example.en (никогда не RU) и передаёт предложения в PronunciationCheck', () => {
  const entry = mockData.verbs[0].entries[0];
  assert.equal(micTargetText(entry), entry.examples[0].en);
  assert.notEqual(micTargetText(entry), entry.examples[0].ru);
  const sents = buildPracticeSentences(entry);
  assert.equal(sents[0].en, entry.examples[0].en);
});

test('чекбокс «Знаю» переключает статус карточки и обновляет счётчик базового глагола', () => {
  let known = new Set<string>();
  assert.deepEqual(verbKnownCounts(mockData.verbs[0], known), { known: 0, total: mockData.verbs[0].entries.length });
  known = toggleKnownId(known, mockData.verbs[0].entries[0].id);
  assert.equal(known.has(mockData.verbs[0].entries[0].id), true);
  assert.deepEqual(verbKnownCounts(mockData.verbs[0], known), { known: 1, total: mockData.verbs[0].entries.length });
  known = toggleKnownId(known, mockData.verbs[0].entries[0].id);
  assert.equal(known.has(mockData.verbs[0].entries[0].id), false);
});
