import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../i18n/T';
import { SafeAreaView } from 'react-native-safe-area-context';

import { portalStats, type PortalStats } from '../api/client';
import { colors, shape, gap, type as font, useSkinStyles } from '../theme';

type Day = { key: string; count: number; future: boolean };
type Cell = Day & { st: number; mt: number };

const DAY_LABELS = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
const CELL = 13;
const CELL_GAP = 3;
const COLUMN = CELL + CELL_GAP;
const MONTH_ROW = 18;

const pad = (n: number) => String(n).padStart(2, '0');
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const dayStart = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d: Date, n: number) => {
  const next = dayStart(d);
  next.setDate(next.getDate() + n);
  return next;
};

function intensity(count: number): number {
  if (!count) return 0;
  if (count <= 2) return 1;
  if (count <= 5) return 2;
  if (count <= 10) return 3;
  return 4;
}

const CELL_COLORS = [
  colors.cardAlt,
  'rgba(95,224,200,0.25)',
  'rgba(95,224,200,0.45)',
  'rgba(95,224,200,0.7)',
  colors.accent,
];

/** Календарь активности: 365 дней, недели столбцами, как на GitHub. */
export function ActivityScreen() {
  const styles = useSkinStyles(makeStyles);
  const [stats, setStats] = useState<PortalStats | null>(null);
  const [selected, setSelected] = useState<Cell | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      setLoading(true);
      void portalStats()
        .then((data) => {
          if (!alive) return;
          setStats(data);
          setError(null);
          setLoading(false);
        })
        .catch(() => {
          if (!alive) return;
          setError('Не удалось загрузить активность.');
          setLoading(false);
        });
      return () => { alive = false; };
    }, []),
  );

  const weeks = useMemo(() => {
    const today = dayStart(new Date());
    const first = addDays(today, -364);
    const start = addDays(first, -first.getDay()); // воскресенье первой недели
    const counts = new Map<string, number>();
    const both = stats?.merged?.both ?? {};
    for (const [key, value] of stats?.merged?.activity ?? []) {
      counts.set(key, Number(value) || 0);
    }
    const result: Cell[][] = [];
    for (let cursor = start; cursor <= today; cursor = addDays(cursor, 7)) {
      const week: Cell[] = [];
      for (let weekday = 0; weekday < 7; weekday++) {
        const date = addDays(cursor, weekday);
        const key = iso(date);
        const pair = both[key] ?? [0, 0];
        week.push({
          key,
          count: counts.get(key) ?? 0,
          future: date > today,
          st: Number(pair[0]) || 0,
          mt: Number(pair[1]) || 0,
        });
      }
      result.push(week);
    }
    return result;
  }, [stats]);

  const months = useMemo(() => {
    const marks: Array<{ index: number; label: string }> = [];
    let previous = '';
    weeks.forEach((week, index) => {
      const month = week[0].key.slice(0, 7);
      if (previous && month !== previous) {
        marks.push({
          index,
          label: new Date(`${week[0].key}T00:00:00`).toLocaleDateString('ru-RU', { month: 'short' }),
        });
      }
      previous = month;
    });
    return marks;
  }, [weeks]);

  const merged = stats?.merged;
  const streak = merged?.streak ?? 0;
  const tests = merged?.tests ?? 0;
  const totalDays = (merged?.activity ?? []).filter(([, count]) => Number(count) > 0).length;

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Календарь активности</Text>
        <Text style={styles.lead}>
          Каждый квадрат — день занятий: слова, чтение и набор печати. Чем ярче клетка,
          тем больше подходов.
        </Text>

        <View style={styles.summary}>
          <View style={styles.summaryItem}>
            <Text style={styles.summaryValue}>{streak}</Text>
            <Text style={styles.summaryLabel}>серия, дней</Text>
          </View>
          <View style={styles.summaryItem}>
            <Text style={styles.summaryValue}>{tests}</Text>
            <Text style={styles.summaryLabel}>тестов</Text>
          </View>
          <View style={styles.summaryItem}>
            <Text style={styles.summaryValue}>{totalDays}</Text>
            <Text style={styles.summaryLabel}>активных дней</Text>
          </View>
        </View>

        {loading ? <ActivityIndicator color={colors.accent} /> : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}

        {!loading && !error ? (
          <View style={styles.calendar}>
            <View style={styles.labels}>
              <View style={styles.labelTop} />
              {DAY_LABELS.map((label, index) => (
                index % 2 === 0 ? (
                  <Text key={label} style={styles.dayLabel}>{label}</Text>
                ) : (
                  <View key={label} style={styles.daySpacer} />
                )
              ))}
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator contentContainerStyle={styles.weeksScroll}>
              <View>
                <View style={styles.months}>
                  {months.map((month) => (
                    <Text key={`${month.index}-${month.label}`} style={[styles.month, { left: month.index * COLUMN }]}>
                      {month.label}
                    </Text>
                  ))}
                </View>
                <View style={styles.weeks}>
                  {weeks.map((week, weekIndex) => (
                    <View key={weekIndex} style={styles.week}>
                      {week.map((cell) => (
                        <Pressable
                          key={cell.key}
                          disabled={cell.future}
                          onPress={() => setSelected(cell)}
                          style={[
                            styles.cell,
                            { backgroundColor: cell.future ? colors.bg : CELL_COLORS[intensity(cell.count)] },
                          ]}
                        />
                      ))}
                    </View>
                  ))}
                </View>
              </View>
            </ScrollView>
          </View>
        ) : null}

        <View style={styles.legend}>
          <Text style={styles.muted}>Меньше</Text>
          {CELL_COLORS.map((color, index) => (
            <View key={index} style={[styles.cell, { backgroundColor: color }]} />
          ))}
          <Text style={styles.muted}>Больше</Text>
        </View>

        {selected ? (
          <View style={styles.detail}>
            <Text style={styles.detailTitle}>{selected.key}</Text>
            <Text style={styles.detailText}>
              {selected.future ? 'Ещё не наступило.' : `${selected.count} подходов за день`}
            </Text>
            {selected.st || selected.mt ? (
              <Text style={styles.muted}>Здесь: Star Typing {selected.st} · Monkeytype {selected.mt}</Text>
            ) : null}
          </View>
        ) : (
          <Text style={styles.hint}>Нажмите на день, чтобы увидеть число подходов.</Text>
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
  summary: { flexDirection: 'row', gap: gap.small, marginBottom: gap.large },
  summaryItem: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderRadius: shape.card,
    borderWidth: shape.border,
    flex: 1,
    padding: gap.medium,
  },
  summaryValue: { color: colors.accent, fontSize: font.heading, fontWeight: '700' },
  summaryLabel: { color: colors.muted, fontSize: font.caption, marginTop: 4 },
  error: { color: colors.danger, fontSize: font.caption, marginBottom: gap.medium },
  calendar: { flexDirection: 'row', marginBottom: gap.medium },
  labels: { marginRight: gap.small },
  labelTop: { height: MONTH_ROW },
  dayLabel: { color: colors.muted, fontSize: 10, height: COLUMN, lineHeight: CELL },
  daySpacer: { height: COLUMN },
  weeksScroll: { paddingBottom: 4 },
  months: { height: MONTH_ROW },
  month: { color: colors.muted, fontSize: 10, position: 'absolute', top: 0 },
  weeks: { flexDirection: 'row', gap: CELL_GAP },
  week: { gap: CELL_GAP },
  cell: {
    borderRadius: shape.button,
    height: CELL,
    width: CELL,
  },
  legend: { alignItems: 'center', flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginBottom: gap.large },
  muted: { color: colors.muted, fontSize: font.caption },
  hint: { color: colors.muted, fontSize: font.caption, lineHeight: 20 },
  detail: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderRadius: shape.card,
    borderWidth: shape.border,
    padding: gap.medium,
  },
  detailTitle: { color: colors.accent, fontSize: font.body, fontWeight: '700' },
  detailText: { color: colors.text, fontSize: font.body, marginTop: 4 },
});
