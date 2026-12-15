import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../i18n/T';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  setWarehouseQualityGoal,
  warehouseCards,
  type WarehouseBundle,
  type WarehouseCard,
} from '../api/client';
import { PronunciationCheck } from '../components/PronunciationCheck';
import type { RootStack } from '../navigation/types';
import { colors, shape, gap, type as font, useSkinStyles } from '../theme';

type Nav = NativeStackNavigationProp<RootStack, 'Warehouse'>;
type State = 'today' | 'shelf' | 'away' | 'done';

const TABS: Array<{ id: State; title: string }> = [
  { id: 'today', title: 'Сегодня' },
  { id: 'shelf', title: 'Склад' },
  { id: 'away', title: 'В работе' },
  { id: 'done', title: 'Отработано' },
];
const GOALS = [5, 10, 15, 20];

/** Склад карточек: тот же зачёт, что в десктопе, но без трёх колонок. */
export function WarehouseScreen() {
  const styles = useSkinStyles(makeStyles);
  const navigation = useNavigation<Nav>();
  const [state, setState] = useState<State>('today');
  const [bundle, setBundle] = useState<WarehouseBundle | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hintFor, setHintFor] = useState<number | null>(null);
  const [goalFor, setGoalFor] = useState<number | null>(null);
  const [checkFor, setCheckFor] = useState<number | null>(null);

  const load = useCallback(() => {
    let alive = true;
    setBundle(null);
    void warehouseCards(state)
      .then((data) => { if (alive) { setBundle(data); setError(null); } })
      .catch(() => { if (alive) setError('Не удалось загрузить склад.'); });
    return () => { alive = false; };
  }, [state]);

  useFocusEffect(load);

  const changeGoal = async (card: WarehouseCard, goal: number) => {
    try {
      await setWarehouseQualityGoal(card.id, goal);
      setGoalFor(null);
      load();
    } catch {
      setError('Не удалось сохранить цель повторений.');
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Склад</Text>
        <Text style={styles.lead}>
          Выученные слова и живые примеры. Повторение засчитывается, когда оценка речи ≥ 80%.
        </Text>

        <View style={styles.tabs}>
          {TABS.map((tab) => (
            <Pressable
              key={tab.id}
              style={[styles.tab, state === tab.id && styles.tabActive]}
              onPress={() => setState(tab.id)}
            >
              <Text style={[styles.tabText, state === tab.id && styles.tabTextActive]}>
                {tab.title}
              </Text>
              {bundle ? (
                <Text style={[styles.tabCount, state === tab.id && styles.tabTextActive]}>
                  {bundle.counts[tab.id]}
                </Text>
              ) : null}
            </Pressable>
          ))}
        </View>

        {error ? <Text style={styles.error}>{error}</Text> : null}
        {!bundle ? <ActivityIndicator color={colors.accent} /> : null}
        {bundle && bundle.cards.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>Здесь пока пусто</Text>
            <Text style={styles.muted}>
              Отметьте слова как выученные в сканере — с примерами они появятся на складе.
            </Text>
          </View>
        ) : null}

        {(bundle?.cards ?? []).map((card) => {
          const goal = card.q_goal || 20;
          const filled = card.q_filled || 0;
          const pct = Math.min(100, Math.round((filled / goal) * 100));
          const expanded = goalFor === card.id;
          return (
            <View key={card.id} style={styles.card}>
              <Pressable
                style={styles.cardHead}
                onPress={() => navigation.navigate('Scanner', { word: card.word })}
              >
                <View style={styles.headText}>
                  <Text style={styles.word}>{card.word}</Text>
                  <Text style={styles.stars}>
                    {'★'.repeat(card.wh_stars || 0)}{'☆'.repeat(3 - (card.wh_stars || 0))}
                    {card.wh_avg ? ` · ${Math.round(card.wh_avg)}%` : ''}
                  </Text>
                </View>
                <Text style={styles.arrow}>→</Text>
              </Pressable>

              <View style={styles.revealRow}>
                <Pressable
                  style={[styles.revealButton, hintFor === card.id && styles.revealButtonActive]}
                  onPressIn={() => setHintFor(card.id)}
                  onPressOut={() => setHintFor(null)}
                  onTouchCancel={() => setHintFor(null)}
                >
                  <Text style={[styles.revealButtonText, hintFor === card.id && styles.revealButtonTextActive]}>
                    💡 ПЕРЕВОД
                  </Text>
                </Pressable>
                <Text style={styles.hintText}>
                  {hintFor === card.id
                    ? (card.translation || 'перевода нет')
                    : 'Удерживайте кнопку слева, чтобы увидеть перевод'}
                </Text>
              </View>

              <Text style={styles.progressLabel}>
                Качество: {filled} / {goal}
                {card.left_today !== undefined ? ` · сегодня ещё ${card.left_today}` : ''}
              </Text>
              <View style={styles.track}>
                <View style={[styles.fill, { width: `${pct}%` }]} />
              </View>

              <Pressable style={styles.goalToggle} onPress={() => setGoalFor(expanded ? null : card.id)}>
                <Text style={styles.link}>Цель повторений · {goal} →</Text>
              </Pressable>
              {expanded ? (
                <View style={styles.goalRow}>
                  {GOALS.map((n) => (
                    <Pressable
                      key={n}
                      style={[styles.goalChip, n === goal && styles.goalChipActive]}
                      onPress={() => void changeGoal(card, n)}
                    >
                      <Text style={[styles.goalChipText, n === goal && styles.goalChipTextActive]}>
                        {n}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              ) : null}

              <Pressable
                style={styles.checkToggle}
                onPress={() => setCheckFor(checkFor === card.id ? null : card.id)}
              >
                <Text style={styles.link}>
                  {checkFor === card.id ? 'СВЕРНУТЬ ПРОВЕРКУ' : 'ПРОВЕРИТЬ ПРОИЗНОШЕНИЕ →'}
                </Text>
              </Pressable>
              {checkFor === card.id ? (
                <PronunciationCheck
                  word={card.word}
                  wordId={card.id}
                  translation={card.translation || ''}
                  sentences={card.sentences ?? []}
                  initialMode="translation"
                />
              ) : null}
            </View>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = () => StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: gap.large, paddingBottom: 40 },
  title: { color: colors.text, fontSize: font.title, fontWeight: '700' },
  lead: { color: colors.muted, fontSize: font.body, lineHeight: 24, marginTop: 6, marginBottom: gap.large },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: gap.small, marginBottom: gap.medium },
  tab: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderRadius: shape.card,
    borderWidth: shape.border,
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  tabActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  tabText: { color: colors.muted, fontSize: font.caption, fontWeight: '700' },
  tabCount: { color: colors.muted, fontSize: font.caption },
  tabTextActive: { color: colors.onAccent },
  error: { color: colors.danger, fontSize: font.caption, marginBottom: gap.medium },
  empty: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderRadius: shape.card,
    marginBottom: gap.medium,
    padding: gap.medium,
  },
  emptyTitle: { color: colors.text, fontSize: font.heading, fontWeight: '700' },
  card: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderRadius: shape.card,
    marginBottom: gap.medium,
    padding: gap.medium,
  },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headText: { flexShrink: 1 },
  word: { color: colors.text, fontSize: font.heading, fontWeight: '700' },
  stars: { color: colors.warning, fontSize: font.caption, marginTop: 2 },
  arrow: { color: colors.accent, fontSize: font.heading },
  revealRow: { flexDirection: 'row', alignItems: 'flex-start', gap: gap.small, marginTop: gap.small },
  revealButton: {
    backgroundColor: colors.cardAlt,
    borderColor: colors.line,
    borderRadius: shape.button,
    borderWidth: shape.border,
    minWidth: 92,
    paddingHorizontal: 10,
    paddingVertical: 9,
    alignItems: 'center',
  },
  revealButtonActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  revealButtonText: { color: colors.muted, fontSize: font.caption, fontWeight: '700' },
  revealButtonTextActive: { color: colors.onAccent },
  hintText: { color: colors.muted, fontSize: font.caption, lineHeight: 20, flexShrink: 1, paddingTop: 9 },
  progressLabel: { color: colors.text, fontSize: font.caption, marginTop: gap.small },
  track: { backgroundColor: colors.bg, borderRadius: shape.button, height: 8, marginTop: 6, overflow: 'hidden' },
  fill: { backgroundColor: colors.accent, borderRadius: shape.button, height: 8 },
  goalToggle: { alignSelf: 'flex-start', marginTop: gap.small },
  checkToggle: { alignSelf: 'flex-start', marginTop: gap.medium },
  goalRow: { flexDirection: 'row', gap: gap.small, marginTop: gap.small },
  goalChip: {
    backgroundColor: colors.cardAlt,
    borderRadius: shape.button,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  goalChipActive: { backgroundColor: colors.accent },
  goalChipText: { color: colors.text, fontSize: font.caption, fontWeight: '700' },
  goalChipTextActive: { color: colors.onAccent },
  link: { color: colors.accent, fontSize: font.caption },
  muted: { color: colors.muted, fontSize: font.caption, lineHeight: 20, marginTop: 6 },
});
