import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Text } from '../i18n/T';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  catalogCefr,
  catalogPopular,
  catalogSearch,
  importCatalogBook,
  type CatalogBook,
} from '../api/client';
import type { RootStack } from '../navigation/types';
import { colors, shape, gap, type as font, useSkinStyles } from '../theme';

type Nav = NativeStackNavigationProp<RootStack, 'FreeBooks'>;
type Mode = 'popular' | 'search' | 'cefr';

const LANGS = [
  { id: '', label: 'Любой' },
  { id: 'en', label: 'English' },
  { id: 'de', label: 'Deutsch' },
  { id: 'fr', label: 'Français' },
  { id: 'es', label: 'Español' },
  { id: 'it', label: 'Italiano' },
];
const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

/** Каталог свободных книг из веб-версии: те же /api/catalog/gutenberg/*, без второй копии. */
export function FreeBooksScreen() {
  const styles = useSkinStyles(makeStyles);
  const navigation = useNavigation<Nav>();
  const [mode, setMode] = useState<Mode>('popular');
  const [lang, setLang] = useState('en');
  const [query, setQuery] = useState('');
  const [level, setLevel] = useState('A1');
  const [page, setPage] = useState(1);
  const [books, setBooks] = useState<CatalogBook[]>([]);
  const [count, setCount] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState('');
  const seq = useRef(0);

  const load = useCallback(async (nextMode: Mode, nextPage: number, append: boolean) => {
    const my = ++seq.current;
    setError(null);
    setLoading(true);
    if (!append) {
      setBooks([]);
      setCount(0);
      setHasMore(false);
    }
    try {
      const data = nextMode === 'search'
        ? await catalogSearch(query.trim(), nextPage, lang)
        : nextMode === 'cefr'
          ? await catalogCefr(level, nextPage, lang)
          : await catalogPopular(nextPage, lang);
      if (my !== seq.current) return;
      setBooks((prev) => (append ? [...prev, ...data.results] : data.results));
      setCount(data.count);
      setHasMore(data.next);
      setPage(nextPage);
    } catch (e) {
      if (my === seq.current) setError(e instanceof Error ? e.message : 'Каталог недоступен');
    } finally {
      if (my === seq.current) setLoading(false);
    }
  }, [lang, level, query]);

  // Первая лента грузится при открытии экрана — как «Свободные книги» в вебе.
  const booted = useRef(false);
  useEffect(() => {
    if (booted.current) return;
    booted.current = true;
    void load('popular', 1, false);
  }, [load]);

  const switchMode = (next: Mode) => {
    setMode(next);
    setStatus('');
    if (next === 'popular') void load('popular', 1, false);
    else if (next === 'cefr') void load('cefr', 1, false);
  };

  const importBook = async (book: CatalogBook) => {
    setError(null);
    setStatus('');
    setBusyId(book.id);
    try {
      const imported = await importCatalogBook(book.id, { title: book.title, lang: lang || 'en' });
      setStatus(`«${imported.title}» на полке — открываем чтение.`);
      navigation.navigate('BookReader', {
        id: imported.text_id,
        title: imported.title,
        position: 0,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Не удалось скачать книгу');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Свободные книги</Text>
        <Text style={styles.lead}>
          Каталог Project Gutenberg. Выберите книгу — сервер скачает её и положит на вашу полку,
          здесь же можно будет читать.
        </Text>

        <Text style={styles.sectionTitle}>Язык</Text>
        <View style={styles.chips}>
          {LANGS.map((item) => (
            <Pressable
              key={item.id}
              style={[styles.chip, lang === item.id && styles.chipActive]}
              onPress={() => { setLang(item.id); void load(mode, 1, false); }}
            >
              <Text style={[styles.chipText, lang === item.id && styles.chipTextActive]}>
                {item.label}
              </Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.chips}>
          <Pressable
            style={[styles.chip, mode === 'popular' && styles.chipActive]}
            onPress={() => switchMode('popular')}
          >
            <Text style={[styles.chipText, mode === 'popular' && styles.chipTextActive]}>
              ПОПУЛЯРНЫЕ
            </Text>
          </Pressable>
          <Pressable
            style={[styles.chip, mode === 'search' && styles.chipActive]}
            onPress={() => switchMode('search')}
          >
            <Text style={[styles.chipText, mode === 'search' && styles.chipTextActive]}>
              ПОИСК
            </Text>
          </Pressable>
          <Pressable
            style={[styles.chip, mode === 'cefr' && styles.chipActive]}
            onPress={() => switchMode('cefr')}
          >
            <Text style={[styles.chipText, mode === 'cefr' && styles.chipTextActive]}>
              ПО УРОВНЮ
            </Text>
          </Pressable>
        </View>

        {mode === 'search' ? (
          <View style={styles.search}>
            <TextInput
              style={styles.input}
              placeholder="Название или автор"
              placeholderTextColor={colors.muted}
              value={query}
              onChangeText={setQuery}
              onSubmitEditing={() => void load('search', 1, false)}
            />
            <Pressable
              style={styles.searchButton}
              disabled={!query.trim() || loading}
              onPress={() => void load('search', 1, false)}
            >
              <Text style={styles.searchText}>НАЙТИ</Text>
            </Pressable>
          </View>
        ) : null}

        {mode === 'cefr' ? (
          <View style={styles.chips}>
            {LEVELS.map((item) => (
              <Pressable
                key={item}
                style={[styles.chip, level === item && styles.chipActive]}
                onPress={() => { setLevel(item); void load('cefr', 1, false); }}
              >
                <Text style={[styles.chipText, level === item && styles.chipTextActive]}>
                  {item}
                </Text>
              </Pressable>
            ))}
          </View>
        ) : null}

        {status ? <Text style={styles.status}>{status}</Text> : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Text style={styles.sectionTitle}>
          {mode === 'cefr' ? `Подборка ${level}` : mode === 'search' ? 'Результаты' : 'Популярные'}
          {count ? ` · ${count}` : ''}
        </Text>
        {loading && books.length === 0 ? <ActivityIndicator color={colors.accent} /> : null}
        {!loading && books.length === 0 && !error ? (
          <Text style={styles.hint}>Ничего не нашлось — попробуйте другой запрос или язык.</Text>
        ) : null}

        {books.map((book) => (
          <View key={`${book.id}-${book.cefr ?? ''}`} style={styles.card}>
            <Text style={styles.cardTitle}>{book.title}</Text>
            <Text style={styles.muted}>
              {book.authors || 'Автор не указан'}
              {book.languages.length ? ` · ${book.languages.join(', ').toUpperCase()}` : ''}
              {book.download_count ? ` · ↓${book.download_count}` : ''}
            </Text>
            {book.cefr ? <Text style={styles.badge}>{book.cefr}</Text> : null}
            <Pressable
              style={styles.download}
              disabled={busyId !== null}
              onPress={() => void importBook(book)}
            >
              {busyId === book.id ? (
                <ActivityIndicator color={colors.onAccent} />
              ) : (
                <Text style={styles.downloadText}>⇩ СКАЧАТЬ НА ПОЛКУ</Text>
              )}
            </Pressable>
          </View>
        ))}

        {hasMore ? (
          <Pressable style={styles.more} onPress={() => void load(mode, page + 1, true)}>
            <Text style={styles.moreText}>ЕЩЁ →</Text>
          </Pressable>
        ) : null}

        <Text style={styles.hint}>
          Книги общественного достояния · скачивание и очистку текста делает сервер, как в веб-версии.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = () => StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: gap.large, paddingBottom: 40 },
  title: { color: colors.text, fontSize: font.title, fontWeight: '700' },
  lead: { color: colors.muted, fontSize: font.body, lineHeight: 24, marginTop: 6, marginBottom: gap.large },
  sectionTitle: { color: colors.text, fontSize: font.heading, fontWeight: '700', marginTop: gap.large },
  hint: { color: colors.muted, fontSize: font.caption, lineHeight: 20, marginTop: gap.small },
  status: { color: colors.accent, fontSize: font.caption, lineHeight: 20, marginTop: gap.small },
  error: { color: colors.danger, fontSize: font.caption, lineHeight: 20, marginTop: gap.small },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: gap.small, marginTop: gap.small },
  chip: {
    backgroundColor: colors.cardAlt,
    borderRadius: shape.card,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  chipActive: { backgroundColor: colors.accent },
  chipText: { color: colors.muted, fontSize: font.caption, fontWeight: '700' },
  chipTextActive: { color: colors.onAccent },
  search: { flexDirection: 'row', gap: gap.small, alignItems: 'center', marginTop: gap.small },
  input: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderRadius: shape.card,
    borderWidth: shape.border,
    color: colors.text,
    flex: 1,
    fontSize: font.body,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  searchButton: {
    backgroundColor: colors.accent,
    borderRadius: shape.card,
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  searchText: { color: colors.onAccent, fontSize: font.caption, fontWeight: '700' },
  card: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderRadius: shape.card,
    marginTop: gap.medium,
    padding: gap.medium,
  },
  cardTitle: { color: colors.text, fontSize: font.body, fontWeight: '700', lineHeight: 24 },
  muted: { color: colors.muted, fontSize: font.caption, lineHeight: 20, marginTop: 4 },
  badge: {
    alignSelf: 'flex-start',
    backgroundColor: colors.accentSoft,
    borderRadius: shape.button,
    color: colors.accent,
    fontSize: font.caption,
    fontWeight: '700',
    marginTop: gap.small,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  download: {
    backgroundColor: colors.accent,
    borderRadius: shape.card,
    marginTop: gap.small,
    paddingVertical: 12,
    alignItems: 'center',
  },
  downloadText: { color: colors.onAccent, fontSize: font.caption, fontWeight: '700' },
  more: { alignSelf: 'flex-start', marginTop: gap.medium },
  moreText: { color: colors.accent, fontSize: font.caption, fontWeight: '700' },
});
