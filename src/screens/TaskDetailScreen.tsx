import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { deletePracticeTask, practiceTask, type PracticeTask } from '../api/client';
import type { RootStack } from '../navigation/types';
import { colors, gap, type as font } from '../theme';

type Props = NativeStackScreenProps<RootStack, 'TaskDetail'>;

const ROLE: Record<PracticeTask['role'], string> = {
  own: 'своё задание',
  created: 'назначено ученику',
  assigned: 'назначено мне',
};

/** Карточка задания: слова, цель и живой прогресс по качественным повторениям. */
export function TaskDetailScreen({ route, navigation }: Props) {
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

  const pct = task
    ? Math.min(100, Math.round((task.good_total / Math.max(1, task.need_total)) * 100))
    : 0;
  const editable = task?.role === 'own' || task?.role === 'created';

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        {!task ? (
          error ? <Text style={styles.error}>{error}</Text> : <ActivityIndicator color={colors.accent} />
        ) : (
          <>
            <Text style={styles.title}>{task.title}</Text>
            <Text style={styles.meta}>
              {ROLE[task.role]} · цель {task.goal} повторений на слово
            </Text>
            {task.note ? <Text style={styles.lead}>{task.note}</Text> : null}
            {task.deadline ? <Text style={styles.deadline}>Срок: {task.deadline}</Text> : null}

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Прогресс задания</Text>
              <Text style={styles.progress}>
                {task.done_words} / {task.total_words} слов · {task.good_total} / {task.need_total} повторений
              </Text>
              <View style={styles.track}>
                <View style={[styles.fill, { width: `${pct}%` }]} />
              </View>
              {task.complete ? <Text style={styles.done}>✓ Задание выполнено</Text> : null}
            </View>

            <Text style={styles.section}>СЛОВА</Text>
            {task.words.map((word) => (
              <Pressable
                key={word.word_id}
                style={styles.wordRow}
                onPress={() => navigation.navigate('Scanner', { word: word.word, taskId: task.id })}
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

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: gap.large, paddingBottom: 40 },
  title: { color: colors.text, fontSize: font.title, fontWeight: '700' },
  meta: { color: colors.accent, fontSize: font.caption, marginTop: 6 },
  lead: { color: colors.muted, fontSize: font.body, lineHeight: 24, marginTop: 8 },
  deadline: { color: colors.warning, fontSize: font.caption, marginTop: 8 },
  error: { color: colors.danger, fontSize: font.caption, marginTop: gap.medium },
  card: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderRadius: 18,
    marginTop: gap.large,
    padding: gap.medium,
  },
  cardTitle: { color: colors.text, fontSize: font.heading, fontWeight: '700' },
  progress: { color: colors.muted, fontSize: font.caption, marginTop: 6 },
  track: { backgroundColor: colors.bg, borderRadius: 8, height: 10, marginTop: gap.medium, overflow: 'hidden' },
  fill: { backgroundColor: colors.accent, borderRadius: 8, height: 10 },
  done: { color: colors.accent, fontSize: font.caption, fontWeight: '700', marginTop: gap.small },
  section: { color: colors.muted, fontSize: font.caption, fontWeight: '700', letterSpacing: 1, marginTop: gap.large, marginBottom: gap.small },
  wordRow: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: gap.small,
    marginBottom: gap.small,
    padding: gap.medium,
  },
  wordText: { flexShrink: 1 },
  wordEn: { color: colors.text, fontSize: font.body, fontWeight: '700' },
  muted: { color: colors.muted, fontSize: font.caption, marginTop: 4 },
  smallTrack: { backgroundColor: colors.bg, borderRadius: 6, height: 6, marginTop: 8, overflow: 'hidden' },
  smallFill: { backgroundColor: colors.accent, borderRadius: 6, height: 6 },
  arrow: { color: colors.accent, fontSize: font.heading },
  manage: { flexDirection: 'row', gap: gap.small, marginTop: gap.large },
  manageButton: {
    backgroundColor: colors.cardAlt,
    borderRadius: 12,
    flex: 1,
    paddingVertical: 14,
    alignItems: 'center',
  },
  manageText: { color: colors.text, fontSize: font.caption, fontWeight: '700' },
  deleteText: { color: colors.danger, fontSize: font.caption, fontWeight: '700' },
  confirm: { backgroundColor: colors.card, borderRadius: 16, marginTop: gap.large, padding: gap.medium },
});
