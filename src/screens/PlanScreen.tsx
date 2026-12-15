import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../i18n/T';
import { SafeAreaView } from 'react-native-safe-area-context';

import { practiceTasks, type PracticeTask } from '../api/client';
import type { RootStack } from '../navigation/types';
import { colors, shape, gap, type as font, useSkinStyles } from '../theme';

type Nav = NativeStackNavigationProp<RootStack, 'Tabs'>;
type Filter = 'all' | 'assigned' | 'created' | 'own';

const FILTERS: Array<{ id: Filter; label: string }> = [
  { id: 'all', label: 'Все' },
  { id: 'assigned', label: 'Мне' },
  { id: 'created', label: 'Я назначил' },
  { id: 'own', label: 'Свои' },
];

const ROLE: Record<PracticeTask['role'], string> = {
  own: 'для себя',
  created: 'я назначил',
  assigned: 'назначено мне',
};

/** Корзина заданий: один список и для своих задач, и для задач преподавателя. */
export function PlanScreen() {
  const styles = useSkinStyles(makeStyles);
  const navigation = useNavigation<Nav>();
  const [tasks, setTasks] = useState<PracticeTask[]>([]);
  const [filter, setFilter] = useState<Filter>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      setLoading(true);
      void practiceTasks()
        .then((data) => {
          if (!alive) return;
          setTasks(data.tasks ?? []);
          setError(null);
          setLoading(false);
        })
        .catch(() => {
          if (!alive) return;
          setError('Не удалось загрузить задания.');
          setLoading(false);
        });
      return () => { alive = false; };
    }, []),
  );

  const shown = tasks.filter((task) => filter === 'all' || task.role === filter);

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>План</Text>
        <Text style={styles.lead}>
          Соберите задания себе или назначьте ученику. Одинаковые слова, одинаковая цель —
          различается только адресат.
        </Text>

        <Pressable
          style={styles.create}
          onPress={() => navigation.navigate('TaskEditor', {})}
        >
          <Text style={styles.createText}>＋ СОБРАТЬ ЗАДАНИЕ</Text>
        </Pressable>

        <View style={styles.filters}>
          {FILTERS.map((item) => (
            <Pressable
              key={item.id}
              style={[styles.filter, filter === item.id && styles.filterActive]}
              onPress={() => setFilter(item.id)}
            >
              <Text style={[styles.filterText, filter === item.id && styles.filterTextActive]}>
                {item.label}
              </Text>
            </Pressable>
          ))}
        </View>

        {error ? <Text style={styles.error}>{error}</Text> : null}
        {loading ? <ActivityIndicator color={colors.accent} /> : null}

        {!loading && shown.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>Заданий пока нет</Text>
            <Text style={styles.muted}>
              Выберите слова из набора, поставьте цель по качественным повторениям —
              и задание появится здесь.
            </Text>
          </View>
        ) : null}

        {shown.map((task) => {
          const pct = Math.min(
            100,
            Math.round(task.pct ?? (100 * task.done_items) / Math.max(1, task.total_items)),
          );
          const attempts = (task.items ?? []).reduce((sum, item) => sum + (item.attempts || 0), 0);
          return (
            <Pressable
              key={task.id}
              style={styles.card}
              onPress={() => navigation.navigate('TaskDetail', { id: task.id })}
            >
              <View style={styles.cardHead}>
                <Text style={styles.cardTitle}>{task.title}</Text>
                <View style={styles.headRight}>
                  {task.complete ? <Text style={styles.badge}>✓ ВЫПОЛНЕНО</Text> : null}
                  <Text style={styles.arrow}>→</Text>
                </View>
              </View>
              <Text style={styles.meta}>
                {ROLE[task.role]} · {task.done_words}/{task.total_words} слов
                {task.deadline ? ` · до ${task.deadline}` : ''}
              </Text>
              {task.note ? <Text style={styles.muted}>{task.note}</Text> : null}
              <View style={styles.track}>
                <View style={[styles.fill, { width: `${pct}%` }]} />
              </View>
              <Text style={styles.progress}>
                Готово: {pct}% · попыток {attempts}
              </Text>
              <Text style={styles.progress}>
                Качество: {task.good_total}/{task.need_total} · цель {task.goal} на слот
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = () => StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: gap.large, paddingBottom: 40 },
  title: { color: colors.text, fontSize: font.title, fontWeight: '700' },
  lead: { color: colors.muted, fontSize: font.body, lineHeight: 24, marginTop: 6, marginBottom: gap.large },
  create: {
    backgroundColor: colors.accent,
    borderRadius: shape.card,
    paddingVertical: 16,
    alignItems: 'center',
    marginBottom: gap.large,
  },
  createText: { color: colors.onAccent, fontSize: font.body, fontWeight: '700' },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: gap.small, marginBottom: gap.medium },
  filter: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderRadius: shape.card,
    borderWidth: shape.border,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  filterActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  filterText: { color: colors.muted, fontSize: font.caption, fontWeight: '700' },
  filterTextActive: { color: colors.onAccent },
  error: { color: colors.danger, fontSize: font.caption, marginBottom: gap.medium },
  empty: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderRadius: shape.card,
    marginBottom: gap.medium,
    padding: gap.medium,
  },
  emptyTitle: { color: colors.text, fontSize: font.heading, fontWeight: '700' },
  card: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderRadius: shape.card,
    marginBottom: gap.medium,
    padding: gap.medium,
  },
  cardHead: { flexDirection: 'row', justifyContent: 'space-between', gap: gap.small },
  cardTitle: { color: colors.text, fontSize: font.heading, fontWeight: '700', flexShrink: 1 },
  headRight: { alignItems: 'center', flexDirection: 'row', gap: gap.small },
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
  arrow: { color: colors.accent, fontSize: font.heading },
  meta: { color: colors.accent, fontSize: font.caption, marginTop: 6 },
  muted: { color: colors.muted, fontSize: font.caption, lineHeight: 20, marginTop: 6 },
  track: { backgroundColor: colors.bg, borderRadius: shape.button, height: 8, marginTop: gap.medium, overflow: 'hidden' },
  fill: { backgroundColor: colors.accent, borderRadius: shape.button, height: 8 },
  progress: { color: colors.muted, fontSize: font.caption, marginTop: 6 },
});
