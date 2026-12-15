import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../i18n/T';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  contentCefrLevel,
  contentCefrLevels,
  contentMark,
  contentSets,
  type CefrLevelDetail,
  type CefrLevelRow,
  type EnglishSet,
  type WordMark,
} from '../api/client';
import { SwipeWordRow } from '../components/SwipeWordRow';
import { useLanguage } from '../i18n/LanguageContext';
import type { RootStack } from '../navigation/types';
import { colors, shape, gap, type as font, useSkinStyles } from '../theme';

type Props = NativeStackScreenProps<RootStack, 'Sets'>;
type Mode = 'cefr' | 'frequency';
type SortView = 'main' | 'known' | 'unknown';
type Counts = { main: number; known: number; unknown: number };

const PAGE_SIZE = 24;
const VIEW_MARK: Record<SortView, string> = { main: 'main', known: 'known', unknown: 'unknown' };

/** Два экрана в одном маршруте: A1…C2 и частотные наборы — разные лестницы. */
export function SetsScreen({ route, navigation }: Props) {
  const styles = useSkinStyles(makeStyles);
  const mode: Mode = route.params?.mode === 'frequency' ? 'frequency' : 'cefr';
  const isCefr = mode === 'cefr';
  const { t, learningLanguage } = useLanguage();
  const canSort = !learningLanguage || learningLanguage === 'en';

  const [levels, setLevels] = useState<CefrLevelRow[]>([]);
  const [level, setLevel] = useState<string | null>(null);
  const [detail, setDetail] = useState<CefrLevelDetail | null>(null);
  const [view, setView] = useState<SortView>('main');
  const [words, setWords] = useState<CefrLevelDetail['words']>([]);
  const [counts, setCounts] = useState<Counts>({ main: 0, known: 0, unknown: 0 });
  const [cefrLoading, setCefrLoading] = useState(false);
  const [moreLoading, setMoreLoading] = useState(false);

  const [sets, setSets] = useState<EnglishSet[]>([]);
  const [error, setError] = useState<string | null>(null);
  /** Повторный тап по уже открытому набору/уровню должен снова потянуть данные. */
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let alive = true;
    void contentSets(learningLanguage)
      .then((rows) => { if (alive) setSets(rows); })
      .catch(() => { if (alive) setError(t('Не удалось загрузить наборы слов.')); });
    void contentCefrLevels(learningLanguage)
      .then((data) => { if (alive) setLevels(data.levels ?? []); })
      .catch(() => { if (alive) setLevels([]); });
    return () => { alive = false; };
  }, [learningLanguage, t]);

  useEffect(() => {
    if (!isCefr || !level) return;
    let alive = true;
    setCefrLoading(true);
    setWords([]);
    void contentCefrLevel(learningLanguage, level, {
      offset: 0,
      limit: PAGE_SIZE,
      mark: canSort ? VIEW_MARK[view] : 'all',
    })
      .then((data) => {
        if (!alive) return;
        setDetail(data);
        setWords(data.words ?? []);
        setCounts(data.marks ?? { main: data.total ?? 0, known: 0, unknown: 0 });
        setError(null);
      })
      .catch(() => { if (alive) { setDetail(null); setError(t('Не удалось открыть уровень.')); } })
      .finally(() => { if (alive) setCefrLoading(false); });
    return () => { alive = false; };
  }, [isCefr, learningLanguage, level, view, reload, canSort, t]);

  const openCefr = useCallback((id: string) => {
    setLevel(id);
    setView('main');
    setWords([]);
    setDetail(null);
    setReload((value) => value + 1);
  }, []);

  const visibleTotal = canSort ? counts[view] : counts.main;

  const loadMoreCefr = useCallback(() => {
    if (!level || cefrLoading || moreLoading) return;
    if (words.length >= visibleTotal) return;
    setMoreLoading(true);
    void contentCefrLevel(learningLanguage, level, {
      offset: words.length,
      limit: PAGE_SIZE,
      mark: canSort ? VIEW_MARK[view] : 'all',
    })
      .then((data) => {
        setWords((current) => {
          const seen = new Set(current.map((row) => `${row.id}:${row.word}`));
          const next = (data.words ?? []).filter((row) => !seen.has(`${row.id}:${row.word}`));
          return [...current, ...next];
        });
        if (data.marks) setCounts(data.marks);
      })
      .catch(() => setError(t('Не удалось открыть уровень.')))
      .finally(() => setMoreLoading(false));
  }, [canSort, cefrLoading, learningLanguage, level, moreLoading, t, view, visibleTotal, words.length]);

  const onSwipe = useCallback(
    (item: CefrLevelDetail['words'][number], target: WordMark) => {
      setWords((current) => current.filter((row) => `${row.id}:${row.word}` !== `${item.id}:${item.word}`));
      setCounts((current) => {
        const next = { ...current };
        if (view === 'main' && target === 'known') { next.main -= 1; next.known += 1; }
        else if (view === 'main' && target === 'unknown') { next.main -= 1; next.unknown += 1; }
        else if (view === 'known' && target === '') { next.known -= 1; next.main += 1; }
        else if (view === 'unknown' && target === '') { next.unknown -= 1; next.main += 1; }
        return {
          main: Math.max(0, next.main),
          known: Math.max(0, next.known),
          unknown: Math.max(0, next.unknown),
        };
      });
      void contentMark(learningLanguage, item, target).catch(() => {
        setError(t('Не удалось сохранить отметку. Список обновлён с сервера.'));
        setReload((value) => value + 1);
      });
    },
    [learningLanguage, t, view],
  );

  const title = isCefr ? 'Наборы слов A1 — C2' : 'Другие наборы слов';
  const plugin = learningLanguage && learningLanguage !== 'en';
  const hint = isCefr
    ? plugin
      ? 'Уровни от A1 до C2. Слова приходят из плагина выбранного языка.'
      : 'Восемь уровней. Каждый следующий открывается на 80% предыдущего.'
    : plugin
      ? 'Частотные наборы выбранного языка. Слова приходят из плагина.'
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

                    {canSort ? (
                      <View style={styles.plates}>
                        <Pressable
                          style={[styles.plate, view === 'main' && styles.plateActive]}
                          onPress={() => setView('main')}
                        >
                          <Text style={[styles.plateLabel, view === 'main' && styles.plateLabelActive]}>
                            {t('Слова')}
                          </Text>
                          <Text style={[styles.plateCount, view === 'main' && styles.plateLabelActive]}>{counts.main}</Text>
                        </Pressable>
                        <Pressable
                          style={[styles.plate, view === 'known' && styles.plateKnown]}
                          onPress={() => setView('known')}
                        >
                          <Text style={[styles.plateLabel, view === 'known' && styles.plateLabelActive]}>
                            {t('Знаю')}
                          </Text>
                          <Text style={[styles.plateCount, view === 'known' && styles.plateLabelActive]}>{counts.known}</Text>
                        </Pressable>
                        <Pressable
                          style={[styles.plate, view === 'unknown' && styles.plateUnknown]}
                          onPress={() => setView('unknown')}
                        >
                          <Text style={[styles.plateLabel, view === 'unknown' && styles.plateLabelActive]}>
                            {t('Не знаю')}
                          </Text>
                          <Text style={[styles.plateCount, view === 'unknown' && styles.plateLabelActive]}>{counts.unknown}</Text>
                        </Pressable>
                      </View>
                    ) : null}

                    {words.map((item) => (
                      <SwipeWordRow
                        key={`${item.id || item.slug}:${item.word}`}
                        word={item.word}
                        ipa={item.ipa}
                        translation={item.translation || item.ru}
                        onPress={() => navigation.navigate('Scanner', { word: item.word })}
                        onSwipeRight={canSort ? () => onSwipe(item, view === 'main' ? 'known' : '') : undefined}
                        onSwipeLeft={canSort ? () => onSwipe(item, view === 'main' ? 'unknown' : '') : undefined}
                        leftLabel={view === 'main' ? t('НЕ ЗНАЮ') : t('В ОСНОВНОЙ')}
                        rightLabel={view === 'main' ? t('ЗНАЮ') : t('В ОСНОВНОЙ')}
                      />
                    ))}
                    {!words.length && !cefrLoading ? (
                      <Text style={styles.hint}>
                        {view === 'main'
                          ? t('В уровне пока нет слов.')
                          : t('Здесь пока пусто — верните слова свайпом в основной список.')}
                      </Text>
                    ) : null}
                    {words.length < visibleTotal ? (
                      <Pressable style={styles.more} onPress={loadMoreCefr}>
                        {moreLoading ? (
                          <ActivityIndicator color={colors.accent} />
                        ) : (
                          <Text style={styles.moreText}>{t('Ещё слова →')}</Text>
                        )}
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
                  style={styles.card}
                  disabled={locked}
                  onPress={() => navigation.navigate('SetWords', { id: set.id, title: set.title || set.name || set.id })}
                >
                  <Text style={styles.cardTitle}>
                    {locked ? '🔒 ' : ''}{set.title || set.name || set.id}
                  </Text>
                  <Text style={styles.muted}>{set.known} / {set.total} выучено · {percent}%</Text>
                  {locked && set.hint ? <Text style={styles.lock}>{set.hint}</Text> : null}
                  <View style={styles.track}>
                    <View style={[styles.fill, locked && styles.fillLocked, { width: `${percent}%` }]} />
                  </View>
                  {!locked ? <Text style={styles.openHint}>Открыть слова →</Text> : null}
                </Pressable>
              );
            })}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = () => StyleSheet.create({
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
    borderRadius: shape.card,
    borderWidth: shape.border,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  chipActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipLocked: { opacity: 0.55 },
  chipText: { color: colors.muted, fontSize: font.caption, fontWeight: '700' },
  chipTextActive: { color: colors.onAccent },
  plates: { flexDirection: 'row', gap: gap.small, marginBottom: gap.medium, marginTop: 10 },
  plate: {
    alignItems: 'center',
    backgroundColor: colors.cardAlt,
    borderColor: colors.line,
    borderRadius: shape.card,
    borderWidth: shape.border,
    flex: 1,
    paddingHorizontal: 6,
    paddingVertical: 10,
  },
  plateActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  plateKnown: { backgroundColor: colors.accentSoft, borderColor: colors.accent },
  plateUnknown: { backgroundColor: colors.danger, borderColor: colors.danger },
  plateLabel: { color: colors.muted, fontSize: font.caption, fontWeight: '700' },
  plateLabelActive: { color: colors.onAccent },
  plateCount: { color: colors.text, fontSize: font.heading, fontWeight: '800', marginTop: 2 },
  card: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderRadius: shape.card,
    borderWidth: shape.border,
    marginBottom: gap.medium,
    padding: gap.medium,
  },
  cardTitle: { color: colors.text, fontSize: font.body, fontWeight: '700', lineHeight: 24 },
  hint: { color: colors.muted, fontSize: font.caption, lineHeight: 20 },
  muted: { color: colors.muted, fontSize: font.caption, lineHeight: 20, marginTop: 4 },
  lock: { color: colors.warning, fontSize: font.caption, lineHeight: 20, marginTop: 6 },
  openHint: { color: colors.accent, fontSize: font.caption, fontWeight: '700', marginTop: 8 },
  track: { backgroundColor: colors.bg, borderRadius: shape.button, height: 8, marginTop: 10, overflow: 'hidden' },
  fill: { backgroundColor: colors.accent, borderRadius: shape.button, height: '100%' },
  fillLocked: { backgroundColor: colors.muted },
  more: { alignItems: 'center', marginTop: gap.medium, paddingVertical: 12 },
  moreText: { color: colors.accent, fontSize: font.caption, fontWeight: '700' },
});
