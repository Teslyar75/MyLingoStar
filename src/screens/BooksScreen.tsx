import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import * as DocumentPicker from 'expo-document-picker';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../i18n/T';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  libraryBooks,
  uploadBook,
  type BookFile,
  type LibraryBook,
} from '../api/client';
import type { RootStack } from '../navigation/types';
import { colors, shape, gap, type as font, useSkinStyles } from '../theme';

type Nav = NativeStackNavigationProp<RootStack, 'Books'>;

const LANGS = [
  { id: 'en', label: 'English' },
  { id: 'de', label: 'Deutsch' },
  { id: 'fr', label: 'Français' },
  { id: 'es', label: 'Español' },
];

/** Полка книг из веб-версии: те же /api/texts и /api/library, без второй копии файлов. */
export function BooksScreen() {
  const styles = useSkinStyles(makeStyles);
  const navigation = useNavigation<Nav>();
  const [books, setBooks] = useState<LibraryBook[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [lang, setLang] = useState('en');

  const load = useCallback(() => {
    let alive = true;
    setLoading(true);
    void libraryBooks()
      .then((rows) => { if (alive) setBooks(rows); })
      .catch((e: unknown) => {
        if (alive) setError(e instanceof Error ? e.message : 'Не удалось загрузить полку');
      })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, []);

  useFocusEffect(useCallback(() => load(), [load]));

  const pick = async () => {
    setError(null);
    setStatus('');
    const picked = await DocumentPicker.getDocumentAsync({ type: '*/*', multiple: false });
    if (picked.canceled || !picked.assets?.length) return;
    const asset = picked.assets[0];
    const file = (asset.file ?? {
      uri: asset.uri,
      name: asset.name,
      type: asset.mimeType || 'application/octet-stream',
    }) as BookFile;
    setBusy(true);
    setStatus(`Загружаем ${asset.name}…`);
    try {
      const doc = await uploadBook(file, {
        title: asset.name.replace(/\.[^.]+$/, ''),
        lang,
      });
      setStatus(`«${doc.title}» на полке — можно читать.`);
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Не удалось загрузить книгу');
      setStatus('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Свои книги</Text>
        <Text style={styles.lead}>
          Загрузите книгу на иностранном языке — как в «Своём тексте» основного приложения.
          Файл попадёт на общую полку, и его можно читать здесь же.
        </Text>

        <Text style={styles.sectionTitle}>Язык книги</Text>
        <View style={styles.chips}>
          {LANGS.map((item) => (
            <Pressable
              key={item.id}
              style={[styles.chip, lang === item.id && styles.chipActive]}
              onPress={() => setLang(item.id)}
            >
              <Text style={[styles.chipText, lang === item.id && styles.chipTextActive]}>
                {item.label}
              </Text>
            </Pressable>
          ))}
        </View>

        <Pressable style={styles.upload} disabled={busy} onPress={() => void pick()}>
          {busy ? (
            <ActivityIndicator color={colors.onAccent} />
          ) : (
            <Text style={styles.uploadText}>＋ ЗАГРУЗИТЬ КНИГУ</Text>
          )}
        </Pressable>
        <Text style={styles.hint}>TXT, MD, HTML, EPUB, FB2, PDF · до 20 МБ</Text>
        {status ? <Text style={styles.status}>{status}</Text> : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Pressable style={styles.catalog} onPress={() => navigation.navigate('FreeBooks')}>
          <Text style={styles.catalogText}>🌍 СВОБОДНЫЕ КНИГИ ИЗ ИНТЕРНЕТА →</Text>
        </Pressable>
        <Text style={styles.hint}>
          Каталог Project Gutenberg: поиск, популярные и подборки по уровню A1…C2.
        </Text>

        <Text style={styles.sectionTitle}>Полка · {books.length}</Text>
        {loading ? <ActivityIndicator color={colors.accent} /> : null}
        {!loading && books.length === 0 ? (
          <Text style={styles.hint}>Пока пусто. Загрузите первую книгу — она появится здесь.</Text>
        ) : null}
        {books.map((book) => (
          <View key={book.text_id} style={styles.card}>
            <Text style={styles.cardTitle}>{book.title}</Text>
            <Text style={styles.muted}>
              {book.lang.toUpperCase()} · {book.words} слов · {book.segments} фрагментов
            </Text>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${Math.round(book.progress_pct)}%` }]} />
            </View>
            <Text style={styles.muted}>Прочитано {Math.round(book.progress_pct)}%</Text>
            <Pressable
              style={styles.read}
              onPress={() => navigation.navigate('BookReader', {
                id: book.text_id,
                title: book.title,
                position: book.sentence_id,
              })}
            >
              <Text style={styles.readText}>ЧИТАТЬ →</Text>
            </Pressable>
          </View>
        ))}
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
    paddingVertical: 8,
  },
  chipActive: { backgroundColor: colors.accent },
  chipText: { color: colors.muted, fontSize: font.caption, fontWeight: '700' },
  chipTextActive: { color: colors.onAccent },
  upload: {
    backgroundColor: colors.accent,
    borderRadius: shape.card,
    marginTop: gap.medium,
    paddingVertical: 15,
    alignItems: 'center',
  },
  uploadText: { color: colors.onAccent, fontSize: font.body, fontWeight: '700' },
  catalog: {
    backgroundColor: colors.cardAlt,
    borderColor: colors.accent,
    borderRadius: shape.card,
    borderWidth: shape.border,
    marginTop: gap.medium,
    paddingVertical: 15,
    alignItems: 'center',
  },
  catalogText: { color: colors.accent, fontSize: font.body, fontWeight: '700' },
  card: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderRadius: shape.card,
    marginTop: gap.medium,
    padding: gap.medium,
  },
  cardTitle: { color: colors.text, fontSize: font.heading, fontWeight: '700' },
  muted: { color: colors.muted, fontSize: font.caption, lineHeight: 20, marginTop: 4 },
  track: { backgroundColor: colors.bg, borderRadius: shape.button, height: 8, marginTop: gap.small, overflow: 'hidden' },
  fill: { backgroundColor: colors.accent, borderRadius: shape.button, height: 8 },
  read: { alignSelf: 'flex-start', marginTop: gap.small },
  readText: { color: colors.accent, fontSize: font.caption, fontWeight: '700' },
});
