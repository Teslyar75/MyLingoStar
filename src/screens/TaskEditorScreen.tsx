import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Text } from '../i18n/T';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  createPracticeTask,
  englishCefrLevel,
  englishCefrLevels,
  englishSets,
  englishVerb,
  englishVerbs,
  grammarIndex,
  grammarLesson,
  pilotRoster,
  practiceTask,
  setWords as fetchSetWords,
  teacherGroupStudents,
  teacherStudents,
  updatePracticeTask,
  warehouseCards,
  wordById,
  type CefrLevelRow,
  type EnglishSet,
  type GrammarLessonRow,
  type PracticeItem,
  type PracticeItemInput,
  type PracticeTaskInput,
  type RosterRow,
  type SetWordRow,
  type VerbSummary,
  type WarehouseCard,
} from '../api/client';
import type { RootStack } from '../navigation/types';
import { colors, shape, gap, type as font, useSkinStyles } from '../theme';

type Props = NativeStackScreenProps<RootStack, 'TaskEditor'>;
type Source = 'frequency' | 'cefr' | 'grammar' | 'warehouse' | 'verbs';
type DraftItem = Omit<PracticeItemInput, 'meta'> & {
  uid: string;
  meta?: Record<string, string | number | boolean | null>;
};
type BatchRow = {
  id: number;
  word: string;
  translation?: string;
  ru?: string;
  sentences?: Array<{ en: string; ru?: string }>;
};

const GOALS = [1, 2, 3, 5, 10, 15, 20];
const SOURCES: Array<{ id: Source; label: string }> = [
  { id: 'frequency', label: 'Частотные' },
  { id: 'cefr', label: 'A1…C2' },
  { id: 'grammar', label: 'Грамматика' },
  { id: 'warehouse', label: 'Склад слов' },
  { id: 'verbs', label: 'Глаголы' },
];
const WAREHOUSE_STATES: Array<{ id: 'today' | 'shelf' | 'away' | 'done'; label: string }> = [
  { id: 'today', label: 'Сегодня' },
  { id: 'shelf', label: 'Полка' },
  { id: 'away', label: 'В работе' },
  { id: 'done', label: 'Готово' },
];

/** Локальный ид пункта: сервер всё равно пересчитает свой ключitem_key. */
const draftUid = (row: Omit<DraftItem, 'uid'>) =>
  [
    row.type,
    row.source_id || '',
    row.word_id || '',
    row.sentence_index ?? '',
    row.label,
    row.meta?.key || '',
  ].join('|');

const toDraft = (item: PracticeItem | DraftItem): DraftItem => {
  const { key: _key, good: _good, attempts: _attempts, done: _done, ...rest } = item as PracticeItem;
  const row = {
    type: rest.type,
    word_id: rest.word_id ?? null,
    sentence_index: rest.sentence_index ?? null,
    source_id: rest.source_id || '',
    label: rest.label,
    detail: rest.detail || '',
    meta: rest.meta,
  };
  return { ...row, uid: draftUid(row) };
};

function Step({ number, title, hint }: { number: string; title: string; hint: string }) {
  const styles = useSkinStyles(makeStyles);
  return (
    <View style={styles.step}>
      <View style={styles.stepNumber}><Text style={styles.stepNumberText}>{number}</Text></View>
      <View style={styles.stepText}>
        <Text style={styles.stepTitle}>{title}</Text>
        <Text style={styles.hint}>{hint}</Text>
      </View>
    </View>
  );
}

/**
 * Один конструктор на двоих: пилот собирает задание себе, преподаватель — ученику.
 * Слова не копируются: берём id и примеры из общего бэкенда.
 */
export function TaskEditorScreen({ route, navigation }: Props) {
  const styles = useSkinStyles(makeStyles);
  const editId = route.params?.id;
  const isTeacher = route.params?.teacher === true;
  const groupId = route.params?.groupId;
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [setId, setSetId] = useState('top-3000');
  const [targetId, setTargetId] = useState<number | null>(null);
  const [goal, setGoal] = useState(2);
  const [deadline, setDeadline] = useState('');
  const [source, setSource] = useState<Source>('frequency');
  const [sets, setSets] = useState<EnglishSet[]>([]);
  const [roster, setRoster] = useState<RosterRow[]>([]);
  const [selected, setSelected] = useState<DraftItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const selectedUids = useMemo(() => new Set(selected.map((item) => item.uid)), [selected]);
  const selectionSummary = useMemo(() => {
    const words = selected.filter((item) => item.type === 'word').length;
    const verbs = selected.filter((item) => item.type === 'verb').length;
    const examples = selected.filter((item) => item.type === 'sentence').length;
    const parts = [`${selected.length} слотов`];
    if (words) parts.push(`${words} слов`);
    if (verbs) parts.push(`${verbs} глаголов`);
    if (examples) parts.push(`${examples} примеров`);
    return parts.join(' · ');
  }, [selected]);

  // Частотные наборы.
  const [query, setQuery] = useState('');
  const [freqWords, setFreqWords] = useState<SetWordRow[]>([]);
  const [freqLoading, setFreqLoading] = useState(false);

  // CEFR.
  const [levels, setLevels] = useState<CefrLevelRow[]>([]);
  const [level, setLevel] = useState('A1');
  const [cefrRows, setCefrRows] = useState<CefrLevelDetailRow[]>([]);
  const [cefrPage, setCefrPage] = useState(0);
  const [cefrPages, setCefrPages] = useState(0);
  const [cefrLoading, setCefrLoading] = useState(false);

  // Грамматика.
  const [lessons, setLessons] = useState<GrammarLessonRow[]>([]);
  const [lessonLevel, setLessonLevel] = useState('all');
  const [lessonVisible, setLessonVisible] = useState(12);

  // Склад слов.
  const [whState, setWhState] = useState<'today' | 'shelf' | 'away' | 'done'>('today');
  const [whRows, setWhRows] = useState<WarehouseCard[]>([]);
  const [whLoading, setWhLoading] = useState(false);

  // Спряжение глаголов.
  const [verbQuery, setVerbQuery] = useState('');
  const [verbs, setVerbs] = useState<VerbSummary[]>([]);
  const [verbsLoading, setVerbsLoading] = useState(false);

  useEffect(() => {
    void englishSets()
      .then((rows) => {
        setSets(rows);
        const current = rows.find((s) => s.id === setId);
        const firstOpen = rows.find((s) => s.unlocked !== false);
        if (!editId && current?.unlocked === false && firstOpen) setSetId(firstOpen.id);
      })
      .catch(() => undefined);
    void englishCefrLevels()
      .then((data) => setLevels(data.levels ?? []))
      .catch(() => undefined);
    void grammarIndex('murphy')
      .then((data) => setLessons(data.lessons ?? []))
      .catch(() => undefined);
  }, []);

  /** Обычному пилоту — весь экипаж, преподавателю — только свои ученики. */
  useEffect(() => {
    let alive = true;
    if (isTeacher) {
      const recipients = groupId === undefined ? teacherStudents() : teacherGroupStudents(groupId);
      void recipients
        .then((data) => {
          if (!alive) return;
          setRoster(data.students ?? []);
          if (!editId) setTargetId((current) => current ?? data.students?.[0]?.id ?? null);
        })
        .catch(() => undefined);
    } else {
      void pilotRoster()
        .then((rows) => { if (alive) setRoster(rows); })
        .catch(() => undefined);
    }
    return () => { alive = false; };
  }, [editId, groupId, isTeacher]);

  useEffect(() => {
    if (!editId) return;
    let alive = true;
    void practiceTask(editId)
      .then((task) => {
        if (!alive) return;
        setTitle(task.title);
        setNote(task.note || '');
        setSetId(task.set_id || 'top-3000');
        setTargetId(isTeacher ? task.pilot_id : task.role === 'own' ? null : task.pilot_id);
        setGoal(task.goal);
        setDeadline(task.deadline || '');
        setSelected(
          (task.items?.length
            ? task.items
            : task.words.map((w) => ({
                key: `w:${w.word_id}`,
                type: 'word' as const,
                word_id: w.word_id,
                label: w.word,
                good: 0,
                attempts: 0,
                done: false,
              }))
          ).map(toDraft),
        );
      })
      .catch(() => { if (alive) setError('Не удалось открыть задание.'); });
    return () => { alive = false; };
  }, [editId, isTeacher]);

  useEffect(() => {
    if (source !== 'frequency') return;
    let alive = true;
    setFreqLoading(true);
    void fetchSetWords(setId, { q: query.trim(), limit: 24 })
      .then((data) => { if (alive) setFreqWords(data.items ?? []); })
      .catch(() => { if (alive) setFreqWords([]); })
      .finally(() => { if (alive) setFreqLoading(false); });
    return () => { alive = false; };
  }, [source, setId, query]);

  useEffect(() => {
    if (source !== 'cefr') return;
    let alive = true;
    setCefrLoading(true);
    void englishCefrLevel(level, { offset: cefrPage * 24, limit: 24 })
      .then((data) => {
        if (!alive) return;
        setCefrRows(data.words ?? []);
        setCefrPages(data.pages ?? 0);
      })
      .catch(() => { if (alive) { setCefrRows([]); setCefrPages(0); } })
      .finally(() => { if (alive) setCefrLoading(false); });
    return () => { alive = false; };
  }, [source, level, cefrPage]);

  useEffect(() => {
    if (source !== 'warehouse') return;
    let alive = true;
    setWhLoading(true);
    void warehouseCards(whState)
      .then((data) => { if (alive) setWhRows(data.cards ?? []); })
      .catch(() => { if (alive) setWhRows([]); })
      .finally(() => { if (alive) setWhLoading(false); });
    return () => { alive = false; };
  }, [source, whState]);

  useEffect(() => {
    if (source !== 'verbs') return;
    let alive = true;
    setVerbsLoading(true);
    void englishVerbs(verbQuery.trim(), 80)
      .then((data) => { if (alive) setVerbs(data.items ?? []); })
      .catch(() => { if (alive) setVerbs([]); })
      .finally(() => { if (alive) setVerbsLoading(false); });
    return () => { alive = false; };
  }, [source, verbQuery]);

  const addItems = useCallback((rows: Array<Omit<DraftItem, 'uid'>>) => {
    setSelected((current) => {
      const byUid = new Map(current.map((item) => [item.uid, item]));
      for (const row of rows) {
        const uid = draftUid(row);
        if (!byUid.has(uid)) byUid.set(uid, { ...row, uid });
      }
      return [...byUid.values()];
    });
  }, []);

  /** Слово всегда уходит с примерами: каждый пример — отдельный слот качества. */
  const wordItems = useCallback(
    (
      wordId: number,
      label: string,
      sourceId: string,
      type: 'word' | 'cefr' | 'grammar' | 'warehouse',
      translation = '',
      sentences: Array<{ en: string; ru?: string }> = [],
    ): Array<Omit<DraftItem, 'uid'>> => {
      const rows: Array<Omit<DraftItem, 'uid'>> = [
        { type, word_id: wordId, source_id: sourceId, label, detail: translation },
      ];
      sentences.slice(0, 3).forEach((sentence, index) => {
        rows.push({
          type: 'sentence',
          word_id: wordId,
          sentence_index: index,
          source_id: sourceId,
          label: sentence.en,
          detail: sentence.ru || '',
        });
      });
      return rows;
    },
    [],
  );

  const fetchSentences = useCallback(async (wordId: number) => {
    try {
      const card = await wordById(wordId);
      return card.sentences ?? [];
    } catch {
      return [];
    }
  }, []);

  const removeWord = useCallback(
    (type: DraftItem['type'], sourceId: string, wordId: number) => {
      setSelected((current) =>
        current.filter(
          (item) =>
            !(item.type === type && item.source_id === sourceId && item.word_id === wordId),
        ),
      );
    },
    [],
  );

  const isSelectedWord = useCallback(
    (
      type: 'word' | 'cefr' | 'grammar' | 'warehouse',
      sourceId: string,
      wordId: number,
      label: string,
      translation = '',
    ) => selectedUids.has(draftUid(wordItems(wordId, label, sourceId, type, translation)[0])),
    [selectedUids, wordItems],
  );

  const addWord = useCallback(
    async (
      wordId: number | undefined,
      label: string,
      sourceId: string,
      type: 'word' | 'cefr' | 'grammar' | 'warehouse',
      translation = '',
      sentences?: Array<{ en: string; ru?: string }>,
    ) => {
      if (!wordId) return;
      const examples = sentences?.length ? sentences : await fetchSentences(wordId);
      addItems(wordItems(wordId, label, sourceId, type, translation, examples));
    },
    [addItems, fetchSentences, wordItems],
  );

  /** Повторное нажатие снимает слово вместе со всеми его примерами. */
  const toggleWord = useCallback(
    async (
      wordId: number | undefined,
      label: string,
      sourceId: string,
      type: 'word' | 'cefr' | 'warehouse',
      translation = '',
      sentences?: Array<{ en: string; ru?: string }>,
    ) => {
      if (!wordId) return;
      if (isSelectedWord(type, sourceId, wordId, label, translation)) {
        removeWord(type, sourceId, wordId);
        return;
      }
      await addWord(wordId, label, sourceId, type, translation, sentences);
    },
    [addWord, isSelectedWord, removeWord],
  );

  /** Пачка до 10 слов: каждое приносит до трёх предложений, без ручного перебора. */
  const addBatch = useCallback(
    async (rows: BatchRow[], type: 'word' | 'cefr' | 'warehouse', sourceId: string) => {
      const fresh = rows
        .filter((row) => !isSelectedWord(type, sourceId, row.id, row.word, row.translation || row.ru || ''))
        .slice(0, 10);
      if (!fresh.length) {
        setError('Все слова этого экрана уже добавлены. Листайте дальше или измените поиск.');
        return;
      }
      const prepared = await Promise.all(
        fresh.map(async (row) => ({
          row,
          sentences: row.sentences?.length ? row.sentences : await fetchSentences(row.id),
        })),
      );
      const items = prepared.flatMap(({ row, sentences }) =>
        wordItems(row.id, row.word, sourceId, type, row.translation || row.ru || '', sentences),
      );
      if (selected.length + items.length > 100) {
        setError('В задании максимум 100 пунктов. Уберите часть слов и повторите.');
        return;
      }
      addItems(items);
      setError(null);
    },
    [addItems, fetchSentences, isSelectedWord, selected.length, wordItems],
  );

  const addLesson = useCallback(
    async (row: GrammarLessonRow) => {
      addItems([
        {
          type: 'grammar',
          source_id: row.id,
          label: `${row.id.toUpperCase()} · ${row.title}`,
          detail: row.summary || row.en || '',
        },
      ]);
      try {
        const lesson = await grammarLesson(row.id);
        await Promise.all(
          (lesson.vocabulary ?? [])
            .filter((v) => v.id)
            .slice(0, 12)
            .map((v) =>
              addWord(
                v.id,
                v.word || v.slug || '',
                row.id,
                'grammar',
                v.ru || v.translation || '',
              ),
            ),
        );
      } catch {
        // Урок всё равно добавлен — слова можно выбрать из других вкладок.
      }
    },
    [addItems, addWord],
  );

  /** Плюсик на глаголе берёт всю глубину: сам глагол и все 12 времён с примерами. */
  const addVerb = useCallback(
    async (row: VerbSummary) => {
      try {
        const detail = await englishVerb(row.lemma);
        const base: Array<Omit<DraftItem, 'uid'>> = [{
          type: 'verb',
          source_id: row.lemma,
          label: row.lemma,
          detail: [row.ru, row.v2, row.v3, row.ing].filter(Boolean).join(' · '),
        }];
        const tenses: Array<Omit<DraftItem, 'uid'>> = detail.tenses.map((tense) => ({
          type: 'verb',
          source_id: row.lemma,
          label: `${tense.tense_ru} · ${tense.en}`,
          detail: tense.example?.en || tense.hint || '',
          meta: { key: tense.key },
        }));
        addItems([...base, ...tenses]);
      } catch {
        setError('Не удалось загрузить формы глагола.');
      }
    },
    [addItems],
  );

  /** Урок и глагол тоже снимаются повторным нажатием — вместе со своими пунктами. */
  const toggleLesson = useCallback(
    async (row: GrammarLessonRow) => {
      const uid = draftUid({
        type: 'grammar',
        source_id: row.id,
        label: `${row.id.toUpperCase()} · ${row.title}`,
        detail: row.summary || row.en || '',
      });
      if (selectedUids.has(uid)) {
        setSelected((current) =>
          current.filter((item) => !(item.type === 'grammar' && item.source_id === row.id)),
        );
        return;
      }
      await addLesson(row);
    },
    [addLesson, selectedUids],
  );

  const toggleVerb = useCallback(
    (row: VerbSummary) => {
      if (selectedUids.has(draftUid({
        type: 'verb',
        source_id: row.lemma,
        label: row.lemma,
        detail: [row.ru, row.v2, row.v3, row.ing].filter(Boolean).join(' · '),
      }))) {
        setSelected((current) =>
          current.filter((item) => !(item.type === 'verb' && item.source_id === row.lemma)),
        );
        return;
      }
      void addVerb(row);
    },
    [addVerb, selectedUids],
  );

  const remove = (uid: string) =>
    setSelected((current) => current.filter((item) => item.uid !== uid));

  const save = async () => {
    if (!title.trim()) {
      setError('Дайте заданию название.');
      return;
    }
    if (!selected.length) {
      setError('Выберите хотя бы один пункт.');
      return;
    }
    if (isTeacher) {
      if (targetId === null) {
        setError('Выберите ученика.');
        return;
      }
    }
    setBusy(true);
    setError(null);
    const body: PracticeTaskInput = {
      title: title.trim(),
      note: note.trim(),
      pilot_id: targetId ?? undefined,
      set_id: setId,
      items: selected.map(({ uid: _uid, ...item }) => item),
      word_ids: [...new Set(selected.map((i) => i.word_id).filter((id): id is number => !!id))].slice(0, 50),
      goal,
      deadline: deadline.trim(),
    };
    try {
      if (editId) await updatePracticeTask(editId, body);
      else await createPracticeTask(body);
      navigation.goBack();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Не удалось сохранить задание.');
    } finally {
      setBusy(false);
    }
  };

  const levelUnlocked = levels.find((row) => row.id === level)?.unlocked !== false;
  const shownLessons = lessons
    .filter((row) => lessonLevel === 'all' || row.level === lessonLevel)
    .slice(0, lessonVisible);
  const lessonLevels = ['all', ...new Set(lessons.map((row) => row.level).filter(Boolean))];

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>{editId ? 'Изменить задание' : 'Новое задание'}</Text>
        <Text style={styles.lead}>
          Три шага: назвать задание, добавить материал и поставить цель повторений. Всё берётся
          из общего сервера — второй копии словаря здесь нет.
        </Text>

        <Step number="1" title="Задание" hint="Название, адресат и срок." />
        <Text style={styles.label}>НАЗВАНИЕ</Text>
        <TextInput
          style={styles.input}
          value={title}
          onChangeText={setTitle}
          placeholder="Например, слова и примеры на неделю"
          placeholderTextColor={colors.muted}
        />

        <Text style={styles.label}>ЗАМЕТКА</Text>
        <TextInput
          style={[styles.input, styles.note]}
          value={note}
          onChangeText={setNote}
          placeholder="Что важно?"
          placeholderTextColor={colors.muted}
          multiline
        />

        <Text style={styles.label}>{isTeacher ? 'УЧЕНИК' : 'КОМУ'}</Text>
        <View style={styles.row}>
          {!isTeacher ? (
            <Pressable
              style={[styles.chip, targetId === null && styles.chipActive]}
              onPress={() => setTargetId(null)}
            >
              <Text style={[styles.chipText, targetId === null && styles.chipTextActive]}>Себе</Text>
            </Pressable>
          ) : null}
          {roster.map((row) => (
            <Pressable
              key={row.id}
              style={[styles.chip, targetId === row.id && styles.chipActive]}
              onPress={() => setTargetId(row.id)}
            >
              <Text style={[styles.chipText, targetId === row.id && styles.chipTextActive]}>
                {row.display_name || row.callsign}
              </Text>
            </Pressable>
          ))}
        </View>
        {isTeacher && !roster.length ? (
          <Text style={styles.hint}>Учеников пока нет — добавьте их в группе.</Text>
        ) : null}

        <Text style={styles.label}>СРОК (НЕОБЯЗАТЕЛЬНО)</Text>
        <TextInput
          style={styles.input}
          value={deadline}
          onChangeText={setDeadline}
          placeholder="ГГГГ-ММ-ДД"
          placeholderTextColor={colors.muted}
          autoCapitalize="none"
        />

        <Step
          number="2"
          title="Материал"
          hint="Тап по слову — добавить, повторный тап — снять выделение. Кнопка «Добавить 10» берёт пачку сразу."
        />
        <Text style={styles.label}>ИСТОЧНИК</Text>
        <View style={styles.row}>
          {SOURCES.map((tab) => (
            <Pressable
              key={tab.id}
              style={[styles.chip, source === tab.id && styles.chipActive]}
              onPress={() => setSource(tab.id)}
            >
              <Text style={[styles.chipText, source === tab.id && styles.chipTextActive]}>
                {tab.label}
              </Text>
            </Pressable>
          ))}
        </View>

        {source === 'frequency' ? (
          <>
            <Text style={styles.hint}>Слова берутся из сервера, замки проверяет сервер.</Text>
            <View style={styles.row}>
              {sets.map((s) => {
                const locked = s.unlocked === false;
                return (
                  <Pressable
                    key={s.id}
                    style={[styles.chip, setId === s.id && !locked && styles.chipActive, locked && styles.chipLocked]}
                    disabled={locked}
                    onPress={() => setSetId(s.id)}
                  >
                    <Text style={[styles.chipText, setId === s.id && !locked && styles.chipTextActive]}>
                      {locked ? '🔒 ' : ''}{s.title || s.name || s.id}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <View style={styles.searchRow}>
              <TextInput
                style={[styles.input, styles.searchInput]}
                value={query}
                onChangeText={setQuery}
                placeholder="Найти слово в наборе"
                placeholderTextColor={colors.muted}
                autoCapitalize="none"
                returnKeyType="search"
              />
            </View>
            {freqLoading ? <ActivityIndicator color={colors.accent} /> : null}
            {freqWords.length ? (
              <Pressable
                style={styles.batchButton}
                onPress={() => void addBatch(freqWords, 'word', setId)}
              >
                <Text style={styles.batchText}>ДОБАВИТЬ 10 СЛОВ С ПРИМЕРАМИ</Text>
              </Pressable>
            ) : null}
            {freqWords.map((row) => {
              const uid = draftUid({
                type: 'word', word_id: row.id, source_id: setId,
                label: row.word, detail: row.translation || row.ru || '',
              });
              return (
                <Pressable
                  key={`f-${row.id}`}
                  style={[styles.wordRow, selectedUids.has(uid) && styles.wordRowActive]}
                  onPress={() => void toggleWord(row.id, row.word, setId, 'word', row.translation || row.ru || '')}
                >
                  <View style={styles.wordText}>
                    <Text style={styles.wordEn}>{row.word}</Text>
                    <Text style={styles.muted}>{row.translation || row.ru || 'слово + примеры'}</Text>
                  </View>
                  <Text style={styles.check}>{selectedUids.has(uid) ? '✓' : '＋'}</Text>
                </Pressable>
              );
            })}
          </>
        ) : null}

        {source === 'cefr' ? (
          <>
            <Text style={styles.hint}>Цепочка A1 → C2: следующий уровень требует 80% предыдущего.</Text>
            <View style={styles.row}>
              {levels.map((row) => (
                <Pressable
                  key={row.id}
                  style={[styles.chip, level === row.id && row.unlocked && styles.chipActive, !row.unlocked && styles.chipLocked]}
                  disabled={!row.unlocked}
                  onPress={() => { setLevel(row.id); setCefrPage(0); }}
                >
                  <Text style={[styles.chipText, level === row.id && row.unlocked && styles.chipTextActive]}>
                    {row.unlocked ? '' : '🔒 '}{row.id}
                  </Text>
                </Pressable>
              ))}
            </View>
            {!levelUnlocked ? <Text style={styles.error}>Уровень закрыт: {levels.find((r) => r.id === level)?.hint}</Text> : null}
            {cefrLoading ? <ActivityIndicator color={colors.accent} /> : null}
            {cefrRows.length ? (
              <Pressable
                style={styles.batchButton}
                onPress={() => void addBatch(cefrRows, 'cefr', level)}
              >
                <Text style={styles.batchText}>ДОБАВИТЬ 10 СЛОВ С ПРИМЕРАМИ</Text>
              </Pressable>
            ) : null}
            {cefrRows.map((row, index) => {
              const label = row.word || row.slug || `#${row.id}`;
              const uid = draftUid({
                type: 'cefr', word_id: row.id, source_id: level,
                label, detail: row.ru || row.translation || '',
              });
              return (
                <Pressable
                  key={`c-${row.id || index}`}
                  style={[styles.wordRow, selectedUids.has(uid) && styles.wordRowActive]}
                  onPress={() => void toggleWord(row.id, label, level, 'cefr', row.ru || row.translation || '')}
                >
                  <View style={styles.wordText}>
                    <Text style={styles.wordEn}>{label}</Text>
                    <Text style={styles.muted}>{row.ru || row.translation || level}</Text>
                  </View>
                  <Text style={styles.check}>{selectedUids.has(uid) ? '✓' : '＋'}</Text>
                </Pressable>
              );
            })}
            {cefrPage + 1 < cefrPages ? (
              <Pressable style={styles.more} onPress={() => setCefrPage((p) => p + 1)}>
                <Text style={styles.moreText}>Ещё слова · {cefrPage + 1}/{cefrPages}</Text>
              </Pressable>
            ) : null}
          </>
        ) : null}

        {source === 'grammar' ? (
          <>
            <Text style={styles.hint}>Урок Мёрфи добавляется целиком вместе со словарём урока.</Text>
            <View style={styles.row}>
              {lessonLevels.map((row) => (
                <Pressable
                  key={row}
                  style={[styles.chip, lessonLevel === row && styles.chipActive]}
                  onPress={() => { setLessonLevel(row); setLessonVisible(12); }}
                >
                  <Text style={[styles.chipText, lessonLevel === row && styles.chipTextActive]}>
                    {row === 'all' ? 'Все' : row}
                  </Text>
                </Pressable>
              ))}
            </View>
            {shownLessons.map((row) => {
              const uid = draftUid({
                type: 'grammar', source_id: row.id,
                label: `${row.id.toUpperCase()} · ${row.title}`, detail: row.summary || '',
              });
              return (
                <Pressable
                  key={row.id}
                  style={[styles.wordRow, selectedUids.has(uid) && styles.wordRowActive]}
                  onPress={() => void toggleLesson(row)}
                >
                  <View style={styles.wordText}>
                    <Text style={styles.wordEn}>{row.id.toUpperCase()} · {row.title}</Text>
                    <Text style={styles.muted}>{row.level} · {row.module} · слов: {row.theory_count}</Text>
                  </View>
                  <Text style={styles.check}>{selectedUids.has(uid) ? '✓' : '＋'}</Text>
                </Pressable>
              );
            })}
            {shownLessons.length < lessons.filter((r) => lessonLevel === 'all' || r.level === lessonLevel).length ? (
              <Pressable style={styles.more} onPress={() => setLessonVisible((n) => n + 12)}>
                <Text style={styles.moreText}>Показать ещё уроки</Text>
              </Pressable>
            ) : null}
          </>
        ) : null}

        {source === 'warehouse' ? (
          <>
            <Text style={styles.hint}>Карточки склада: вместе со словом добавляются его примеры.</Text>
            <View style={styles.row}>
              {WAREHOUSE_STATES.map((tab) => (
                <Pressable
                  key={tab.id}
                  style={[styles.chip, whState === tab.id && styles.chipActive]}
                  onPress={() => setWhState(tab.id)}
                >
                  <Text style={[styles.chipText, whState === tab.id && styles.chipTextActive]}>{tab.label}</Text>
                </Pressable>
              ))}
            </View>
            {whLoading ? <ActivityIndicator color={colors.accent} /> : null}
            {whRows.length ? (
              <Pressable
                style={styles.batchButton}
                onPress={() => void addBatch(whRows, 'warehouse', whState)}
              >
                <Text style={styles.batchText}>ДОБАВИТЬ 10 СЛОВ С ПРИМЕРАМИ</Text>
              </Pressable>
            ) : null}
            {whRows.map((row) => {
              const uid = draftUid({
                type: 'warehouse', word_id: row.id, source_id: whState,
                label: row.word, detail: row.translation || '',
              });
              return (
                <Pressable
                  key={`w-${row.id}`}
                  style={[styles.wordRow, selectedUids.has(uid) && styles.wordRowActive]}
                  onPress={() =>
                    void toggleWord(
                      row.id, row.word, whState, 'warehouse', row.translation || '',
                      row.sentences,
                    )
                  }
                >
                  <View style={styles.wordText}>
                    <Text style={styles.wordEn}>{row.word}</Text>
                    <Text style={styles.muted}>
                      {row.translation || 'без перевода'} · качество {row.q_filled ?? 0}/{row.q_goal ?? 0}
                    </Text>
                  </View>
                  <Text style={styles.check}>{selectedUids.has(uid) ? '✓' : '＋'}</Text>
                </Pressable>
              );
            })}
          </>
        ) : null}

        {source === 'verbs' ? (
          <>
            <Text style={styles.hint}>
              Плюсик справа добавляет глагол со всеми 12 временами: каждое время — отдельный слот
              качества. Повторный тап снимает выделение.
            </Text>
            <View style={styles.searchRow}>
              <TextInput
                style={[styles.input, styles.searchInput]}
                value={verbQuery}
                onChangeText={setVerbQuery}
                placeholder="Найти глагол"
                placeholderTextColor={colors.muted}
                autoCapitalize="none"
                returnKeyType="search"
              />
            </View>
            {verbsLoading ? <ActivityIndicator color={colors.accent} /> : null}
            {verbs.map((row) => {
              const uid = draftUid({
                type: 'verb', source_id: row.lemma, label: row.lemma,
                detail: [row.ru, row.v2, row.v3].filter(Boolean).join(' · '),
              });
              return (
                <View key={row.lemma} style={styles.wordRow}>
                  <Pressable
                    style={styles.wordText}
                    onPress={() => toggleVerb(row)}
                  >
                    <Text style={styles.wordEn}>{row.lemma}</Text>
                    <Text style={styles.muted}>
                      {[row.ru, row.v2, row.v3, row.ing].filter(Boolean).join(' · ')}
                    </Text>
                  </Pressable>
                  <Pressable
                    style={styles.checkButton}
                    onPress={() => toggleVerb(row)}
                    accessibilityLabel={selectedUids.has(uid) ? 'Снять глагол' : 'Добавить глагол'}
                  >
                    <Text style={styles.check}>{selectedUids.has(uid) ? '✓' : '＋'}</Text>
                  </Pressable>
                </View>
              );
            })}
          </>
        ) : null}

        {selected.length ? (
          <View style={styles.selectedBox}>
            <View style={styles.selectedHead}>
              <Text style={styles.selectedTitle}>ВЫБРАНО · {selectionSummary}</Text>
              <Pressable onPress={() => setSelected([])}>
                <Text style={styles.clear}>Снять всё</Text>
              </Pressable>
            </View>
            <Text style={styles.hint}>
              Нажмите строку, чтобы снять выделение. Каждое предложение со словом — отдельный слот.
            </Text>
            {selected.slice(0, 40).map((item) => (
              <Pressable key={item.uid} style={styles.pickRow} onPress={() => remove(item.uid)}>
                <Text style={styles.pickType}>{item.type === 'sentence' ? 'ПРИМЕР' : item.type.toUpperCase()}</Text>
                <Text style={styles.pickLabel} numberOfLines={1}>{item.label}</Text>
                <Text style={styles.pickRemove}>×</Text>
              </Pressable>
            ))}
            {selected.length > 40 ? (
              <Text style={styles.muted}>…и ещё {selected.length - 40}</Text>
            ) : null}
          </View>
        ) : null}

        <Step
          number="3"
          title="Цель повторений"
          hint="Сколько качественных повторений нужно по каждому выбранному слоту."
        />
        <Text style={styles.label}>КАЧЕСТВЕННЫХ ПОВТОРЕНИЙ НА СЛОВО И ПРИМЕР</Text>
        <View style={styles.row}>
          {GOALS.map((n) => (
            <Pressable
              key={n}
              style={[styles.chip, goal === n && styles.chipActive]}
              onPress={() => setGoal(n)}
            >
              <Text style={[styles.chipText, goal === n && styles.chipTextActive]}>{n}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={styles.hint}>
          Зачёт — оценка ≥ 80%. Слово и каждое предложение с ним считаются отдельно: чтобы
          отработать произношение в контексте, повторите предложение нужное число раз.
        </Text>

        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Pressable
          style={[styles.save, busy && styles.saveBusy]}
          onPress={() => void save()}
          disabled={busy}
        >
          <Text style={styles.saveText}>
            {busy ? 'Сохраняем…' : editId ? 'СОХРАНИТЬ' : 'СОЗДАТЬ ЗАДАНИЕ'}
          </Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

type CefrLevelDetailRow = {
  id: number;
  word: string;
  slug: string;
  ru?: string;
  translation?: string;
};

const makeStyles = () => StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: gap.large, paddingBottom: 40 },
  title: { color: colors.text, fontSize: font.title, fontWeight: '700' },
  lead: { color: colors.muted, fontSize: font.body, lineHeight: 24, marginTop: 6, marginBottom: gap.large },
  step: { alignItems: 'center', flexDirection: 'row', gap: gap.medium, marginTop: gap.large },
  stepNumber: {
    alignItems: 'center',
    backgroundColor: colors.accent,
    borderRadius: shape.card,
    height: 28,
    justifyContent: 'center',
    width: 28,
  },
  stepNumberText: { color: colors.onAccent, fontSize: font.body, fontWeight: '700' },
  stepText: { flexShrink: 1 },
  stepTitle: { color: colors.text, fontSize: font.body, fontWeight: '700' },
  label: { color: colors.muted, fontSize: font.caption, fontWeight: '700', letterSpacing: 1, marginTop: gap.medium, marginBottom: 6 },
  batchButton: {
    alignItems: 'center',
    backgroundColor: colors.cardAlt,
    borderColor: colors.accent,
    borderRadius: shape.button,
    borderWidth: shape.border,
    marginTop: gap.small,
    paddingVertical: 10,
  },
  batchText: { color: colors.accent, fontSize: font.caption, fontWeight: '700' },
  hint: { color: colors.muted, fontSize: font.caption, lineHeight: 20, marginTop: 6 },
  input: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderRadius: shape.card,
    borderWidth: shape.border,
    color: colors.text,
    fontSize: font.body,
    paddingHorizontal: gap.medium,
    paddingVertical: 13,
  },
  note: { minHeight: 70 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: gap.small },
  chip: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderRadius: shape.card,
    borderWidth: shape.border,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  chipActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipLocked: { opacity: 0.55 },
  chipText: { color: colors.muted, fontSize: font.caption, fontWeight: '700' },
  chipTextActive: { color: colors.onAccent },
  searchRow: { flexDirection: 'row', gap: gap.small, marginTop: gap.medium },
  searchInput: { flex: 1 },
  wordRow: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderRadius: shape.card,
    borderWidth: shape.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: gap.small,
    paddingHorizontal: gap.medium,
    paddingVertical: 12,
  },
  wordRowActive: { backgroundColor: colors.accentSoft, borderColor: colors.accent },
  wordText: { flexShrink: 1 },
  wordEn: { color: colors.text, fontSize: font.body, fontWeight: '700' },
  muted: { color: colors.muted, fontSize: font.caption, lineHeight: 20, marginTop: 2 },
  check: { color: colors.accent, fontSize: font.heading, fontWeight: '700', marginLeft: gap.small },
  smallButton: {
    backgroundColor: colors.cardAlt,
    borderColor: colors.line,
    borderRadius: shape.button,
    borderWidth: shape.border,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  smallButtonText: { color: colors.accent, fontSize: font.caption, fontWeight: '700' },
  checkButton: { alignItems: 'center', justifyContent: 'center', minWidth: 28, paddingVertical: 8 },
  more: { alignItems: 'center', marginTop: gap.medium, paddingVertical: 12 },
  moreText: { color: colors.accent, fontSize: font.caption, fontWeight: '700' },
  selectedBox: { backgroundColor: colors.cardAlt, borderRadius: shape.card, marginTop: gap.medium, padding: gap.medium },
  selectedHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: gap.small },
  selectedTitle: { color: colors.accent, fontSize: font.caption, fontWeight: '700' },
  clear: { color: colors.muted, fontSize: font.caption, textDecorationLine: 'underline' },
  pickRow: { flexDirection: 'row', alignItems: 'center', gap: gap.small, paddingVertical: 6 },
  pickType: { color: colors.accent, fontSize: 10, fontWeight: '700', width: 74 },
  pickLabel: { color: colors.text, fontSize: font.caption, flexShrink: 1 },
  pickRemove: { color: colors.muted, fontSize: font.body, marginLeft: 'auto' },
  error: { color: colors.danger, fontSize: font.caption, lineHeight: 20, marginTop: gap.medium },
  save: { backgroundColor: colors.accent, borderRadius: shape.card, marginTop: gap.large, paddingVertical: 16, alignItems: 'center' },
  saveBusy: { opacity: 0.6 },
  saveText: { color: colors.onAccent, fontSize: font.body, fontWeight: '700' },
});
