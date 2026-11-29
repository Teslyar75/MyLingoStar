import assert from 'node:assert/strict';
import test from 'node:test';

import { sortedKeys, translatePhrase } from '../src/i18n/translate.ts';

// Ключи из настольной таблицы, которые раньше ломали слова посредине.
const dictionary: Record<string, string> = {
  'с': 'сек',
  'по': 'по',
  'да': 'так',
  ' слов': ' слів',
  'попыток': 'спроб',
  'Сегодня: ': 'Сьогодні: ',
  'Качество: ': 'Якість: ',
  ' · цель ': ' · мета ',
  ' на слот': ' на слот',
  'Готово': 'Готово',
  'Тест преподавателя': 'Тест викладача',
  'Проверка корзины: ': 'Перевірка кошина: ',
};
const keys = sortedKeys(dictionary);
const tr = (phrase: string) => translatePhrase(phrase, dictionary, keys);

test('не портит user-generated заголовки', () => {
  assert.equal(tr('Тест преподавателя'), 'Тест викладача');
  assert.equal(tr('Проверка корзины: 10 слов'), 'Перевірка кошина: 10 слів');
  assert.equal(tr('Живая проверка'), 'Живая проверка');
});

test('переводит составную подпись по целым кускам', () => {
  assert.equal(
    tr('Качество: 1/1 · цель 1 на слот'),
    'Якість: 1/1 · мета 1 на слот',
  );
  assert.equal(tr('Готово: 100% · попыток 2'), 'Готово: 100% · спроб 2');
  assert.equal(
    tr('Сегодня: type. Карточка дня'),
    'Сьогодні: type. Карточка дня',
  );
});

test('не трогает неизвестные фразы', () => {
  assert.equal(tr(''), '');
  assert.equal(tr('Якість: 1/1'), 'Якість: 1/1');
});
