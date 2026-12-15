import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { contentMark, contentSetWords, type SetWordRow, type WordMark } from '../api/client';
import { SwipeWordRow } from '../components/SwipeWordRow';
import { useLanguage } from '../i18n/LanguageContext';
import { Text } from '../i18n/T';
import type { RootStack } from '../navigation/types';
import { colors, shape, gap, type as font, useSkinStyles } from '../theme';

type Props = NativeStackScreenProps<RootStack, 'SetWords'>;
type SortView = 'main' | 'known' | 'unknown';

const PAGE_SIZE = 24;
const VIEW_MARK: Record<SortView, string> = { main: 'main', known: 'known', unknown: 'unknown' };
type Counts = { main: number; known: number; unknown: number };

/**
 * Страница набора: сверху плитки быстрой сортировки, ниже — слова.
 * Свайп вправо → «Знаю», влево → «Не знаю». В боковых списках любой свайп
 * возвращает слово в основной список. Ничего не грузим заранее: по 24 слова.
 */
export function SetWordsScreen({ route, navigation }: Props) {
  const styles = useSkinStyles(makeStyles);
  const { id, title } = route.params;
  const { t, learningLanguage } = useLanguage();
  const canSort = !learningLanguage || learningLanguage === 'en';

  const [view, setView] = useState<SortView>('main');
  const [words, setWords] = useState<SetWordRow[]>([]);
  const [counts, setCounts] = useState<Counts>({ main: 0, known: 0, unknown: 0 });
  const [loading, setLoading] = useState(false);
  const [moreLoading, setMoreLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  /** Повторный вход в тот же набор должен обновить слова. */
  const [reload, setReload] = useState(0);

  useEffect(() => {
    navigation.setOptions({ title: title || t('Слова набора') });
  }, [navigation, title, t]);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setWords([]);
    setError(null);
    void contentSetWords(learningLanguage, id, {
      offset: 0,
      limit: PAGE_SIZE,
      mark: canSort ? VIEW_MARK[view] : 'all',
    })
      .then((data) => {
        if (!alive) return;
        setWords(data.items ?? []);
        setCounts(data.marks ?? { main: data.total ?? 0, known: 0, unknown: 0 });
        setHint(data.unlocked === false ? data.hint || t('Набор ещё закрыт.') : null);
      })
      .catch((cause: unknown) => {
        if (alive) {
          setError(cause instanceof Error ? cause.message : t('Не удалось загрузить слова набора.'));
        }
      })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [id, view, reload, learningLanguage, canSort, t]);

  const visibleTotal = canSort ? counts[view] : counts.main;

  const loadMore = useCallback(() => {
    if (loading || moreLoading) return;
    if (words.length >= visibleTotal) return;
    setMoreLoading(true);
    void contentSetWords(learningLanguage, id, {
      offset: words.length,
      limit: PAGE_SIZE,
      mark: canSort ? VIEW_MARK[view] : 'all',
    })
      .then((data) => {
        setWords((current) => {
          const seen = new Set(current.map((row) => `${row.id}:${row.word}`));
          const next = (data.items ?? []).filter((row) => !seen.has(`${row.id}:${row.word}`));
          return [...current, ...next];
        });
        if (data.marks) setCounts(data.marks);
      })
      .catch((cause: unknown) => {
        setError(cause instanceof Error ? cause.message : t('Не удалось загрузить слова набора.'));
      })
      .finally(() => setMoreLoading(false));
  }, [canSort, id, learningLanguage, loading, moreLoading, t, view, visibleTotal, words.length]);

  const onSwipe = useCallback(
    (item: SetWordRow, target: WordMark) => {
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

  const emptyText = view === 'main'
    ? t('В наборе пока нет слов.')
    : t('Здесь пока пусто — верните слова свайпом в основной список.');

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>{title || id}</Text>
        <Text style={styles.lead}>
          {visibleTotal} · {view === 'main' ? t('Свайп вправо — знаю, влево — не знаю') : t('Свайп — вернуть в основной список')}
        </Text>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {hint ? <Text style={styles.hint}>{hint}</Text> : null}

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

        <View style={styles.card}>
          {loading && !words.length ? <ActivityIndicator color={colors.accent} /> : null}
          {words.map((item) => (
            <SwipeWordRow
              key={`${item.id}:${item.word}`}
              word={item.word}
              ipa={item.ipa}
              translation={item.translation || item.ru}
              note={item.worked ? `✓ ${t('Проработано')}` : undefined}
              onPress={() => navigation.navigate('Scanner', { word: item.word })}
              onSwipeRight={canSort ? () => onSwipe(item, view === 'main' ? 'known' : '') : undefined}
              onSwipeLeft={canSort ? () => onSwipe(item, view === 'main' ? 'unknown' : '') : undefined}
              leftLabel={view === 'main' ? t('НЕ ЗНАЮ') : t('В ОСНОВНОЙ')}
              rightLabel={view === 'main' ? t('ЗНАЮ') : t('В ОСНОВНОЙ')}
            />
          ))}
          {!loading && !words.length && !error && !hint ? (
            <Text style={styles.muted}>{emptyText}</Text>
          ) : null}
          {words.length < visibleTotal ? (
            <Pressable style={styles.more} onPress={loadMore}>
              {moreLoading ? (
                <ActivityIndicator color={colors.accent} />
              ) : (
                <Text style={styles.moreText}>{t('Ещё слова →')}</Text>
              )}
            </Pressable>
          ) : null}
        </View>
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
  hint: { color: colors.warning, fontSize: font.caption, lineHeight: 20, marginBottom: gap.medium },
  plates: { flexDirection: 'row', gap: gap.small, marginBottom: gap.medium },
  plate: {
    alignItems: 'center',
    backgroundColor: colors.card,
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
    padding: gap.medium,
  },
  muted: { color: colors.muted, fontSize: font.caption, lineHeight: 20, marginTop: 4 },
  more: { alignItems: 'center', marginTop: gap.medium, paddingVertical: 12 },
  moreText: { color: colors.accent, fontSize: font.caption, fontWeight: '700' },
});
