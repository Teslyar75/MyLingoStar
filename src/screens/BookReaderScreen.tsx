import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as Speech from 'expo-speech';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { bookContent, saveBookPosition } from '../api/client';
import type { RootStack } from '../navigation/types';
import { colors, gap, type as font } from '../theme';

type Props = NativeStackScreenProps<RootStack, 'BookReader'>;

/** Приём readable-size: длинная книга режется на страницы по ~1200 символов. */
const PAGE_CHARS = 1200;

const locale = (lang: string) => ({
  en: 'en-US', de: 'de-DE', fr: 'fr-FR', es: 'es-ES', it: 'it-IT',
}[lang.toLowerCase()] ?? lang);

/** Чтение загруженной книги с сохранением позиции на общей полке. */
export function BookReaderScreen({ route }: Props) {
  const { id, title, position = 0 } = route.params;
  const [body, setBody] = useState('');
  const [lang, setLang] = useState('en');
  const [index, setIndex] = useState(Math.max(0, position));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    void bookContent(id)
      .then((doc) => {
        if (!alive) return;
        setBody(doc.body || '');
        setLang(doc.lang || 'en');
      })
      .catch((e: unknown) => {
        if (alive) setError(e instanceof Error ? e.message : 'Книга не загрузилась');
      })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [id]);

  const pages = useMemo(() => {
    const paras = body.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
    const out: string[] = [];
    let buf = '';
    for (const para of paras) {
      const next = buf ? `${buf}\n\n${para}` : para;
      if (buf && next.length > PAGE_CHARS) {
        out.push(buf);
        buf = para;
      } else {
        buf = next;
      }
    }
    if (buf) out.push(buf);
    return out;
  }, [body]);

  const total = pages.length;
  const current = total ? pages[Math.min(index, total - 1)] ?? '' : '';
  const percent = total ? Math.round(((Math.min(index, total - 1) + 1) / total) * 100) : 0;

  const go = (delta: number) => {
    if (!total) return;
    const next = Math.max(0, Math.min(total - 1, index + delta));
    setIndex(next);
    void saveBookPosition(id, next, 'reader').catch(() => undefined);
  };

  const speak = () => {
    if (current) void Speech.speak(current, { language: locale(lang), rate: 0.9 });
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>{title || 'Книга'}</Text>
        <Text style={styles.meta}>
          {lang.toUpperCase()} · страница {total ? Math.min(index + 1, total) : 0}/{total} · {percent}%
        </Text>
        {loading ? <ActivityIndicator color={colors.accent} /> : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {!loading && total === 0 ? <Text style={styles.hint}>В книге нет текста.</Text> : null}

        <Text style={styles.body}>{current}</Text>

        <View style={styles.row}>
          <Pressable style={[styles.nav, index === 0 && styles.navOff]} disabled={index === 0} onPress={() => go(-1)}>
            <Text style={styles.navText}>← НАЗАД</Text>
          </Pressable>
          <Pressable style={styles.nav} onPress={() => go(1)}>
            <Text style={styles.navText}>ДАЛЬШЕ →</Text>
          </Pressable>
        </View>
        <Pressable style={styles.speak} onPress={speak}>
          <Text style={styles.speakText}>🔊 ПРОСЛУШАТЬ СТРАНИЦУ</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: gap.large, paddingBottom: 40 },
  title: { color: colors.text, fontSize: font.heading, fontWeight: '700' },
  meta: { color: colors.muted, fontSize: font.caption, marginTop: 4 },
  hint: { color: colors.muted, fontSize: font.body, marginTop: gap.large },
  error: { color: colors.danger, fontSize: font.caption, marginTop: gap.small },
  body: {
    color: colors.text,
    fontSize: font.body,
    lineHeight: 28,
    marginTop: gap.large,
  },
  row: { flexDirection: 'row', gap: gap.small, marginTop: gap.large },
  nav: {
    backgroundColor: colors.cardAlt,
    borderColor: colors.line,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  navOff: { opacity: 0.4 },
  navText: { color: colors.text, fontSize: font.caption, fontWeight: '700' },
  speak: { alignSelf: 'flex-start', marginTop: gap.medium },
  speakText: { color: colors.accent, fontSize: font.caption, fontWeight: '700' },
});
