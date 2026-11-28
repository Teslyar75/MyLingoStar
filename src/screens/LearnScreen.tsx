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
  type CefrLevelDetail,
  type CefrLevelRow,
  type EnglishSet,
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

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      void englishSets()
        .then((rows) => { if (alive) { setSets(rows); setError(null); } })
        .catch(() => { if (alive) setError('Не удалось загрузить наборы слов.'); });
      void englishCefrLevels()
        .then((data) => { if (alive) setLevels(data.levels ?? []); })
        .catch(() => { if (alive) setLevels([]); });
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

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Учить</Text>
        <Text style={styles.lead}>Слова, уровни и наборы — из общего аккаунта. Грамматика — отдельно.</Text>

        <Pressable
          style={styles.searchBar}
          onPress={() => navigation.navigate('Scanner', { word: query.trim() || undefined })}
        >
          <Text style={styles.searchIcon}>🔍</Text>
          <Text style={styles.searchPlaceholder}>Найти слово и разобрать его</Text>
        </Pressable>

        <Pressable style={styles.sectionLink} onPress={() => navigation.navigate('Warehouse')}>
          <View style={styles.sectionLinkHead}>
            <Text style={styles.sectionLinkTitle}>Склад слов</Text>
            <Text style={styles.sectionLinkArrow}>→</Text>
          </View>
          <Text style={styles.hint}>
            Качественные повторения, цель 5/10/15/20 и подсказка по удержанию.
          </Text>
        </Pressable>

        <Pressable style={styles.sectionLink} onPress={() => navigation.navigate('Books')}>
          <View style={styles.sectionLinkHead}>
            <Text style={styles.sectionLinkTitle}>Свои книги</Text>
            <Text style={styles.sectionLinkArrow}>→</Text>
          </View>
          <Text style={styles.hint}>
            Загрузите книгу на иностранном языке и читайте её в приложении.
          </Text>
        </Pressable>

        <Pressable style={styles.sectionLink} onPress={() => navigation.navigate('Grammar')}>
          <View style={styles.sectionLinkHead}>
            <Text style={styles.sectionLinkTitle}>Грамматика Мёрфи</Text>
            <Text style={styles.sectionLinkArrow}>→</Text>
          </View>
          <Text style={styles.hint}>251 урок с теорией, таблицами и упражнениями — в своём разделе.</Text>
        </Pressable>

        {error && <Text style={styles.error}>{error}</Text>}

        <Text style={styles.sectionTitle}>Уровни A1 — C2</Text>
        <Text style={styles.hint}>
          {levels.length
            ? `${levels.length} уровней · каждый следующий открывается на 80% предыдущего`
            : 'Загружаем уровни…'}
        </Text>
        <View style={styles.chips}>
          {levels.map((level) => (
            <Pressable
              key={level.id}
              style={[styles.chip, openLevel === level.id && styles.chipActive]}
              onPress={() => openCefr(level.id)}
            >
              <Text style={[styles.chipText, openLevel === level.id && styles.chipTextActive]}>
                {level.unlocked ? level.id : `🔒 ${level.id}`}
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

        <Text style={styles.sectionTitle}>Частотные наборы</Text>
        <Text style={styles.hint}>
          Каждый следующий набор открывается после 80% предыдущего — без привязки к A1…C2.
        </Text>
        {sets.map((set) => {
          const total = Math.max(1, set.total || 1);
          const percent = Math.min(100, Math.round((set.known / total) * 100));
          const locked = set.unlocked === false;
          return (
            <View key={set.id} style={styles.card}>
              <View style={styles.cardHead}>
                <Text style={styles.cardTitle}>
                  {locked ? '🔒 ' : ''}{set.title || set.name || set.id}
                </Text>
              </View>
              <Text style={styles.muted}>{set.known} / {set.total} выучено · {percent}%</Text>
              {locked && set.hint ? <Text style={styles.lockHint}>{set.hint}</Text> : null}
              <View style={styles.track}>
                <View style={[styles.fill, locked && styles.fillLocked, { width: `${percent}%` }]} />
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
  sectionLink: {
    backgroundColor: colors.cardAlt,
    borderColor: colors.line,
    borderRadius: 16,
    marginBottom: gap.large,
    padding: gap.medium,
  },
  sectionLinkHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: gap.small },
  sectionLinkTitle: { color: colors.text, fontSize: font.heading, fontWeight: '700' },
  sectionLinkArrow: { color: colors.accent, fontSize: font.heading, fontWeight: '700' },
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
  cardHead: { flexDirection: 'row', justifyContent: 'space-between', gap: gap.small },
  cardTitle: { color: colors.text, fontSize: font.body, fontWeight: '600', lineHeight: 24, flexShrink: 1 },
  level: { color: colors.accent, fontSize: font.caption, fontWeight: '700' },
  lockHint: { color: colors.warning, fontSize: font.caption, lineHeight: 20, marginTop: 6 },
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
  fillLocked: { backgroundColor: colors.muted },
});
