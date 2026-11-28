import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  createPracticeTask,
  englishSets,
  pilotRoster,
  practiceTask,
  setWords as fetchSetWords,
  updatePracticeTask,
  type EnglishSet,
  type RosterRow,
  type SetWordRow,
} from '../api/client';
import type { RootStack } from '../navigation/types';
import { colors, gap, type as font } from '../theme';

type Props = NativeStackScreenProps<RootStack, 'TaskEditor'>;

const GOALS = [1, 2, 3, 5, 10, 15, 20];

/**
 * Один конструктор на двоих: пилот собирает задание себе, преподаватель — ученику.
 * Слова не копируются: берём id из общего словаря через /api/english/set/{id}.
 */
export function TaskEditorScreen({ route, navigation }: Props) {
  const editId = route.params?.id;
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [setId, setSetId] = useState('top-3000');
  const [targetId, setTargetId] = useState<number | null>(null);
  const [goal, setGoal] = useState(2);
  const [deadline, setDeadline] = useState('');
  const [sets, setSets] = useState<EnglishSet[]>([]);
  const [roster, setRoster] = useState<RosterRow[]>([]);
  const [words, setWords] = useState<SetWordRow[]>([]);
  const [selected, setSelected] = useState<SetWordRow[]>([]);
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [loadingWords, setLoadingWords] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void englishSets()
      .then((rows) => {
        setSets(rows);
        const current = rows.find((s) => s.id === setId);
        const firstOpen = rows.find((s) => s.unlocked !== false);
        if (!editId && current?.unlocked === false && firstOpen) setSetId(firstOpen.id);
      })
      .catch(() => undefined);
    void pilotRoster().then((rows) => setRoster(rows)).catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!editId) return;
    let alive = true;
    void practiceTask(editId)
      .then((task) => {
        if (!alive) return;
        setTitle(task.title);
        setNote(task.note || '');
        setSetId(task.set_id || 'top-3000');
        setTargetId(task.role === 'own' ? null : task.pilot_id);
        setGoal(task.goal);
        setDeadline(task.deadline || '');
        setSelected(task.words.map((w) => ({ id: w.word_id, word: w.word })));
      })
      .catch(() => { if (alive) setError('Не удалось открыть задание.'); });
    return () => { alive = false; };
  }, [editId]);

  const loadWords = useCallback(() => {
    let alive = true;
    setLoadingWords(true);
    void fetchSetWords(setId, { q: query.trim(), limit: 24 })
      .then((data) => { if (alive) setWordsList(data.items ?? []); })
      .catch(() => { if (alive) setWordsList([]); })
      .finally(() => { if (alive) setLoadingWords(false); });
    return () => { alive = false; };
  }, [setId, query]);

  // Имя функции не должно спорить с состоянием слов набора.
  function setWordsList(rows: SetWordRow[]) {
    setWords(rows);
  }

  useEffect(() => {
    const cancel = loadWords();
    return cancel;
  }, [loadWords]);

  const toggle = (row: SetWordRow) => {
    setSelected((current) =>
      current.some((w) => w.id === row.id)
        ? current.filter((w) => w.id !== row.id)
        : [...current, row],
    );
  };

  const save = async () => {
    if (!title.trim()) {
      setError('Дайте заданию название.');
      return;
    }
    if (!selected.length) {
      setError('Выберите хотя бы одно слово.');
      return;
    }
    setBusy(true);
    setError(null);
    const body = {
      title: title.trim(),
      note: note.trim(),
      pilot_id: targetId ?? undefined,
      set_id: setId,
      word_ids: selected.map((w) => w.id),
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

  const selectedIds = new Set(selected.map((w) => w.id));

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>{editId ? 'Изменить задание' : 'Новое задание'}</Text>
        <Text style={styles.lead}>
          Выберите слова из общего словаря, цель по качественным повторениям и кому назначить.
        </Text>

        <Text style={styles.label}>НАЗВАНИЕ</Text>
        <TextInput
          style={styles.input}
          value={title}
          onChangeText={setTitle}
          placeholder="Например, слова на неделю"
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

        <Text style={styles.label}>КОМУ</Text>
        <View style={styles.row}>
          <Pressable
            style={[styles.chip, targetId === null && styles.chipActive]}
            onPress={() => setTargetId(null)}
          >
            <Text style={[styles.chipText, targetId === null && styles.chipTextActive]}>Себе</Text>
          </Pressable>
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

        <Text style={styles.label}>КАЧЕСТВЕННЫХ ПОВТОРЕНИЙ НА СЛОВО</Text>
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
        <Text style={styles.hint}>Зачёт — оценка произношения ≥ 80%.</Text>

        <Text style={styles.label}>СРОК (НЕОБЯЗАТЕЛЬНО)</Text>
        <TextInput
          style={styles.input}
          value={deadline}
          onChangeText={setDeadline}
          placeholder="ГГГГ-ММ-ДД"
          placeholderTextColor={colors.muted}
          autoCapitalize="none"
        />

        <Text style={styles.label}>НАБОР СЛОВ</Text>
        <Text style={styles.hint}>Слова берутся из сервера — второй копии словаря здесь нет.</Text>
        <View style={styles.row}>
          {sets.map((s) => {
            const locked = s.unlocked === false;
            return (
              <Pressable
                key={s.id}
                style={[
                  styles.chip,
                  setId === s.id && !locked && styles.chipActive,
                  locked && styles.chipLocked,
                ]}
                disabled={locked}
                onPress={() => { setSetId(s.id); setSelected([]); }}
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
            onSubmitEditing={loadWords}
            placeholder="Найти слово в наборе"
            placeholderTextColor={colors.muted}
            autoCapitalize="none"
            returnKeyType="search"
          />
          <Pressable style={styles.searchButton} onPress={loadWords}>
            <Text style={styles.searchButtonText}>Найти</Text>
          </Pressable>
        </View>

        {loadingWords ? <ActivityIndicator color={colors.accent} /> : null}
        {words.map((row) => (
          <Pressable
            key={row.id}
            style={[styles.wordRow, selectedIds.has(row.id) && styles.wordRowActive]}
            onPress={() => toggle(row)}
          >
            <View style={styles.wordText}>
              <Text style={styles.wordEn}>{row.word}</Text>
              {row.translation || row.ru ? (
                <Text style={styles.muted}>{row.translation || row.ru}</Text>
              ) : null}
            </View>
            <Text style={styles.check}>{selectedIds.has(row.id) ? '✓' : '＋'}</Text>
          </Pressable>
        ))}

        {selected.length ? (
          <View style={styles.selectedBox}>
            <Text style={styles.label}>ВЫБРАНО · {selected.length}</Text>
            <Text style={styles.muted}>{selected.map((w) => w.word).join(', ')}</Text>
          </View>
        ) : null}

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

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: gap.large, paddingBottom: 40 },
  title: { color: colors.text, fontSize: font.title, fontWeight: '700' },
  lead: { color: colors.muted, fontSize: font.body, lineHeight: 24, marginTop: 6, marginBottom: gap.large },
  label: { color: colors.muted, fontSize: font.caption, fontWeight: '700', letterSpacing: 1, marginTop: gap.medium, marginBottom: 6 },
  hint: { color: colors.muted, fontSize: font.caption, lineHeight: 20, marginTop: 6 },
  input: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderRadius: 14,
    borderWidth: 1,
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
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  chipActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipLocked: { opacity: 0.55 },
  chipText: { color: colors.muted, fontSize: font.caption, fontWeight: '700' },
  chipTextActive: { color: colors.bg },
  searchRow: { flexDirection: 'row', gap: gap.small, marginTop: gap.medium },
  searchInput: { flex: 1 },
  searchButton: { backgroundColor: colors.accent, borderRadius: 14, justifyContent: 'center', paddingHorizontal: 14 },
  searchButtonText: { color: colors.bg, fontSize: font.caption, fontWeight: '700' },
  wordRow: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: gap.small,
    paddingHorizontal: gap.medium,
    paddingVertical: 12,
  },
  wordRowActive: { backgroundColor: colors.accentDark, borderColor: colors.accent },
  wordText: { flexShrink: 1 },
  wordEn: { color: colors.text, fontSize: font.body, fontWeight: '700' },
  muted: { color: colors.muted, fontSize: font.caption, lineHeight: 20, marginTop: 2 },
  check: { color: colors.accent, fontSize: font.heading, fontWeight: '700', marginLeft: gap.small },
  selectedBox: { backgroundColor: colors.cardAlt, borderRadius: 14, marginTop: gap.medium, padding: gap.medium },
  error: { color: colors.danger, fontSize: font.caption, lineHeight: 20, marginTop: gap.medium },
  save: { backgroundColor: colors.accent, borderRadius: 14, marginTop: gap.large, paddingVertical: 16, alignItems: 'center' },
  saveBusy: { opacity: 0.6 },
  saveText: { color: colors.bg, fontSize: font.body, fontWeight: '700' },
});
