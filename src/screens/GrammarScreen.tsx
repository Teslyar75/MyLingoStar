import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../i18n/T';
import { SafeAreaView } from 'react-native-safe-area-context';

import { contentGrammarIndex, type GrammarLessonRow } from '../api/client';
import {
  displayLessonNumber,
  filterLessons,
  groupLessonsByModule,
  moduleTitle,
  sourceOfLesson,
  type GrammarModule,
  type GrammarSource,
} from '../grammarCatalog';
import { useLanguage } from '../i18n/LanguageContext';
import type { RootStack } from '../navigation/types';
import { colors, shape, gap, type as font, useSkinStyles } from '../theme';
import { SwipeGrammarLesson } from '../components/SwipeGrammarLesson';

type Nav = NativeStackNavigationProp<RootStack, 'Grammar'>;

/** Грамматика: Мёрфи и Advanced C1/C2 берутся с сервера, без локальных копий. */
export function GrammarScreen() {
  const styles = useSkinStyles(makeStyles);
  const navigation = useNavigation<Nav>();
  const { learningLanguage, t } = useLanguage();
  const plugin = !!learningLanguage && learningLanguage !== 'en';
  const [lessons, setLessons] = useState<GrammarLessonRow[]>([]);
  const [modules, setModules] = useState<GrammarModule[]>([]);
  const [sourceTotals, setSourceTotals] = useState<Record<string, number>>({});
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [level, setLevel] = useState('');
  const [source, setSource] = useState<GrammarSource>('murphy');
  const [limit, setLimit] = useState(12);

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      setLoading(true);
      void contentGrammarIndex(learningLanguage, plugin ? undefined : source)
        .then((data) => {
          if (!alive) return;
          setLessons(data.lessons ?? []);
          setModules(data.modules ?? []);
          setTotal(data.total ?? data.lessons?.length ?? 0);
          setSourceTotals(
            Object.fromEntries((data.sources ?? []).map((row) => [row.id, row.total])),
          );
          const available = (data.levels ?? [])
            .map((item) => (typeof item === 'string' ? item : item.code))
            .filter(Boolean);
          const levels = available.length
            ? available
            : Array.from(new Set((data.lessons ?? []).map((x) => x.level))).filter(Boolean);
          setLevel((current) =>
            current && levels.some((item) => item.toUpperCase() === current.toUpperCase())
              ? current
              : levels[0] ?? '',
          );
          setError(null);
        })
        .catch(() => { if (alive) setError(t('Не удалось загрузить уроки.')); })
        .finally(() => { if (alive) setLoading(false); });
      return () => { alive = false; };
    }, [learningLanguage, plugin, source, t]),
  );

  const levels = useMemo(
    () => Array.from(new Set(lessons.map((lesson) => lesson.level).filter(Boolean))),
    [lessons],
  );
  const ofLevel = filterLessons(lessons, plugin ? undefined : source, level);
  const visible = ofLevel.slice(0, limit);
  const showModules = !plugin && source === 'advanced';
  const grouped = useMemo(() => groupLessonsByModule(visible), [visible]);

  const sourceTabs: Array<{ id: GrammarSource; label: string }> = [
    { id: 'murphy', label: t('Грамматика Мёрфи') },
    { id: 'advanced', label: 'Advanced Grammar in Use' },
  ];

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>{plugin ? t('Грамматика языка') : t('Грамматика')}</Text>
        <Text style={styles.lead}>
          {t('Уроки с теорией, таблицами и упражнениями. Слова и частотные наборы — в разделе «Учить».')}
        </Text>

        {error && <Text style={styles.error}>{error}</Text>}
        {loading ? <ActivityIndicator color={colors.accent} /> : null}

        {!loading && !error ? (
          <>
            {!plugin ? (
              <View style={styles.chips}>
                {sourceTabs.map((tab) => (
                  <Pressable
                    key={tab.id}
                    style={[styles.chip, source === tab.id && styles.chipActive]}
                    onPress={() => { setSource(tab.id); setLevel(''); setLimit(12); }}
                  >
                    <Text style={[styles.chipText, source === tab.id && styles.chipTextActive]}>
                      {tab.label}{sourceTotals[tab.id] ? ` · ${sourceTotals[tab.id]}` : ''}
                    </Text>
                  </Pressable>
                ))}
              </View>
            ) : null}

            <Text style={styles.hint}>{total ? `${total} уроков по уровням` : 'Уроков пока нет.'}</Text>
            <View style={styles.chips}>
              <Pressable
                style={[styles.chip, !level && styles.chipActive]}
                onPress={() => { setLevel(''); setLimit(12); }}
              >
                <Text style={[styles.chipText, !level && styles.chipTextActive]}>{t('Все')}</Text>
              </Pressable>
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

            {grouped.map(([moduleId, items]) => {
              const title = showModules
                ? moduleTitle(modules, moduleId, level) || items[0]?.module || ''
                : '';
              return (
                <View key={moduleId || 'all'}>
                  {title ? <Text style={styles.section}>{title}</Text> : null}
                  {items.map((lesson) => {
                    const lessonModule = showModules
                      ? moduleTitle(modules, lesson.module, lesson.level) || lesson.module
                      : lesson.module;
                    return (
                      <Pressable
                        key={lesson.id}
                        style={styles.card}
                        onPress={() => navigation.navigate('GrammarLesson', {
                          id: lesson.id,
                          title: lesson.title,
                          source: plugin ? undefined : sourceOfLesson(lesson),
                          moduleTitle: showModules ? lessonModule : undefined,
                        })}>
                        <View style={styles.lessonHead}>
                          <Text style={styles.lessonNumber}>
                            {displayLessonNumber(lesson)}
                          </Text>
                          <Text style={styles.cardTitle}>{lesson.title}</Text>
                        </View>
                        {lesson.summary ? <Text style={styles.muted}>{lesson.summary}</Text> : null}
                        <Text style={styles.lessonMeta}>
                          {lessonModule ? `${lessonModule} · ` : ''}
                          {lesson.theory_count} блока теории · {lesson.exercise_count} упражнений
                        </Text>
                        {lesson.worked ? <Text style={styles.worked}>✓ {t('Проработано')}</Text> : null}
                        <SwipeGrammarLesson
                          lesson={{
                            id: lesson.id,
                            title: lesson.title,
                            level: lesson.level,
                            module: lessonModule,
                            worked: lesson.worked,
                            exercise_count: lesson.exercise_count,
                            theory_count: lesson.theory_count,
                          }}
                          onSwipeLeft={() => navigation.navigate('GrammarLesson', {
                            id: lesson.id,
                            title: lesson.title,
                            source: plugin ? undefined : sourceOfLesson(lesson),
                            moduleTitle: showModules ? lessonModule : undefined,
                          })}
                          onSwipeRight={() => navigation.navigate('GrammarLesson', {
                            id: lesson.id,
                            title: lesson.title,
                            source: plugin ? undefined : sourceOfLesson(lesson),
                            moduleTitle: showModules ? lessonModule : undefined,
                          })}
                          onPress={() => navigation.navigate('GrammarLesson', {
                            id: lesson.id,
                            title: lesson.title,
                            source: plugin ? undefined : sourceOfLesson(lesson),
                            moduleTitle: showModules ? lessonModule : undefined,
                          })}
                        />
                      </Pressable>
                    );
                  })}
                </View>
              );
            })}
            {ofLevel.length > limit ? (
              <Pressable style={styles.moreButton} onPress={() => setLimit((n) => n + 12)}>
                <Text style={styles.moreText}>{t('Показать ещё уроки →')}</Text>
              </Pressable>
            ) : null}
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = () => StyleSheet.create({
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
    borderRadius: shape.card,
    borderWidth: shape.border,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  chipActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { color: colors.muted, fontSize: font.caption, fontWeight: '700' },
  chipTextActive: { color: colors.onAccent },
  section: {
    color: colors.accent,
    fontSize: font.heading,
    fontWeight: '700',
    marginTop: gap.small,
    marginBottom: gap.small,
  },
  card: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderRadius: shape.card,
    marginBottom: gap.medium,
    padding: gap.medium,
  },
  lessonHead: { flexDirection: 'row', alignItems: 'center', gap: gap.small, flexWrap: 'wrap' },
  cardTitle: { color: colors.text, fontSize: font.body, fontWeight: '600', flexShrink: 1 },
  muted: { color: colors.muted, fontSize: 15, lineHeight: 22, marginTop: 6 },
  lessonNumber: {
    backgroundColor: colors.cardAlt,
    borderRadius: shape.button,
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
    borderRadius: shape.card,
    marginBottom: gap.medium,
    paddingVertical: 13,
    alignItems: 'center',
  },
  moreText: { color: colors.text, fontSize: font.caption, fontWeight: '600' },
});
