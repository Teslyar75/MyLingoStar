import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { useCallback, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { englishProgress, wordOfDay } from '../api/client';
import type { EnglishProgress, WordOfDay } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import type { RootTabs } from '../navigation/types';
import { colors, gap, type as font } from '../theme';

type TodayData = { word: WordOfDay; progress: EnglishProgress };

export function TodayScreen() {
  const { pilot } = useAuth();
  const navigation = useNavigation<BottomTabNavigationProp<RootTabs>>();
  const [data, setData] = useState<TodayData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [word, progress] = await Promise.all([wordOfDay(), englishProgress()]);
      setData({ word, progress });
    } catch {
      setError('Не удалось загрузить данные. Проверьте соединение с сервером.');
    } finally {
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const date = new Date().toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load(); }} />}
      >
        <Text style={styles.date}>{date}</Text>
        <Text style={styles.title}>Сегодня</Text>
        <Text style={styles.greeting}>
          Привет, {pilot?.display_name || pilot?.callsign || 'пилот'}!
        </Text>

        {error && <Text style={styles.error}>{error}</Text>}

        {data && (
          <>
            <View style={styles.primaryCard}>
              <Text style={styles.cardLabel}>СЛОВО ДНЯ</Text>
              <Text style={styles.word}>{data.word.word}</Text>
              <Text style={styles.translation}>{data.word.translation}</Text>
              <Text style={styles.example}>{data.word.example}</Text>
              <Pressable
                style={styles.primaryButton}
                onPress={() => navigation.navigate('Learn')}
              >
                <Text style={styles.primaryButtonText}>Учить слова →</Text>
              </Pressable>
            </View>

            <View style={styles.stats}>
              <Stat label="Повторить" value={data.progress.due} />
              <Stat label="Серия, дней" value={data.progress.streak_days ?? 0} />
              <Stat label="XP сегодня" value={data.progress.xp_today ?? 0} />
            </View>
          </>
        )}

        <View style={styles.card}>
          <Text style={styles.cardHeading}>Задания</Text>
          <Text style={styles.cardText}>
            Назначенных заданий пока нет. Здесь появятся дедлайны преподавателя
            и вашего собственного плана.
          </Text>
        </View>

        <Text style={styles.hint}>
          Общий аккаунт Star Typing · слова и прогресс синхронизируются с сервером
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: gap.large, paddingBottom: 40 },
  date: { color: colors.accent, fontSize: font.caption, letterSpacing: 1 },
  title: { color: colors.text, fontSize: font.title, fontWeight: '700', marginTop: 4 },
  greeting: { color: colors.muted, fontSize: font.body, marginTop: 6, marginBottom: gap.large },
  error: { color: colors.danger, fontSize: font.body, marginBottom: gap.medium },
  primaryCard: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderRadius: 22,
    padding: gap.large,
  },
  cardLabel: { color: colors.accent, fontSize: font.caption, letterSpacing: 2 },
  word: { color: colors.text, fontSize: 38, fontWeight: '700', marginTop: 10 },
  translation: { color: colors.text, fontSize: font.heading, marginTop: 4 },
  example: { color: colors.muted, fontSize: font.body, lineHeight: 24, marginTop: gap.small },
  primaryButton: {
    backgroundColor: colors.accent,
    borderRadius: 14,
    marginTop: gap.large,
    paddingVertical: 14,
    alignItems: 'center',
  },
  primaryButtonText: { color: colors.bg, fontSize: font.body, fontWeight: '700' },
  stats: { flexDirection: 'row', gap: gap.small, marginTop: gap.medium },
  stat: {
    flex: 1,
    backgroundColor: colors.cardAlt,
    borderRadius: 16,
    padding: gap.medium,
  },
  statValue: { color: colors.text, fontSize: font.heading, fontWeight: '700' },
  statLabel: { color: colors.muted, fontSize: font.caption, marginTop: 4 },
  card: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderRadius: 18,
    marginTop: gap.medium,
    padding: gap.medium,
  },
  cardHeading: { color: colors.text, fontSize: font.heading, fontWeight: '600' },
  cardText: { color: colors.muted, fontSize: font.body, lineHeight: 24, marginTop: gap.small },
  hint: { color: colors.muted, fontSize: font.caption, lineHeight: 20, marginTop: gap.large },
});
