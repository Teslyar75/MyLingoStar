import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { englishSets } from '../api/client';
import type { EnglishSet } from '../api/client';
import { colors, gap, type as font } from '../theme';

export function LearnScreen() {
  const [sets, setSets] = useState<EnglishSet[]>([]);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      void englishSets()
        .then((rows) => { if (alive) { setSets(rows); setError(null); } })
        .catch(() => { if (alive) setError('Не удалось загрузить наборы слов.'); });
      return () => { alive = false; };
    }, []),
  );

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Учить</Text>
        <Text style={styles.lead}>Готовые наборы английского из общего аккаунта.</Text>

        {error && <Text style={styles.error}>{error}</Text>}

        {sets.map((set) => {
          const total = Math.max(1, set.total || 1);
          const percent = Math.min(100, Math.round((set.known / total) * 100));
          return (
            <View key={set.id} style={styles.card}>
              <Text style={styles.setName}>{set.title || set.name || set.id}</Text>
              <Text style={styles.setCount}>{set.known} / {set.total} выучено</Text>
              <View style={styles.track}>
                <View style={[styles.fill, { width: `${percent}%` }]} />
              </View>
            </View>
          );
        })}

        <View style={styles.card}>
          <Text style={styles.setName}>Грамматика Мёрфи</Text>
          <Text style={styles.cardText}>
            251 урок уже лежит в основном проекте. В телефоне откроется после
            подключения read-only API: те же уроки, упражнения и слова в начале.
          </Text>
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
  error: { color: colors.danger, fontSize: font.body, marginBottom: gap.medium },
  card: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderRadius: 18,
    marginBottom: gap.medium,
    padding: gap.medium,
  },
  setName: { color: colors.text, fontSize: font.heading, fontWeight: '600' },
  setCount: { color: colors.muted, fontSize: font.caption, marginTop: 6 },
  cardText: { color: colors.muted, fontSize: font.body, lineHeight: 24, marginTop: gap.small },
  track: { backgroundColor: colors.bg, borderRadius: 8, height: 8, marginTop: gap.medium, overflow: 'hidden' },
  fill: { backgroundColor: colors.accent, height: 8, borderRadius: 8 },
});
