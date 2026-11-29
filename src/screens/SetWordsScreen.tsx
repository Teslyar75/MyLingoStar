import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { contentSetWords, type SetWordRow } from '../api/client';
import { useLanguage } from '../i18n/LanguageContext';
import { Text } from '../i18n/T';
import type { RootStack } from '../navigation/types';
import { colors, gap, type as font } from '../theme';

type Props = NativeStackScreenProps<RootStack, 'SetWords'>;
const PAGE_SIZE = 24;

/** Отдельная страница выбранного набора: слова сразу перед глазами, без прокрутки списка наборов. */
export function SetWordsScreen({ route, navigation }: Props) {
  const { id, title } = route.params;
  const { t, learningLanguage } = useLanguage();
  const [words, setWords] = useState<SetWordRow[]>([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(false);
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
    void contentSetWords(learningLanguage, id, { offset, limit: PAGE_SIZE })
      .then((data) => {
        if (!alive) return;
        setWords((current) => (offset === 0 ? data.items ?? [] : [...current, ...data.items ?? []]));
        setTotal(data.total ?? 0);
        setHint(data.unlocked === false ? data.hint || t('Набор ещё закрыт.') : null);
        setError(null);
      })
      .catch((cause: unknown) => {
        if (alive) {
          setError(cause instanceof Error ? cause.message : t('Не удалось загрузить слова набора.'));
        }
      })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [id, offset, reload, learningLanguage, t]);

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>{title || id}</Text>
        <Text style={styles.lead}>{total} · {t('Нажмите слово, чтобы отработать его')}</Text>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {hint ? <Text style={styles.hint}>{hint}</Text> : null}

        <View style={styles.card}>
          {loading && !words.length ? <ActivityIndicator color={colors.accent} /> : null}
          {words.map((item) => (
            <Pressable
              key={item.id}
              style={styles.wordRow}
              onPress={() => navigation.navigate('Scanner', { word: item.word })}
            >
              <View>
                <Text style={styles.word}>{item.word}</Text>
                {item.ipa ? <Text style={styles.muted}>{item.ipa}</Text> : null}
                {item.worked ? <Text style={styles.worked}>✓ {t('Проработано')}</Text> : null}
              </View>
              <Text style={styles.translation}>{item.translation || item.ru || '→'}</Text>
            </Pressable>
          ))}
          {!loading && !words.length && !error && !hint ? (
            <Text style={styles.muted}>{t('В наборе пока нет слов.')}</Text>
          ) : null}
          {offset + words.length < total ? (
            <Pressable style={styles.more} onPress={() => setOffset((value) => value + PAGE_SIZE)}>
              <Text style={styles.moreText}>{t('Ещё слова →')}</Text>
            </Pressable>
          ) : null}
        </View>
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
  hint: { color: colors.warning, fontSize: font.caption, lineHeight: 20, marginBottom: gap.medium },
  card: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderRadius: 18,
    borderWidth: 1,
    padding: gap.medium,
  },
  wordRow: {
    borderTopColor: colors.line,
    borderTopWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: gap.small,
    paddingVertical: 12,
  },
  word: { color: colors.text, fontSize: font.body, fontWeight: '600' },
  translation: { color: colors.accent, fontSize: font.caption, flexShrink: 1, textAlign: 'right' },
  muted: { color: colors.muted, fontSize: font.caption, lineHeight: 20, marginTop: 4 },
  worked: { color: colors.accent, fontSize: font.caption, lineHeight: 20, marginTop: 2 },
  more: { alignItems: 'center', marginTop: gap.medium, paddingVertical: 12 },
  moreText: { color: colors.accent, fontSize: font.caption, fontWeight: '700' },
});
