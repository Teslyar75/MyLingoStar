import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Text } from '../i18n/T';
import { SafeAreaView } from 'react-native-safe-area-context';

import { englishVerbs, type VerbSummary } from '../api/client';
import type { RootStack } from '../navigation/types';
import { colors, shape, gap, type as font, useSkinStyles } from '../theme';

type Props = NativeStackScreenProps<RootStack, 'Verbs'>;

/** Список глаголов: выбор сразу открывает отдельный экран с примерами. */
export function VerbScreen({ navigation }: Props) {
  const styles = useSkinStyles(makeStyles);
  const [query, setQuery] = useState('');
  const [verbs, setVerbs] = useState<VerbSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    const timer = setTimeout(() => {
      void englishVerbs(query.trim(), 400)
        .then((data) => { if (alive) { setVerbs(data.items ?? []); setError(null); } })
        .catch(() => { if (alive) { setVerbs([]); setError('Не удалось загрузить глаголы.'); } })
        .finally(() => { if (alive) setLoading(false); });
    }, 200);
    return () => { alive = false; clearTimeout(timer); };
  }, [query]);

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>Склонение глаголов</Text>
        <Text style={styles.lead}>
          Найдите глагол — откроется отдельный экран с примерами, всеми 12 временами и
          проверкой произношения.
        </Text>

        <TextInput
          style={styles.input}
          value={query}
          onChangeText={setQuery}
          placeholder="Например, go"
          placeholderTextColor={colors.muted}
          autoCapitalize="none"
          returnKeyType="search"
        />
        {loading ? <ActivityIndicator color={colors.accent} /> : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {!loading && !verbs.length && !error ? (
          <Text style={styles.hint}>Ничего не найдено. Попробуйте другую форму глагола.</Text>
        ) : null}
        {verbs.map((row) => (
          <Pressable
            key={row.lemma}
            style={styles.wordRow}
            onPress={() => navigation.navigate('VerbDetail', { lemma: row.lemma })}
          >
            <View style={styles.wordText}>
              <Text style={styles.wordEn}>{row.lemma}</Text>
              <Text style={styles.muted}>
                {[row.ru, row.v2 && `V2 ${row.v2}`, row.v3 && `V3 ${row.v3}`]
                  .filter(Boolean)
                  .join(' · ') || 'правильный глагол'}
              </Text>
              {row.worked ? <Text style={styles.worked}>✓ Проработано</Text> : null}
            </View>
            <Text style={styles.arrow}>→</Text>
          </Pressable>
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
  input: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderRadius: shape.card,
    borderWidth: shape.border,
    color: colors.text,
    fontSize: font.body,
    paddingHorizontal: gap.medium,
    paddingVertical: 13,
  },
  wordRow: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderRadius: shape.card,
    borderWidth: shape.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: gap.small,
    paddingHorizontal: gap.medium,
    paddingVertical: 12,
  },
  wordText: { flexShrink: 1 },
  wordEn: { color: colors.text, fontSize: font.body, fontWeight: '700' },
  muted: { color: colors.muted, fontSize: font.caption, lineHeight: 20, marginTop: 2 },
  worked: { color: colors.accent, fontSize: font.caption, lineHeight: 20, marginTop: 2 },
  arrow: { color: colors.accent, fontSize: font.heading, fontWeight: '700' },
  hint: { color: colors.muted, fontSize: font.caption, lineHeight: 20, marginTop: gap.medium },
  error: { color: colors.danger, fontSize: font.caption, lineHeight: 20, marginTop: gap.medium },
});
