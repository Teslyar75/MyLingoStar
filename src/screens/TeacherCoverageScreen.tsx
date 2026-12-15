import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../i18n/T';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  teacherCoverage,
  teacherGroupStudents,
  teacherGroups,
  teacherStudents,
  type CourseCoverage,
  type TeacherGroup,
  type TeacherStudent,
} from '../api/client';
import { useLanguage } from '../i18n/LanguageContext';
import { colors, shape, gap, type as font, useSkinStyles } from '../theme';

const CEFR = ['A1', 'A2', 'B1.1', 'B1.2', 'B2.1', 'B2.2', 'C1', 'C2'];
const SETS = ['top-1000', 'top-3000', 'top-10000', 'top-20000', 'dev-interview'];
const LANGS = ['en', 'de', 'es', 'fr', 'it'];

type System = 'cefr' | 'frequency';

/** Покрытие курса: что назначил преподаватель и что проработал ученик. */
export function TeacherCoverageScreen() {
  const styles = useSkinStyles(makeStyles);
  const { t } = useLanguage();
  const [system, setSystem] = useState<System>('cefr');
  const [ref, setRef] = useState('A1');
  const [language, setLanguage] = useState('en');
  const [groupId, setGroupId] = useState<number | null>(null);
  const [studentId, setStudentId] = useState<number | null>(null);
  const [groups, setGroups] = useState<TeacherGroup[]>([]);
  const [students, setStudents] = useState<TeacherStudent[]>([]);
  const [report, setReport] = useState<CourseCoverage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refs = system === 'cefr' ? CEFR : SETS;

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      void Promise.all([teacherGroups(), teacherStudents()])
        .then(([g, s]) => {
          if (!alive) return;
          setGroups(g.groups ?? []);
          setStudents(s.students ?? []);
        })
        .catch(() => undefined);
      return () => { alive = false; };
    }, []),
  );

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      setLoading(true);
      void teacherCoverage({ system, ref, language, groupId, studentId })
        .then((data) => {
          if (!alive) return;
          setReport(data.error ? null : data);
          setError(data.error ? t(data.error) : null);
        })
        .catch(() => { if (alive) setError('Не удалось загрузить покрытие курса.'); })
        .finally(() => { if (alive) setLoading(false); });
      return () => { alive = false; };
    }, [system, ref, language, groupId, studentId, t]),
  );

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      if (groupId === null) {
        void teacherStudents()
          .then((data) => { if (alive) setStudents(data.students ?? []); })
          .catch(() => undefined);
      } else {
        void teacherGroupStudents(groupId)
          .then((data) => {
            if (!alive) return;
            setStudents(data.students ?? []);
            setStudentId((current) =>
              current && data.students?.some((s) => s.id === current) ? current : null,
            );
          })
          .catch(() => undefined);
      }
      return () => { alive = false; };
    }, [groupId]),
  );

  const chooseSystem = (next: System) => {
    setSystem(next);
    setRef(next === 'cefr' ? 'A1' : 'top-1000');
  };

  const kindRows = report
    ? (Object.keys(report.by_kind) as Array<keyof CourseCoverage['by_kind']>).map((kind) => ({
        kind,
        ...report.by_kind[kind],
      }))
    : [];

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>{t('Покрытие курса')}</Text>
        <Text style={styles.lead}>
          {t('Сервер показывает, что преподаватель назначил из курса уровня и что ученик уже проработал.')}
        </Text>

        <Text style={styles.label}>{t('СИСТЕМА ОБУЧЕНИЯ')}</Text>
        <View style={styles.row}>
          {(['cefr', 'frequency'] as System[]).map((item) => (
            <Pressable
              key={item}
              style={[styles.chip, system === item && styles.chipActive]}
              onPress={() => chooseSystem(item)}
            >
              <Text style={[styles.chipText, system === item && styles.chipTextActive]}>
                {item === 'cefr' ? t('Уровни A1–C2') : t('Частотные наборы')}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.label}>{t('УРОВЕНЬ ИЛИ НАБОР')}</Text>
        <View style={styles.row}>
          {refs.map((item) => (
            <Pressable
              key={item}
              style={[styles.chip, ref === item && styles.chipActive]}
              onPress={() => setRef(item)}
            >
              <Text style={[styles.chipText, ref === item && styles.chipTextActive]}>{item}</Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.label}>{t('ЯЗЫК ОБУЧЕНИЯ')}</Text>
        <View style={styles.row}>
          {LANGS.map((item) => (
            <Pressable
              key={item}
              style={[styles.chip, language === item && styles.chipActive]}
              onPress={() => setLanguage(item)}
            >
              <Text style={[styles.chipText, language === item && styles.chipTextActive]}>{item}</Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.label}>{t('ГРУППА')}</Text>
        <View style={styles.row}>
          <Pressable
            style={[styles.chip, groupId === null && styles.chipActive]}
            onPress={() => setGroupId(null)}
          >
            <Text style={[styles.chipText, groupId === null && styles.chipTextActive]}>
              {t('Все группы')}
            </Text>
          </Pressable>
          {groups.map((group) => (
            <Pressable
              key={group.id}
              style={[styles.chip, groupId === group.id && styles.chipActive]}
              onPress={() => setGroupId(group.id)}
            >
              <Text style={[styles.chipText, groupId === group.id && styles.chipTextActive]}>
                {group.name || `Группа #${group.id}`}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.label}>{t('УЧЕНИК')}</Text>
        <View style={styles.row}>
          <Pressable
            style={[styles.chip, studentId === null && styles.chipActive]}
            onPress={() => setStudentId(null)}
          >
            <Text style={[styles.chipText, studentId === null && styles.chipTextActive]}>
              {t('Первый из списка')}
            </Text>
          </Pressable>
          {students.map((student) => (
            <Pressable
              key={student.id}
              style={[styles.chip, studentId === student.id && styles.chipActive]}
              onPress={() => setStudentId(student.id)}
            >
              <Text style={[styles.chipText, studentId === student.id && styles.chipTextActive]}>
                {student.display_name || student.callsign}
              </Text>
            </Pressable>
          ))}
        </View>

        {loading ? <ActivityIndicator color={colors.accent} /> : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}

        {!loading && report ? (
          <>
            <Text style={styles.section}>
              {report.student.callsign} · {ref} · {language}
            </Text>
            {kindRows.map((row) => (
              <View key={row.kind} style={styles.kindCard}>
                <Text style={styles.kindTitle}>{kindLabel(row.kind, t)}</Text>
                <Text style={styles.metric}>
                  {t('назначено')} {row.assigned}/{row.total} · {row.assign_pct}%
                </Text>
                <Text style={styles.metricGood}>
                  {t('проработано')} {row.worked}/{row.total} · {row.work_pct}%
                </Text>
              </View>
            ))}

            <Text style={styles.section}>{t('НЕ НАЗНАЧЕНО')}</Text>
            <Text style={styles.hint}>
              {report.missing_assigned.length
                ? report.missing_assigned.join(' · ')
                : t('Пропусков нет: всё из курса назначено.')}
            </Text>

            <Text style={styles.section}>{t('НЕ ПРОРАБОТАНО')}</Text>
            <Text style={styles.hint}>
              {report.missing_worked.length
                ? report.missing_worked.join(' · ')
                : t('Всё из курса проработано.')}
            </Text>

            <Text style={styles.section}>{t('ИСТОРИЯ ЗАДАНИЙ')}</Text>
            {report.events.length ? (
              report.events.map((event, i) => (
                <Text key={`${event.task_id}-${i}`} style={styles.event}>
                  {event.kind} · {event.detail || `#${event.task_id}`} · {event.created_at.slice(0, 16)}
                </Text>
              ))
            ) : (
              <Text style={styles.hint}>{t('Событий пока нет.')}</Text>
            )}
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function kindLabel(kind: string, t: (text: string) => string): string {
  if (kind === 'word') return t('Слова');
  if (kind === 'verb') return t('Глаголы');
  if (kind === 'lesson') return t('Уроки грамматики');
  return t('Упражнения');
}

const makeStyles = () => StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: gap.large, paddingBottom: 40 },
  title: { color: colors.text, fontSize: font.title, fontWeight: '700' },
  lead: { color: colors.muted, fontSize: font.body, lineHeight: 24, marginTop: 6, marginBottom: gap.medium },
  label: { color: colors.accent, fontSize: font.caption, fontWeight: '700', letterSpacing: 1, marginTop: gap.medium },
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
  kindCard: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderRadius: shape.card,
    borderWidth: shape.border,
    marginTop: gap.small,
    padding: gap.medium,
  },
  kindTitle: { color: colors.text, fontSize: font.body, fontWeight: '700' },
  metric: { color: colors.accent, fontSize: font.caption, lineHeight: 20, marginTop: 6 },
  metricGood: { color: colors.accent, fontSize: font.caption, lineHeight: 20, marginTop: 2 },
  hint: { color: colors.muted, fontSize: font.caption, lineHeight: 20 },
  error: { color: colors.danger, fontSize: font.caption, lineHeight: 20, marginTop: gap.medium },
  event: { color: colors.text, fontSize: font.caption, lineHeight: 20, marginTop: 4 },
});
