import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../i18n/T';
import { SafeAreaView } from 'react-native-safe-area-context';

import { contentGrammarIndex, type GrammarLessonRow } from '../api/client';
import { useLanguage } from '../i18n/LanguageContext';
import type { RootStack } from '../navigation/types';
import { colors, gap, type as font } from '../theme';

type Nav = NativeStackNavigationProp<RootStack, 'Grammar'>;

/** Отдельный раздел Мёрфи: уроки не смешиваются со словами и наборами. */
export function GrammarScreen() {
  const navigation = useNavigation<Nav>();
  const { learningLanguage, t } = useLanguage();
  const plugin = !!learningLanguage && learningLanguage !== 'en';
  const [lessons, setLessons] = useState<GrammarLessonRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [level, setLevel] = useState('');
  const [limit, setLimit] = useState(12);

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      setLoading(true);
      void contentGrammarIndex(learningLanguage)
        .then((data) => {
          if (!alive) return;
          setLessons(data.lessons ?? []);
          const levels = (data.levels ?? []).map((item) =>
            typeof item === 'string' ? item : item.code,
          );
          const available = levels.length
            ? levels
            : Array.from(new Set((data.lessons ?? []).map((x) => x.level)));
          setLevel((current) => (current && available.includes(current) ? current : available[0] ?? ''));
          setError(null);
        })
        .catch(() => { if (alive) setError(t('Не удалось загрузить уроки.')); })
        .finally(() => { if (alive) setLoading(false); });
      return () => { alive = false; };
    }, [learningLanguage, t]),
  );

  const levels = Array.from(new Set(lessons.map((lesson) => lesson.level).filter(Boolean)));
  const ofLevel = lessons.filter((lesson) => !level || lesson.level === level);
  const visible = ofLevel.slice(0, limit);

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>{plugin ? t('Грамматика языка') : t('Грамматика Мёрфи')}</Text>
        <Text style={styles.lead}>
          {t('Уроки с теорией, таблицами и упражнениями. Слова и частотные наборы — в разделе «Учить».')}
        </Text>

        {error && <Text style={styles.error}>{error}</Text>}
        {loading ? <ActivityIndicator color={colors.accent} /> : null}

        {!loading && !error ? (
          <>
            <Text style={styles.hint}>{lessons.length ? `${lessons.length} уроков по уровням` : 'Уроков пока нет.'}</Text>
            <View style={styles.chips}>
              {levels.map((item) => (
                <Pressable
                  key={item}
                  style={[styles.chip, level === item && styles.chipActive]}
                  onPress={() => { setLevel(item); setLimit(12); }}
                >
                  <Text style={[styles.chipText, level === item && styles.chipTextActive]}>{item}</Text>
                </Pressable>
              ))}
            </View>

            {visible.map((lesson) => (
              <Pressable
                key={lesson.id}
                style={styles.card}
                onPress={() => navigation.navigate('GrammarLesson', { id: lesson.id, title: lesson.title })}
              >
                <View style={styles.lessonHead}>
                  <Text style={styles.lessonNumber}>{String(lesson.n).padStart(3, '0')}</Text>
                  <Text style={styles.cardTitle}>{lesson.title}</Text>
                </View>
                {lesson.summary ? <Text style={styles.muted}>{lesson.summary}</Text> : null}
                <Text style={styles.lessonMeta}>
                  {lesson.theory_count} блока теории · {lesson.exercise_count} упражнений
                </Text>
                {lesson.worked ? <Text style={styles.worked}>✓ {t('Проработано')}</Text> : null}
              </Pressable>
            ))}

            {ofLevel.length > limit ? (
              <Pressable style={styles.moreButton} onPress={() => setLimit((n) => n + 12)}>
                <Text style={styles.moreText}>Показать ещё уроки →</Text>
              </Pressable>
            ) : null}
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: gap.large, paddingBottom: 40 },
  title: { color: colors.text, fontSize: font.title, fontWeight: '700' },
  lead: { color: colors.muted, fontSize: font.body, lineHeight: 24, marginTop: 6, marginBottom: gap.large },
  error: { color: colors.danger, fontSize: font.body, marginBottom: gap.medium },
  hint: { color: colors.muted, fontSize: font.caption, marginBottom: gap.small },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: gap.small, marginBottom: gap.medium },
  chip: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  chipActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { color: colors.muted, fontSize: font.caption, fontWeight: '700' },
  chipTextActive: { color: colors.bg },
  card: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderRadius: 18,
    marginBottom: gap.medium,
    padding: gap.medium,
  },
  cardTitle: { color: colors.text, fontSize: font.body, fontWeight: '600', lineHeight: 24, flexShrink: 1 },
  muted: { color: colors.muted, fontSize: font.caption, lineHeight: 20, marginTop: 6 },
  lessonHead: { flexDirection: 'row', alignItems: 'center', gap: gap.small, flexWrap: 'wrap' },
  lessonNumber: {
    backgroundColor: colors.cardAlt,
    borderRadius: 8,
    color: colors.accent,
    fontSize: font.caption,
    fontWeight: '700',
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  lessonMeta: { color: colors.muted, fontSize: font.caption, marginTop: 8 },
  worked: { color: colors.accent, fontSize: font.caption, lineHeight: 20, marginTop: 4 },
  moreButton: {
    backgroundColor: colors.cardAlt,
    borderRadius: 12,
    marginBottom: gap.medium,
    paddingVertical: 13,
    alignItems: 'center',
  },
  moreText: { color: colors.text, fontSize: font.caption, fontWeight: '600' },
});
