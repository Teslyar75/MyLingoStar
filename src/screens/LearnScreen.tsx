import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useCallback, useState } from 'react';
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
  englishCefrLevel,
  englishCefrLevels,
  englishSets,
  grammarIndex,
  type CefrLevelDetail,
  type CefrLevelRow,
  type EnglishSet,
  type GrammarLessonRow,
} from '../api/client';
import type { RootStack } from '../navigation/types';
import { colors, gap, type as font } from '../theme';

type Nav = NativeStackNavigationProp<RootStack, 'Tabs'>;

export function LearnScreen() {
  const navigation = useNavigation<Nav>();
  const [sets, setSets] = useState<EnglishSet[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');

  const [levels, setLevels] = useState<CefrLevelRow[]>([]);
  const [openLevel, setOpenLevel] = useState<string | null>(null);
  const [levelDetail, setLevelDetail] = useState<CefrLevelDetail | null>(null);
  const [page, setPage] = useState(0);

  const [grammar, setGrammar] = useState<GrammarLessonRow[]>([]);
  const [grammarLevel, setGrammarLevel] = useState('A1');
  const [grammarLimit, setGrammarLimit] = useState(12);

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      void englishSets()
        .then((rows) => { if (alive) { setSets(rows); setError(null); } })
        .catch(() => { if (alive) setError('Не удалось загрузить наборы слов.'); });
      void englishCefrLevels()
        .then((data) => { if (alive) setLevels(data.levels ?? []); })
        .catch(() => { if (alive) setLevels([]); });
      void grammarIndex()
        .then((data) => { if (alive) setGrammar(data.lessons ?? []); })
        .catch(() => { if (alive) setGrammar([]); });
      return () => { alive = false; };
    }, []),
  );

  const openCefr = useCallback((id: string, nextPage = 0) => {
    setOpenLevel(id);
    setPage(nextPage);
    setLevelDetail(null);
    void englishCefrLevel(id, nextPage)
      .then((data) => { if (openLevel === id || nextPage === 0) setLevelDetail(data); })
      .catch(() => setLevelDetail(null));
  }, [openLevel, page]);

  const grammarLevels = Array.from(new Set(grammar.map((lesson) => lesson.level).filter(Boolean)));
  const visibleGrammar = grammar
    .filter((lesson) => !grammarLevel || lesson.level === grammarLevel)
    .slice(0, grammarLimit);

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Учить</Text>
        <Text style={styles.lead}>Уровни, уроки и готовые наборы — из общего аккаунта.</Text>

        <Pressable
          style={styles.searchBar}
          onPress={() => navigation.navigate('Scanner', { word: query.trim() || undefined })}
        >
          <Text style={styles.searchIcon}>🔍</Text>
          <Text style={styles.searchPlaceholder}>Найти слово и разобрать его</Text>
        </Pressable>

        {error && <Text style={styles.error}>{error}</Text>}

        <Text style={styles.sectionTitle}>Уровни A1 — C2</Text>
        <Text style={styles.hint}>{levels.length ? `${levels.length} уровней, слова грузятся порциями` : 'Загружаем уровни…'}</Text>
        <View style={styles.chips}>
          {levels.map((level) => (
            <Pressable
              key={level.id}
              style={[styles.chip, openLevel === level.id && styles.chipActive]}
              onPress={() => openCefr(level.id)}
            >
              <Text style={[styles.chipText, openLevel === level.id && styles.chipTextActive]}>
                {level.id}
              </Text>
            </Pressable>
          ))}
        </View>

        {openLevel ? (
          <View style={styles.card}>
            {!levelDetail || (levelDetail.level !== openLevel && page === 0) ? (
              <ActivityIndicator color={colors.accent} />
            ) : levelDetail.unlocked === false ? (
              <Text style={styles.muted}>{levelDetail.hint || 'Уровень ещё закрыт.'}</Text>
            ) : (
              <>
                <Text style={styles.cardTitle}>
                  {levelDetail.title || openLevel} · {levelDetail.known}/{levelDetail.total} выучено
                </Text>
                {(levelDetail.words ?? []).map((item) => (
                  <Pressable
                    key={item.id || item.slug}
                    style={styles.wordRow}
                    onPress={() => navigation.navigate('Scanner', { word: item.word })}
                  >
                    <View>
                      <Text style={styles.wordEn}>{item.word}</Text>
                      {item.ipa ? <Text style={styles.muted}>{item.ipa}</Text> : null}
                    </View>
                    <Text style={styles.wordRu}>{item.translation || item.ru || '→'}</Text>
                  </Pressable>
                ))}
                {page + 1 < (levelDetail.pages ?? 1) ? (
                  <Pressable style={styles.moreButton} onPress={() => openCefr(openLevel, page + 1)}>
                    <Text style={styles.moreText}>Ещё слова →</Text>
                  </Pressable>
                ) : null}
              </>
            )}
          </View>
        ) : null}

        <Text style={styles.sectionTitle}>Грамматика Мёрфи</Text>
        <Text style={styles.hint}>
          {grammar.length ? `${grammar.length} уроков с теорией и упражнениями` : 'Загружаем уроки…'}
        </Text>
        <View style={styles.chips}>
          {grammarLevels.map((level) => (
            <Pressable
              key={level}
              style={[styles.chip, grammarLevel === level && styles.chipActive]}
              onPress={() => { setGrammarLevel(level); setGrammarLimit(12); }}
            >
              <Text style={[styles.chipText, grammarLevel === level && styles.chipTextActive]}>
                {level}
              </Text>
            </Pressable>
          ))}
        </View>
        {visibleGrammar.map((lesson) => (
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
          </Pressable>
        ))}
        {grammar.filter((lesson) => lesson.level === grammarLevel).length > grammarLimit ? (
          <Pressable style={styles.moreButton} onPress={() => setGrammarLimit((n) => n + 12)}>
            <Text style={styles.moreText}>Показать ещё уроки →</Text>
          </Pressable>
        ) : null}

        <Text style={styles.sectionTitle}>Частотные наборы</Text>
        {sets.map((set) => {
          const total = Math.max(1, set.total || 1);
          const percent = Math.min(100, Math.round((set.known / total) * 100));
          return (
            <View key={set.id} style={styles.card}>
              <Text style={styles.cardTitle}>{set.title || set.name || set.id}</Text>
              <Text style={styles.muted}>{set.known} / {set.total} выучено</Text>
              <View style={styles.track}>
                <View style={[styles.fill, { width: `${percent}%` }]} />
              </View>
            </View>
          );
        })}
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
  searchBar: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: gap.small,
    marginBottom: gap.large,
    paddingHorizontal: gap.medium,
    paddingVertical: 14,
  },
  searchIcon: { fontSize: 20 },
  searchPlaceholder: { color: colors.muted, fontSize: font.body },
  sectionTitle: { color: colors.text, fontSize: font.heading, fontWeight: '700', marginBottom: 6, marginTop: gap.large },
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
  cardTitle: { color: colors.text, fontSize: font.body, fontWeight: '600', lineHeight: 24 },
  muted: { color: colors.muted, fontSize: font.caption, lineHeight: 20, marginTop: 6 },
  wordRow: {
    borderTopColor: colors.line,
    borderTopWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: gap.small,
    paddingVertical: 12,
  },
  wordEn: { color: colors.text, fontSize: font.body, fontWeight: '600' },
  wordRu: { color: colors.accent, fontSize: font.caption, flexShrink: 1, textAlign: 'right' },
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
  moreButton: {
    backgroundColor: colors.cardAlt,
    borderRadius: 12,
    marginBottom: gap.medium,
    paddingVertical: 13,
    alignItems: 'center',
  },
  moreText: { color: colors.text, fontSize: font.caption, fontWeight: '600' },
  track: { backgroundColor: colors.bg, borderRadius: 8, height: 8, marginTop: gap.medium, overflow: 'hidden' },
  fill: { backgroundColor: colors.accent, height: 8, borderRadius: 8 },
});
