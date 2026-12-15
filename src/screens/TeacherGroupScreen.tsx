import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../i18n/T';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  pilotRoster,
  teacherAddStudent,
  teacherGroupStudents,
  teacherRemoveStudent,
  teacherTasks,
  type RosterRow,
  type TeacherStudent,
  type TeacherTask,
} from '../api/client';
import type { RootStack } from '../navigation/types';
import { colors, shape, gap, type as font, useSkinStyles } from '../theme';

type Props = NativeStackScreenProps<RootStack, 'TeacherGroup'>;

const attemptsOf = (task: TeacherTask) =>
  (task.items ?? []).reduce((sum, item) => sum + (Number(item.attempts) || 0), 0);

const pctOf = (task: TeacherTask) =>
  Math.min(100, Math.round(Number(task.pct) || (100 * task.done_items) / Math.max(1, task.total_items)));

/** Группа: состав, задания учеников и быстрый переход в конструктор. */
export function TeacherGroupScreen({ route, navigation }: Props) {
  const styles = useSkinStyles(makeStyles);
  const { id, name } = route.params;
  const [students, setStudents] = useState<TeacherStudent[]>([]);
  const [roster, setRoster] = useState<RosterRow[]>([]);
  const [tasks, setTasks] = useState<TeacherTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (alive: () => boolean = () => true) => {
    setLoading(true);
    try {
      const [members, taskData, rosterData] = await Promise.all([
        teacherGroupStudents(id),
        teacherTasks(id),
        pilotRoster(),
      ]);
      if (!alive()) return;
      setStudents(members.students ?? []);
      setTasks(taskData.tasks ?? []);
      setRoster(rosterData ?? []);
      setError(null);
    } catch {
      if (alive()) setError('Не удалось загрузить группу.');
    } finally {
      if (alive()) setLoading(false);
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      void load(() => alive);
      return () => { alive = false; };
    }, [load]),
  );

  const addStudent = async (row: RosterRow) => {
    setBusyId(row.id);
    try {
      const data = await teacherAddStudent(id, row.id);
      setStudents(data.students ?? []);
      setError(null);
    } catch {
      setError('Не удалось добавить ученика.');
    } finally {
      setBusyId(null);
    }
  };

  const removeStudent = async (pilotId: number) => {
    setBusyId(pilotId);
    try {
      await teacherRemoveStudent(id, pilotId);
      await load();
    } catch {
      setError('Не удалось удалить ученика.');
    } finally {
      setBusyId(null);
    }
  };

  const memberIds = new Set(students.map((student) => student.id));
  const available = roster.filter((row) => !memberIds.has(row.id));

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>{name || 'Группа'}</Text>
        <Text style={styles.lead}>
          Ученики видят назначенные задания в своём плане. Здесь показано, как у
          них идёт выполнение и качество повторений.
        </Text>

        <Pressable
          style={styles.assign}
          onPress={() => navigation.navigate('TaskEditor', { teacher: true, groupId: id })}
        >
          <Text style={styles.assignText}>НАЗНАЧИТЬ ЗАДАНИЕ</Text>
        </Pressable>

        {loading ? <ActivityIndicator color={colors.accent} /> : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Text style={styles.section}>УЧЕНИКИ ГРУППЫ · {students.length}</Text>
        {!loading && !students.length && !error ? (
          <Text style={styles.hint}>В группе пока никого нет. Добавьте учеников ниже.</Text>
        ) : null}
        {students.map((student) => (
          <View key={student.id} style={styles.row}>
            <View style={styles.rowText}>
              <Text style={styles.rowTitle}>{student.display_name || student.callsign}</Text>
              <Text style={styles.muted}>@{student.callsign} · XP {Number(student.xp) || 0}</Text>
            </View>
            <Pressable
              style={styles.iconButton}
              disabled={busyId === student.id}
              onPress={() => void removeStudent(student.id)}
              accessibilityLabel={`Удалить ученика ${student.display_name || student.callsign}`}
            >
              <Text style={styles.remove}>×</Text>
            </Pressable>
          </View>
        ))}

        <Text style={styles.section}>ДОБАВИТЬ УЧЕНИКА</Text>
        {!loading && !available.length && !error ? (
          <Text style={styles.hint}>
            {roster.length ? 'Все пилоты уже в группе.' : 'Список пилотов пока пуст.'}
          </Text>
        ) : null}
        {available.map((row) => (
          <View key={row.id} style={styles.row}>
            <View style={styles.rowText}>
              <Text style={styles.rowTitle}>{row.display_name || row.callsign}</Text>
              <Text style={styles.muted}>@{row.callsign} · XP {Number(row.xp) || 0}</Text>
            </View>
            <Pressable
              style={styles.iconButton}
              disabled={busyId === row.id}
              onPress={() => void addStudent(row)}
              accessibilityLabel={`Добавить ученика ${row.display_name || row.callsign}`}
            >
              <Text style={styles.add}>＋</Text>
            </Pressable>
          </View>
        ))}

        <Text style={styles.section}>ЗАДАНИЯ ГРУППЫ · {tasks.length}</Text>
        {!loading && !tasks.length && !error ? (
          <Text style={styles.hint}>Заданий пока нет — назначьте первое.</Text>
        ) : null}
        {tasks.map((task) => (
          <Pressable
            key={task.id}
            style={styles.row}
            onPress={() => navigation.navigate('TaskDetail', { id: task.id })}
          >
            <View style={styles.rowText}>
              <View style={styles.badgeRow}>
                <Text style={styles.rowTitle}>{task.title}</Text>
                {task.complete ? <Text style={styles.badge}>ВЫПОЛНЕНО</Text> : null}
              </View>
              <Text style={styles.muted}>
                {task.student?.display_name || task.student?.callsign || 'Ученик'}
              </Text>
              <Text style={styles.metric}>
                Готово: {pctOf(task)}% · попыток {attemptsOf(task)} · качество{' '}
                {Number(task.good_total) || 0}/{Number(task.need_total) || 0}
              </Text>
            </View>
            <Text style={styles.arrow}>→</Text>
          </Pressable>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = () => StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: gap.large, paddingBottom: 40 },
  title: { color: colors.text, fontSize: font.title, fontWeight: '700' },
  lead: { color: colors.muted, fontSize: font.body, lineHeight: 24, marginTop: 6, marginBottom: gap.medium },
  assign: { alignItems: 'center', backgroundColor: colors.accent, borderRadius: shape.card, paddingVertical: 16 },
  assignText: { color: colors.onAccent, fontSize: font.body, fontWeight: '700' },
  section: { color: colors.muted, fontSize: font.caption, fontWeight: '700', letterSpacing: 1, marginTop: gap.large, marginBottom: 6 },
  hint: { color: colors.muted, fontSize: font.caption, lineHeight: 20 },
  error: { color: colors.danger, fontSize: font.caption, lineHeight: 20, marginTop: gap.medium },
  row: {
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
  rowText: { flex: 1, flexShrink: 1 },
  rowTitle: { color: colors.text, fontSize: font.body, fontWeight: '700', flexShrink: 1 },
  muted: { color: colors.muted, fontSize: font.caption, lineHeight: 20, marginTop: 2 },
  metric: { color: colors.accent, fontSize: font.caption, lineHeight: 20, marginTop: 4 },
  badgeRow: { alignItems: 'center', flexDirection: 'row', flexWrap: 'wrap', gap: gap.small },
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
  iconButton: { alignItems: 'center', justifyContent: 'center', minWidth: 34, paddingVertical: 8 },
  add: { color: colors.accent, fontSize: font.heading, fontWeight: '700' },
  remove: { color: colors.danger, fontSize: font.heading, fontWeight: '700' },
  arrow: { color: colors.accent, fontSize: font.heading, fontWeight: '700' },
});
