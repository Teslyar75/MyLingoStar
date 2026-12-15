import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../i18n/T';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  teacherGroups,
  teacherOverview,
  type TeacherGroup,
  type TeacherOverview,
  type TeacherOverviewStudent,
} from '../api/client';
import type { RootStack } from '../navigation/types';
import { colors, shape, gap, type as font, useSkinStyles } from '../theme';

type Props = NativeStackScreenProps<RootStack, 'TeacherProgress'>;

const metric = (value: number | null | undefined) => Number(value) || 0;

/** Сводка по группам: качество, количество и процент выполнения. */
export function TeacherProgressScreen({ route }: Props) {
  const styles = useSkinStyles(makeStyles);
  const [groupId, setGroupId] = useState<number | null>(route.params?.groupId ?? null);
  const [groups, setGroups] = useState<TeacherGroup[]>([]);
  const [overview, setOverview] = useState<TeacherOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (alive: () => boolean = () => true) => {
    setLoading(true);
    try {
      const [groupData, summary] = await Promise.all([
        teacherGroups(),
        teacherOverview(groupId ?? undefined),
      ]);
      if (!alive()) return;
      setGroups(groupData.groups ?? []);
      setOverview(summary);
      setError(null);
    } catch {
      if (alive()) setError('Не удалось загрузить прогресс.');
    } finally {
      if (alive()) setLoading(false);
    }
  }, [groupId]);

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      void load(() => alive);
      return () => { alive = false; };
    }, [load]),
  );

  const currentName = groups.find((group) => group.id === groupId)?.name;
  const options: Array<{ id: number | null; name: string }> = [
    { id: null, name: 'Все группы' },
    ...groups.map((group) => ({ id: group.id, name: group.name || `Группа #${group.id}` })),
  ];
  if (groupId !== null && !groups.some((group) => group.id === groupId)) {
    options.push({ id: groupId, name: `Группа #${groupId}` });
  }

  const byStudent = overview?.by_student ?? [];

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Прогресс учеников</Text>
        <Text style={styles.lead}>
          Процент — доля закрытых пунктов заданий, качество — отношение хороших
          повторений к нужным. Сводка считается сервером по тем же заданиям, что
          видят ученики.
        </Text>

        <Text style={styles.label}>ГРУППА</Text>
        <View style={styles.row}>
          {options.map((option) => (
            <Pressable
              key={option.id ?? 'all'}
              style={[styles.chip, groupId === option.id && styles.chipActive]}
              onPress={() => setGroupId(option.id)}
            >
              <Text style={[styles.chipText, groupId === option.id && styles.chipTextActive]}>
                {option.name}
              </Text>
            </Pressable>
          ))}
        </View>

        {loading ? <ActivityIndicator color={colors.accent} /> : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}

        {!loading && !error && overview ? (
          <>
            <Text style={styles.section}>
              СВОДКА · {currentName || 'все группы'}
            </Text>
            <View style={styles.summary}>
              <Summary label="учеников" value={metric(overview.students)} />
              <Summary label="заданий" value={metric(overview.tasks)} />
              <Summary label="выполнено" value={metric(overview.complete)} />
              <Summary label="средний процент" value={`${metric(overview.avg_pct)}%`} />
              <Summary label="попыток" value={metric(overview.attempts)} />
              <Summary
                label="качество"
                value={`${metric(overview.good_total)}/${metric(overview.need_total)}`}
              />
            </View>

            <Text style={styles.section}>ПО УЧЕНИКАМ · {byStudent.length}</Text>
            {!byStudent.length ? (
              <Text style={styles.hint}>Учеников с заданиями пока нет.</Text>
            ) : null}
            {byStudent.map((student) => (
              <StudentRow key={student.id} student={student} />
            ))}
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function Summary({ label, value }: { label: string; value: number | string }) {
  const styles = useSkinStyles(makeStyles);
  return (
    <View style={styles.summaryItem}>
      <Text style={styles.summaryValue}>{value}</Text>
      <Text style={styles.summaryLabel}>{label}</Text>
    </View>
  );
}

function StudentRow({ student }: { student: TeacherOverviewStudent }) {
  const styles = useSkinStyles(makeStyles);
  return (
    <View style={styles.studentRow}>
      <View style={styles.studentText}>
        <Text style={styles.rowTitle}>{student.display_name || student.callsign}</Text>
        <Text style={styles.muted}>@{student.callsign}</Text>
        <Text style={styles.metric}>
          заданий {metric(student.tasks)} · выполнено {metric(student.complete)} · {metric(student.pct)}%
        </Text>
        <Text style={styles.metric}>
          попыток {metric(student.attempts)} · качество {metric(student.good_total)}/{metric(student.need_total)}
        </Text>
      </View>
      {metric(student.complete) > 0 && metric(student.tasks) > 0 &&
      metric(student.complete) >= metric(student.tasks) ? (
        <Text style={styles.badge}>ВЫПОЛНЕНО</Text>
      ) : null}
    </View>
  );
}

const makeStyles = () => StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: gap.large, paddingBottom: 40 },
  title: { color: colors.text, fontSize: font.title, fontWeight: '700' },
  lead: { color: colors.muted, fontSize: font.body, lineHeight: 24, marginTop: 6, marginBottom: gap.medium },
  label: { color: colors.accent, fontSize: font.caption, fontWeight: '700', letterSpacing: 1 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: gap.small, marginTop: 8 },
  chip: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderRadius: shape.card,
    borderWidth: shape.border,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  chipActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { color: colors.muted, fontSize: font.caption, fontWeight: '700' },
  chipTextActive: { color: colors.onAccent },
  section: { color: colors.muted, fontSize: font.caption, fontWeight: '700', letterSpacing: 1, marginTop: gap.large, marginBottom: 6 },
  summary: { flexDirection: 'row', flexWrap: 'wrap', gap: gap.small },
  summaryItem: {
    backgroundColor: colors.cardAlt,
    borderRadius: shape.card,
    flex: 1,
    minWidth: 96,
    padding: gap.medium,
  },
  summaryValue: { color: colors.accent, fontSize: font.heading, fontWeight: '700' },
  summaryLabel: { color: colors.muted, fontSize: font.caption, marginTop: 4 },
  hint: { color: colors.muted, fontSize: font.caption, lineHeight: 20 },
  error: { color: colors.danger, fontSize: font.caption, lineHeight: 20, marginTop: gap.medium },
  studentRow: {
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
  studentText: { flex: 1, flexShrink: 1 },
  rowTitle: { color: colors.text, fontSize: font.body, fontWeight: '700' },
  muted: { color: colors.muted, fontSize: font.caption, lineHeight: 20, marginTop: 2 },
  metric: { color: colors.accent, fontSize: font.caption, lineHeight: 20, marginTop: 4 },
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
});
