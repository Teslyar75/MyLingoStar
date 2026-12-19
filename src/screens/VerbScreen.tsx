import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Text } from '../i18n/T';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  englishVerbs,
  getVerbMarks,
  setVerbMark,
  type VerbSummary,
  type WordMark,
} from '../api/client';
import { SwipeWordRow } from '../components/SwipeWordRow';
import type { RootStack } from '../navigation/types';
import { colors, shape, gap, type as font, useSkinStyles } from '../theme';
import {
  applyVerbMark,
  countVerbMarks,
  filterVerbsByView,
  resolveVerbSwipeTarget,
  type VerbMarkValue,
  type VerbSortView,
} from '../verbMarks';

type Props = NativeStackScreenProps<RootStack, 'Verbs'>;

/** Список глаголов: свайп вправо = «Знаю», влево = «Не знаю», тап открывает 12 времён. */
export function VerbScreen({ navigation }: Props) {
  const styles = useSkinStyles(makeStyles);
  const [query, setQuery] = useState('');
  const [view, setView] = useState<VerbSortView>('main');
  const [verbs, setVerbs] = useState<VerbSummary[]>([]);
  const [marks, setMarks] = useState<Record<string, VerbMarkValue>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    void getVerbMarks()
      .then((res) => {
        if (alive && res.marks) setMarks(res.marks);
      })
      .catch(() => {
        /* offline */
      });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    const timer = setTimeout(() => {
      void englishVerbs(query.trim(), 400)
        .then((data) => {
          if (alive) {
            setVerbs(data.items ?? []);
            if (data.marks) setMarks(data.marks);
            setError(null);
          }
        })
        .catch(() => { if (alive) { setVerbs([]); setError('Не удалось загрузить глаголы.'); } })
        .finally(() => { if (alive) setLoading(false); });
    }, 200);
    return () => { alive = false; clearTimeout(timer); };
  }, [query]);

  const onSwipe = useCallback((row: VerbSummary, target: WordMark) => {
    setMarks((prev) => applyVerbMark(prev, row.lemma, target));
    void setVerbMark(row.lemma, target)
      .then((res) => {
        if (res.marks) setMarks(res.marks);
      })
      .catch(() => {
        /* keep optimistic state */
      });
  }, []);

  const counts = countVerbMarks(verbs, marks);
  const visible = filterVerbsByView(verbs, marks, view);

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>Склонение глаголов</Text>
        <Text style={styles.lead}>
          Свайп вправо — «Знаю», влево — «Не знаю». Тап открывает 12 времён и проверку произношения.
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

        <View style={styles.tabs}>
          {([
            ['main', `Новые · ${counts.main}`],
            ['known', `Знаю · ${counts.known}`],
            ['unknown', `Не знаю · ${counts.unknown}`],
          ] as const).map(([key, label]) => (
            <Pressable
              key={key}
              style={[styles.tab, view === key && styles.tabActive]}
              onPress={() => setView(key)}
            >
              <Text style={[styles.tabText, view === key && styles.tabTextActive]}>{label}</Text>
            </Pressable>
          ))}
        </View>

        {loading ? <ActivityIndicator color={colors.accent} /> : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {!loading && !visible.length && !error ? (
          <Text style={styles.hint}>
            {view === 'main'
              ? 'Ничего не найдено. Попробуйте другую форму глагола или откройте «Знаю» / «Не знаю».'
              : 'В этом списке пока пусто.'}
          </Text>
        ) : null}

        <View style={styles.list}>
          {visible.map((row) => (
            <SwipeWordRow
              key={`${view}-${row.lemma}`}
              word={row.lemma}
              translation={row.ru || '→'}
              ipa={
                [row.v2 && `V2 ${row.v2}`, row.v3 && `V3 ${row.v3}`]
                  .filter(Boolean)
                  .join(' · ') || 'правильный глагол'
              }
              note={row.worked ? '✓ Проработано' : undefined}
              onPress={() => navigation.navigate('VerbDetail', { lemma: row.lemma })}
              onSwipeRight={() => onSwipe(row, resolveVerbSwipeTarget(view, 'right'))}
              onSwipeLeft={() => onSwipe(row, resolveVerbSwipeTarget(view, 'left'))}
              rightLabel={view === 'known' ? 'ВЕРНУТЬ' : 'ЗНАЮ'}
              leftLabel={view === 'unknown' ? 'ВЕРНУТЬ' : 'НЕ ЗНАЮ'}
            />
          ))}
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
  tabs: {
    flexDirection: 'row',
    gap: gap.small,
    marginTop: gap.medium,
    marginBottom: gap.small,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderRadius: shape.card,
    borderWidth: shape.border,
    paddingVertical: 8,
    paddingHorizontal: 6,
  },
  tabActive: {
    borderColor: colors.accent,
    backgroundColor: colors.accentSoft,
  },
  tabText: { color: colors.muted, fontSize: font.caption, fontWeight: '600' },
  tabTextActive: { color: colors.accent, fontWeight: '700' },
  list: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderRadius: shape.card,
    borderWidth: shape.border,
    marginTop: gap.small,
    overflow: 'hidden',
  },
  hint: { color: colors.muted, fontSize: font.caption, lineHeight: 20, marginTop: gap.medium },
  error: { color: colors.danger, fontSize: font.caption, lineHeight: 20, marginTop: gap.medium },
});
