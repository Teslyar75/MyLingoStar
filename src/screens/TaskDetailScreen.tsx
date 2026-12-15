import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../i18n/T';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  deletePracticeTask,
  practiceTask,
  type PracticeItem,
  type PracticeItemType,
  type PracticeTask,
} from '../api/client';
import type { RootStack } from '../navigation/types';
import { colors, shape, gap, type as font, useSkinStyles } from '../theme';

type Props = NativeStackScreenProps<RootStack, 'TaskDetail'>;

const ROLE: Record<PracticeTask['role'], string> = {
  own: 'своё задание',
  created: 'назначено ученику',
  assigned: 'назначено мне',
};

const TYPE_LABEL: Record<PracticeItemType, string> = {
  word: 'СЛОВО',
  sentence: 'ПРИМЕР',
  cefr: 'УРОВЕНЬ',
  grammar: 'УРОК',
  warehouse: 'СКЛАД',
  verb: 'ГЛАГОЛ',
};

/** Карточка задания: каждое слово и каждый пример имеют свой счёт повторений. */
export function TaskDetailScreen({ route, navigation }: Props) {
  const styles = useSkinStyles(makeStyles);
  const id = route.params?.id ?? 0;
  const [task, setTask] = useState<PracticeTask | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      void practiceTask(id)
        .then((data) => { if (alive) { setTask(data); setError(null); } })
        .catch(() => { if (alive) setError('Не удалось открыть задание.'); });
      return () => { alive = false; };
    }, [id]),
  );

  const remove = async () => {
    try {
      await deletePracticeTask(id);
      navigation.goBack();
    } catch {
      setError('Не удалось удалить задание.');
    }
  };

  const editable = task?.role === 'own' || task?.role === 'created';
  const items = task?.items ?? [];
  const pct = task ? Math.min(100, Math.round(task.pct ?? (100 * task.done_items) / Math.max(1, task.total_items))) : 0;
  const qualityPct = task
    ? Math.min(100, Math.round((task.good_total / Math.max(1, task.need_total)) * 100))
    : 0;
  const attempts = items.reduce((sum, item) => sum + (item.attempts || 0), 0);

  const baseKeyFor = (wordId: number): string | undefined =>
    items.find(
      (item) =>
        item.word_id === wordId &&
        item.type !== 'sentence',
    )?.key;

  const sentenceKeysFor = (wordId: number): string[] =>
    items
      .filter((item) => item.type === 'sentence' && item.word_id === wordId)
      .sort((a, b) => (a.sentence_index ?? 0) - (b.sentence_index ?? 0))
      .map((item) => item.key);

  const openItem = (item: PracticeItem) => {
    if (!task) return;
    if (item.type === 'grammar' && item.source_id) {
      navigation.navigate('GrammarLesson', { id: item.source_id, title: item.label });
      return;
    }
    if (item.type === 'warehouse') {
      navigation.navigate('Warehouse');
      return;
    }
    const parent = items.find(
      (row) =>
        row.word_id === item.word_id &&
        row.type !== 'sentence',
    );
    const parentWord = task.words.find((word) => word.word_id === item.word_id);
    navigation.navigate('Scanner', {
      word: parentWord?.word || item.source_id || item.label,
      taskId: task.id,
      practiceWordId: item.word_id ?? undefined,
      itemKey: item.type === 'sentence' ? item.key : parent?.key || item.key,
      sentenceKeys: item.type === 'sentence' ? [item.key] : sentenceKeysFor(item.word_id ?? 0),
    });
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        {!task ? (
          error ? <Text style={styles.error}>{error}</Text> : <ActivityIndicator color={colors.accent} />
        ) : (
          <>
            <View style={styles.titleRow}>
              <Text style={styles.title}>{task.title}</Text>
              {task.complete ? <Text style={styles.badge}>✓ ВЫПОЛНЕНО</Text> : null}
            </View>
            <Text style={styles.meta}>
              {ROLE[task.role]} · цель {task.goal} повторений на пункт
            </Text>
            {task.note ? <Text style={styles.lead}>{task.note}</Text> : null}
            {task.deadline ? <Text style={styles.deadline}>Срок: {task.deadline}</Text> : null}

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Прогресс задания</Text>
              <Text style={styles.progress}>
                {task.done_items}/{task.total_items} пунктов · {task.done_words}/{task.total_words} слов
              </Text>
              <Text style={styles.progress}>Готово: {pct}% · попыток {attempts}</Text>
              <Text style={styles.progress}>
                Качество: {task.good_total}/{task.need_total} · {qualityPct}%
              </Text>
              <View style={styles.track}>
                <View style={[styles.fill, { width: `${pct}%` }]} />
              </View>
              {task.complete ? <Text style={styles.done}>✓ Задание выполнено</Text> : null}
            </View>

            <Text style={styles.section}>СЛОВА</Text>
            <Text style={styles.hint}>Слово считается пройденным, когда закрыты все его примеры.</Text>
            {task.words.map((word) => (
              <Pressable
                key={word.word_id}
                style={styles.wordRow}
                onPress={() =>
                  navigation.navigate('Scanner', {
                    word: word.word,
                    taskId: task.id,
                    practiceWordId: word.word_id,
                    itemKey: baseKeyFor(word.word_id),
                    sentenceKeys: sentenceKeysFor(word.word_id),
                  })
                }
              >
                <View style={styles.wordText}>
                  <Text style={styles.wordEn}>{word.word}</Text>
                  <Text style={styles.muted}>
                    {word.good}/{task.goal} качественных · попыток {word.attempts}
                  </Text>
                  <View style={styles.smallTrack}>
                    <View
                      style={[
                        styles.smallFill,
                        { width: `${Math.min(100, Math.round((word.good / Math.max(1, task.goal)) * 100))}%` },
                      ]}
                    />
                  </View>
                </View>
                <Text style={styles.arrow}>{word.done ? '✓' : '→'}</Text>
              </Pressable>
            ))}

            <Text style={styles.section}>ПУНКТЫ ЗАДАНИЯ · {items.length}</Text>
            {items.slice(0, 80).map((item) => (
              <Pressable key={item.key} style={styles.itemRow} onPress={() => openItem(item)}>
                <Text style={styles.itemType}>{TYPE_LABEL[item.type]}</Text>
                <View style={styles.wordText}>
                  <Text style={styles.itemLabel} numberOfLines={2}>{item.label}</Text>
                  <Text style={styles.muted}>
                    {item.good}/{task.goal} · попыток {item.attempts}
                    {item.detail ? ` · ${item.detail}` : ''}
                  </Text>
                  <View style={styles.smallTrack}>
                    <View
                      style={[
                        styles.smallFill,
                        { width: `${Math.min(100, Math.round((item.good / Math.max(1, task.goal)) * 100))}%` },
                      ]}
                    />
                  </View>
                </View>
                <Text style={styles.arrow}>{item.done ? '✓' : '→'}</Text>
              </Pressable>
            ))}
            {items.length > 80 ? <Text style={styles.muted}>…и ещё {items.length - 80}</Text> : null}

            {editable ? (
              <View style={styles.manage}>
                <Pressable
                  style={styles.manageButton}
                  onPress={() => navigation.navigate('TaskEditor', { id: task.id })}
                >
                  <Text style={styles.manageText}>ИЗМЕНИТЬ</Text>
                </Pressable>
                <Pressable style={styles.manageButton} onPress={() => setConfirmDelete(true)}>
                  <Text style={styles.deleteText}>УДАЛИТЬ</Text>
                </Pressable>
              </View>
            ) : null}

            {confirmDelete ? (
              <View style={styles.confirm}>
                <Text style={styles.lead}>Удалить задание и его прогресс?</Text>
                <View style={styles.manage}>
                  <Pressable style={styles.manageButton} onPress={() => void remove()}>
                    <Text style={styles.deleteText}>ДА, УДАЛИТЬ</Text>
                  </Pressable>
                  <Pressable style={styles.manageButton} onPress={() => setConfirmDelete(false)}>
                    <Text style={styles.manageText}>ОТМЕНА</Text>
                  </Pressable>
                </View>
              </View>
            ) : null}

            {error ? <Text style={styles.error}>{error}</Text> : null}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = () => StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: gap.large, paddingBottom: 40 },
  title: { color: colors.text, fontSize: font.title, fontWeight: '700', flexShrink: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: gap.small },
  badge: {
    backgroundColor: colors.accentSoft,
    borderRadius: shape.button,
    color: colors.accent,
    fontSize: 11,
    fontWeight: '700',
    overflow: 'hidden',
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  meta: { color: colors.accent, fontSize: font.caption, marginTop: 6 },
  lead: { color: colors.muted, fontSize: font.body, lineHeight: 24, marginTop: 8 },
  deadline: { color: colors.warning, fontSize: font.caption, marginTop: 8 },
  error: { color: colors.danger, fontSize: font.caption, lineHeight: 20, marginTop: gap.medium },
  hint: { color: colors.muted, fontSize: font.caption, lineHeight: 20, marginTop: 4 },
  card: { backgroundColor: colors.cardAlt, borderRadius: shape.card, marginTop: gap.medium, padding: gap.medium },
  cardTitle: { color: colors.text, fontSize: font.body, fontWeight: '700' },
  progress: { color: colors.muted, fontSize: font.caption, lineHeight: 20, marginTop: 4 },
  track: { backgroundColor: colors.line, borderRadius: shape.button, height: 8, marginTop: 10, overflow: 'hidden' },
  fill: { backgroundColor: colors.accent, height: '100%' },
  done: { color: colors.accent, fontSize: font.caption, fontWeight: '700', marginTop: 8 },
  section: { color: colors.muted, fontSize: font.caption, fontWeight: '700', letterSpacing: 1, marginTop: gap.large, marginBottom: 6 },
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
  itemRow: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderRadius: shape.card,
    borderWidth: shape.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: gap.small,
    marginTop: gap.small,
    paddingHorizontal: gap.medium,
    paddingVertical: 12,
  },
  itemType: { color: colors.accent, fontSize: 10, fontWeight: '700', width: 62 },
  itemLabel: { color: colors.text, fontSize: font.body, fontWeight: '700', flexShrink: 1 },
  wordText: { flexShrink: 1 },
  wordEn: { color: colors.text, fontSize: font.body, fontWeight: '700' },
  muted: { color: colors.muted, fontSize: font.caption, lineHeight: 20, marginTop: 2 },
  smallTrack: { backgroundColor: colors.line, borderRadius: shape.button, height: 6, marginTop: 8, overflow: 'hidden' },
  smallFill: { backgroundColor: colors.accent, height: '100%' },
  arrow: { color: colors.accent, fontSize: font.heading, fontWeight: '700', marginLeft: gap.small },
  manage: { flexDirection: 'row', gap: gap.small, marginTop: gap.large },
  manageButton: {
    backgroundColor: colors.cardAlt,
    borderColor: colors.line,
    borderRadius: shape.card,
    borderWidth: shape.border,
    flex: 1,
    paddingVertical: 13,
    alignItems: 'center',
  },
  manageText: { color: colors.text, fontSize: font.caption, fontWeight: '700' },
  deleteText: { color: colors.danger, fontSize: font.caption, fontWeight: '700' },
  confirm: { backgroundColor: colors.cardAlt, borderRadius: shape.card, marginTop: gap.medium, padding: gap.medium },
});
