import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../i18n/T';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  englishCefrLevel,
  englishCefrLevels,
  englishSets,
  setWords as fetchSetWords,
  type CefrLevelDetail,
  type CefrLevelRow,
  type EnglishSet,
  type SetWordRow,
} from '../api/client';
import type { RootStack } from '../navigation/types';
import { colors, gap, type as font } from '../theme';

type Props = NativeStackScreenProps<RootStack, 'Sets'>;
type Mode = 'cefr' | 'frequency';
const PAGE_SIZE = 24;

/** Два экрана в одном маршруте: A1…C2 и частотные наборы — разные лестницы. */
export function SetsScreen({ route, navigation }: Props) {
  const mode: Mode = route.params?.mode === 'frequency' ? 'frequency' : 'cefr';
  const isCefr = mode === 'cefr';

  const [levels, setLevels] = useState<CefrLevelRow[]>([]);
  const [level, setLevel] = useState<string | null>(null);
  const [detail, setDetail] = useState<CefrLevelDetail | null>(null);
  const [page, setPage] = useState(0);
  const [cefrLoading, setCefrLoading] = useState(false);

  const [sets, setSets] = useState<EnglishSet[]>([]);
  const [openSet, setOpenSet] = useState<string | null>(null);
  const [words, setWords] = useState<SetWordRow[]>([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [wordsLoading, setWordsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Повторный тап по уже открытому набору/уровню должен снова потянуть данные. */
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let alive = true;
    void englishSets()
      .then((rows) => { if (alive) setSets(rows); })
      .catch(() => { if (alive) setError('Не удалось загрузить наборы слов.'); });
    void englishCefrLevels()
      .then((data) => { if (alive) setLevels(data.levels ?? []); })
      .catch(() => { if (alive) setLevels([]); });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!isCefr || !level) return;
    let alive = true;
    setCefrLoading(true);
    void englishCefrLevel(level, page, PAGE_SIZE)
      .then((data) => { if (alive) { setDetail(data); setError(null); } })
      .catch(() => { if (alive) { setDetail(null); setError('Не удалось открыть уровень.'); } })
      .finally(() => { if (alive) setCefrLoading(false); });
    return () => { alive = false; };
  }, [isCefr, level, page, reload]);

  useEffect(() => {
    if (isCefr || !openSet) return;
    let alive = true;
    setWordsLoading(true);
    void fetchSetWords(openSet, { offset, limit: PAGE_SIZE })
      .then((data) => {
        if (!alive) return;
        setWords((current) => (offset === 0 ? data.items ?? [] : [...current, ...data.items ?? []]));
        setTotal(data.total ?? 0);
        setError(null);
      })
      .catch((e: unknown) => {
        if (alive) setError(e instanceof Error ? e.message : 'Набор закрыт или недоступен.');
      })
      .finally(() => { if (alive) setWordsLoading(false); });
    return () => { alive = false; };
  }, [isCefr, openSet, offset, reload]);

  const openCefr = useCallback((id: string) => {
    setLevel(id);
    setPage(0);
    setDetail(null);
    setReload((value) => value + 1);
  }, []);

  const openFrequency = useCallback((id: string) => {
    setOpenSet(id);
    setOffset(0);
    setWords([]);
    setTotal(0);
    setReload((value) => value + 1);
  }, []);

  const title = isCefr ? 'Наборы слов A1 — C2' : 'Другие наборы слов';
  const hint = isCefr
    ? 'Восемь уровней. Каждый следующий открывается на 80% предыдущего.'
    : 'Частотные наборы идут своей цепочкой: 1000 → 3000 → 10000 → 20000 → dev-interview.';

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.lead}>{hint}</Text>
        {error ? <Text style={styles.error}>{error}</Text> : null}

        {isCefr ? (
          <>
            <Text style={styles.section}>УРОВНИ</Text>
            <View style={styles.chips}>
              {levels.map((row) => (
                <Pressable
                  key={row.id}
                  style={[styles.chip, level === row.id && styles.chipActive, !row.unlocked && styles.chipLocked]}
                  disabled={!row.unlocked}
                  onPress={() => openCefr(row.id)}
                >
                  <Text style={[styles.chipText, level === row.id && styles.chipTextActive]}>
                    {row.unlocked ? '' : '🔒 '}{row.id}
                  </Text>
                </Pressable>
              ))}
            </View>
            {!levels.length ? <ActivityIndicator color={colors.accent} /> : null}
            {level ? (
              <View style={styles.card}>
                {cefrLoading && !detail ? (
                  <ActivityIndicator color={colors.accent} />
                ) : detail?.unlocked === false ? (
                  <Text style={styles.lock}>{detail.hint || 'Уровень ещё закрыт.'}</Text>
                ) : (
                  <>
                    <Text style={styles.cardTitle}>
                      {detail?.title || level} · {detail?.known ?? 0}/{detail?.total ?? 0} выучено
                    </Text>
                    {(detail?.words ?? []).map((item) => (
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
                    {detail && page + 1 < (detail.pages ?? 1) ? (
                      <Pressable style={styles.more} onPress={() => setPage((p) => p + 1)}>
                        <Text style={styles.moreText}>Ещё слова →</Text>
                      </Pressable>
                    ) : null}
                  </>
                )}
              </View>
            ) : (
              <Text style={styles.hint}>Нажмите уровень, чтобы увидеть слова.</Text>
            )}
          </>
        ) : (
          <>
            <Text style={styles.section}>НАБОРЫ</Text>
            {sets.map((set) => {
              const locked = set.unlocked === false;
              const percent = Math.min(100, Math.round(set.pct ?? (set.total ? (100 * set.known) / set.total : 0)));
              return (
                <Pressable
                  key={set.id}
                  style={[styles.card, openSet === set.id && styles.cardActive]}
                  disabled={locked}
                  onPress={() => openFrequency(set.id)}
                >
                  <Text style={styles.cardTitle}>
                    {locked ? '🔒 ' : ''}{set.title || set.name || set.id}
                  </Text>
                  <Text style={styles.muted}>{set.known} / {set.total} выучено · {percent}%</Text>
                  {locked && set.hint ? <Text style={styles.lock}>{set.hint}</Text> : null}
                  <View style={styles.track}>
                    <View style={[styles.fill, locked && styles.fillLocked, { width: `${percent}%` }]} />
                  </View>
                  {!locked ? <Text style={styles.openHint}>{openSet === set.id ? 'Открыт ↑' : 'Открыть слова →'}</Text> : null}
                </Pressable>
              );
            })}

            {openSet ? (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Слова набора · {total}</Text>
                {wordsLoading && !words.length ? <ActivityIndicator color={colors.accent} /> : null}
                {words.map((item) => (
                  <Pressable
                    key={item.id}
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
                {offset + words.length < total ? (
                  <Pressable style={styles.more} onPress={() => setOffset((n) => n + PAGE_SIZE)}>
                    <Text style={styles.moreText}>Ещё слова →</Text>
                  </Pressable>
                ) : null}
              </View>
            ) : null}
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
  lead: { color: colors.muted, fontSize: font.body, lineHeight: 24, marginTop: 6, marginBottom: gap.large },
  error: { color: colors.danger, fontSize: font.caption, lineHeight: 20, marginBottom: gap.medium },
  section: { color: colors.muted, fontSize: font.caption, fontWeight: '700', letterSpacing: 1, marginBottom: 6 },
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
  chipLocked: { opacity: 0.55 },
  chipText: { color: colors.muted, fontSize: font.caption, fontWeight: '700' },
  chipTextActive: { color: colors.bg },
  card: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderRadius: 18,
    borderWidth: 1,
    marginBottom: gap.medium,
    padding: gap.medium,
  },
  cardActive: { borderColor: colors.accent },
  cardTitle: { color: colors.text, fontSize: font.body, fontWeight: '700', lineHeight: 24 },
  hint: { color: colors.muted, fontSize: font.caption, lineHeight: 20 },
  muted: { color: colors.muted, fontSize: font.caption, lineHeight: 20, marginTop: 4 },
  lock: { color: colors.warning, fontSize: font.caption, lineHeight: 20, marginTop: 6 },
  openHint: { color: colors.accent, fontSize: font.caption, fontWeight: '700', marginTop: 8 },
  track: { backgroundColor: colors.bg, borderRadius: 8, height: 8, marginTop: 10, overflow: 'hidden' },
  fill: { backgroundColor: colors.accent, borderRadius: 8, height: '100%' },
  fillLocked: { backgroundColor: colors.muted },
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
  more: { alignItems: 'center', marginTop: gap.medium, paddingVertical: 12 },
  moreText: { color: colors.accent, fontSize: font.caption, fontWeight: '700' },
});
