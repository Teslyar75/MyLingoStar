import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { Text } from '../i18n/T';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Speech from 'expo-speech';

import {
  getWordFormation,
  recordWordFormationRep,
  setWordFormationKnown,
  setWordFormationRepTarget,
  type WordFormationEntry,
  type WordFormationResponse,
} from '../api/client';
import { PronunciationCheck } from '../components/PronunciationCheck';
import { colors, gap, shape, type as font, useSkinStyles } from '../theme';
import { useLanguage } from '../i18n/LanguageContext';
import type { RootStack } from '../navigation/types';

type Props = NativeStackScreenProps<RootStack, 'WordFormation'>;

const KNOWN_GREEN = '#4ade80';
const REP_TARGETS = [5, 10, 15, 20] as const;
const PAGE_SIZE = 30;
const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const;

function isValidTarget(n: number): boolean {
  return (REP_TARGETS as readonly number[]).includes(n);
}

export function WordFormationScreen(_props: Props) {
  const styles = useSkinStyles(makeStyles);
  const { t } = useLanguage();
  const [data, setData] = useState<WordFormationResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('affix');
  const [subkind, setSubkind] = useState('');
  const [level, setLevel] = useState('');
  const [hideTranslation, setHideTranslation] = useState(true);
  const [holdingId, setHoldingId] = useState<string | null>(null);
  const [activeMicId, setActiveMicId] = useState<string | null>(null);
  const [knownIds, setKnownIds] = useState<Set<string>>(new Set());
  const [reps, setReps] = useState<Record<string, number>>({});
  const [repTarget, setRepTarget] = useState<number>(5);
  const [shown, setShown] = useState(PAGE_SIZE);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    void getWordFormation()
      .then((d) => {
        if (!alive) return;
        setData(d);
        setKnownIds(new Set((d.entries || []).filter((e) => e.known).map((e) => e.id)));
        const nextReps: Record<string, number> = {};
        for (const e of d.entries || []) nextReps[e.id] = Number(e.reps || 0);
        setReps(nextReps);
        if (typeof d.rep_target === 'number' && isValidTarget(d.rep_target)) setRepTarget(d.rep_target);
        if (d.categories?.[0]?.id) setCategory((prev) => (d.categories.some((c) => c.id === prev) ? prev : d.categories[0].id));
        setError(null);
      })
      .catch(() => {
        if (alive) setError(t('Не удалось загрузить словообразование.'));
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  const entries = data?.entries || [];
  const categories = data?.categories?.length ? data.categories : [
    { id: 'affix', title: 'Affixes' },
    { id: 'conversion', title: 'Conversion' },
    { id: 'compound', title: 'Compounds' },
    { id: 'family', title: 'Word families' },
  ];

  const subkinds = useMemo(() => {
    const m = new Map<string, number>();
    for (const e of entries) {
      if (e.category !== category) continue;
      const sk = e.subkind || 'other';
      m.set(sk, (m.get(sk) || 0) + 1);
    }
    return Array.from(m.entries());
  }, [entries, category]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return entries.filter((e) => {
      if (!needle && e.category !== category) return false;
      if (!needle && subkind && (e.subkind || '') !== subkind) return false;
      if (level && (e.level || '') !== level) return false;
      if (!needle) return true;
      const hay = [e.base, e.derived, e.meaning_ru, e.base_ru, e.rule, e.affix, e.example_en, e.example_ru, ...(e.family || [])]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(needle);
    });
  }, [entries, category, subkind, level, query]);

  useEffect(() => {
    setShown(PAGE_SIZE);
  }, [category, subkind, level, query]);

  const visible = filtered.slice(0, shown);

  const speak = (text: string) => {
    if (!text.trim()) return;
    Speech.stop();
    Speech.speak(text, { language: 'en-US' });
  };

  const toggleKnown = (entryId: string) => {
    const nextKnown = !knownIds.has(entryId);
    setKnownIds((prev) => {
      const n = new Set(prev);
      if (nextKnown) n.add(entryId); else n.delete(entryId);
      return n;
    });
    void setWordFormationKnown(entryId, nextKnown).catch(() => undefined);
  };

  const onRepResult = (entryId: string, score: number) => {
    if (score <= 80) return;
    setReps((prev) => ({ ...prev, [entryId]: (prev[entryId] || 0) + 1 }));
    void recordWordFormationRep(entryId, score)
      .then((res) => {
        if (res && typeof res.reps === 'number') {
          setReps((prev) => ({ ...prev, [entryId]: res.reps }));
        }
      })
      .catch(() => undefined);
  };

  const onTarget = (next: number) => {
    if (!isValidTarget(next)) return;
    setRepTarget(next);
    void setWordFormationRepTarget(next).catch(() => undefined);
  };

  const renderEntry = (e: WordFormationEntry) => {
    const isKnown = knownIds.has(e.id);
    const repCount = reps[e.id] || 0;
    const done = repCount >= repTarget;
    const isHolding = holdingId === e.id;
    const revealed = !hideTranslation || isHolding;
    const micOpen = activeMicId === e.id;
    const meaning = e.base_ru && e.meaning_ru && e.base_ru.toLowerCase() !== e.meaning_ru.toLowerCase()
      ? `${e.base_ru} → ${e.meaning_ru}`
      : (e.meaning_ru || e.base_ru || '');
    const targetWord = (e.derived || e.base || '').trim();
    const practiceSentences = e.example_en ? [{ en: e.example_en, ru: e.example_ru || '' }] : [{ en: targetWord, ru: meaning }];

    return (
      <View key={e.id} style={[styles.card, micOpen && styles.cardActive, isKnown && styles.cardKnown]}>
        <View style={styles.cardHeader}>
          <View style={{ flex: 1 }}>
            <View style={styles.phraseRow}>
              <Text style={styles.baseWord}>{targetWord || e.base || ''}</Text>
              {e.affix ? <Text style={styles.affix}> {e.affix}</Text> : null}
            </View>
            <Text style={styles.ruleText}>{[e.base && e.base !== targetWord ? e.base : '', e.pos_base || e.pos_derived ? `${e.pos_base || ''}${e.pos_base || e.pos_derived ? ' → ' : ''}${e.pos_derived || ''}` : ''].filter(Boolean).join(' · ')}</Text>
          </View>
          <View style={styles.cardBadges}>
            {e.level ? <Text style={[styles.badge, styles.badgeLevel]}>{e.level}</Text> : null}
            <Text style={[styles.repBadge, done && styles.repBadgeDone]}>{(done ? '✓ ' : '') + repCount + '/' + repTarget}</Text>
          </View>
        </View>

        <Text style={styles.ruleLine}>{e.rule || ''}</Text>

        <View style={styles.meaningSlot}>
          <Text style={[styles.meaning, !revealed && styles.hiddenSlotText, isHolding && styles.hintSlotText]}>
            {meaning || ' '}
          </Text>
        </View>

        {e.example_en ? (
          <View style={styles.exampleBlock}>
            <Text style={styles.exampleUiText}>{revealed ? (e.example_ru || '') : ' '}</Text>
            <Text style={[styles.exampleEnText, !revealed && styles.hiddenSlotText, isHolding && styles.hintSlotText]}>{e.example_en}</Text>
          </View>
        ) : null}

        <View style={styles.actions}>
          <Pressable style={[styles.knownBtn, isKnown && styles.knownBtnChecked]} onPress={() => toggleKnown(e.id)} accessibilityRole="checkbox" accessibilityState={{ checked: isKnown }}>
            <Text style={[styles.knownBtnText, isKnown && styles.knownBtnTextChecked]}>{(isKnown ? '✓ ' : '○ ') + t('Знаю')}</Text>
          </Pressable>
          <Pressable style={[styles.actionBtn, micOpen && styles.actionBtnActive]} onPress={() => setActiveMicId((cur) => (cur === e.id ? null : e.id))}>
            <Text style={styles.actionBtnText}>🎙</Text>
          </Pressable>
          <Pressable style={[styles.actionBtn, isHolding && styles.actionBtnHint]} onPressIn={() => setHoldingId(e.id)} onPressOut={() => setHoldingId((cur) => (cur === e.id ? null : cur))}>
            <Text style={styles.actionBtnText}>👁</Text>
          </Pressable>
          <Pressable style={styles.actionBtn} onPress={() => speak(targetWord)}>
            <Text style={styles.actionBtnText}>🔊</Text>
          </Pressable>
        </View>

        {micOpen ? (
          <View style={styles.scannerBox}>
            <PronunciationCheck
              word={targetWord}
              wordId={0}
              translation={meaning}
              sentences={practiceSentences}
              initialMode="word"
              language="en-US"
              reportQuality={false}
              onResult={(score) => onRepResult(e.id, score)}
            />
          </View>
        ) : null}
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Text style={styles.mainTitle}>{t('Словообразование')}</Text>
        <Text style={styles.countText}>{filtered.length}</Text>
      </View>

      <View style={styles.controlsBar}>
        <TextInput
          style={styles.searchInput}
          value={query}
          onChangeText={(v) => { setQuery(v); }}
          placeholder={t('Поиск слова, перевода, правила...')}
          placeholderTextColor={colors.muted}
          autoCapitalize="none"
        />
        <View style={styles.controlsRow}>
          <Pressable style={[styles.checkboxRow, hideTranslation && styles.checkboxRowActive]} onPress={() => setHideTranslation((v) => !v)}>
            <Text style={styles.checkboxBox}>{hideTranslation ? '☑' : '☐'}</Text>
            <Text style={styles.checkboxLabel}>{t('Скрыть перевод')}</Text>
          </Pressable>
          <View style={styles.repTargetRow}>
            <Text style={styles.repTargetLabel}>{t('Повторы:')}</Text>
            {REP_TARGETS.map((n) => (
              <Pressable key={n} style={[styles.repTargetBtn, repTarget === n && styles.repTargetBtnActive]} onPress={() => onTarget(n)}>
                <Text style={[styles.repTargetBtnText, repTarget === n && styles.repTargetBtnTextActive]}>{String(n)}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
          {categories.map((c) => (
            <Pressable key={c.id} style={[styles.chip, category === c.id && styles.chipActive]} onPress={() => { setCategory(c.id); setSubkind(''); setActiveMicId(null); }}>
              <Text style={[styles.chipText, category === c.id && styles.chipTextActive]}>{c.title}</Text>
            </Pressable>
          ))}
        </ScrollView>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
          <Pressable style={[styles.chipSmall, level === '' && styles.chipActive]} onPress={() => setLevel('')}>
            <Text style={[styles.chipText, level === '' && styles.chipTextActive]}>{t('Все')}</Text>
          </Pressable>
          {LEVELS.map((lv) => (
            <Pressable key={lv} style={[styles.chipSmall, level === lv && styles.chipActive]} onPress={() => setLevel(lv)}>
              <Text style={[styles.chipText, level === lv && styles.chipTextActive]}>{lv}</Text>
            </Pressable>
          ))}
        </ScrollView>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
          <Pressable style={[styles.chipSmall, subkind === '' && styles.chipActive]} onPress={() => setSubkind('')}>
            <Text style={[styles.chipText, subkind === '' && styles.chipTextActive]}>{t('Все')}</Text>
          </Pressable>
          {subkinds.map(([sk, n]) => (
            <Pressable key={sk} style={[styles.chipSmall, subkind === sk && styles.chipActive]} onPress={() => setSubkind(sk)}>
              <Text style={[styles.chipText, subkind === sk && styles.chipTextActive]}>{sk} ({n})</Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>

      {loading ? (
        <ActivityIndicator color={colors.accent} style={styles.centered} />
      ) : error ? (
        <Text style={styles.error}>{error}</Text>
      ) : filtered.length === 0 ? (
        <Text style={styles.hint}>{t('Ничего не найдено.')}</Text>
      ) : (
        <ScrollView contentContainerStyle={styles.listContent}>
          {visible.map(renderEntry)}
          {shown < filtered.length ? (
            <Pressable style={styles.moreBtn} onPress={() => setShown((n) => n + PAGE_SIZE)}>
              <Text style={styles.moreBtnText}>{t('Показать ещё')} ({Math.min(PAGE_SIZE, filtered.length - shown)})</Text>
            </Pressable>
          ) : null}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const makeStyles = () => StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: gap.medium, paddingVertical: gap.medium, borderBottomColor: colors.line, borderBottomWidth: shape.border },
  mainTitle: { color: colors.text, fontSize: font.heading, fontWeight: '700' },
  countText: { color: colors.muted, fontSize: font.caption },
  controlsBar: { paddingHorizontal: gap.medium, paddingTop: gap.small, gap: gap.small },
  searchInput: { backgroundColor: colors.card, borderColor: colors.line, borderRadius: shape.card, borderWidth: shape.border, color: colors.text, fontSize: font.body, paddingHorizontal: gap.medium, paddingVertical: 12 },
  controlsRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  repTargetRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  repTargetLabel: { color: colors.muted, fontSize: font.caption, marginRight: 2 },
  repTargetBtn: { minWidth: 34, minHeight: 34, alignItems: 'center', justifyContent: 'center', borderRadius: shape.button, borderWidth: shape.border, borderColor: colors.line, backgroundColor: colors.card },
  repTargetBtnActive: { borderColor: colors.accent, backgroundColor: colors.accentSoft },
  repTargetBtnText: { color: colors.text, fontSize: font.caption, fontWeight: '600' },
  repTargetBtnTextActive: { color: colors.accent, fontWeight: '700' },
  checkboxRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 8, borderRadius: shape.button, borderColor: colors.line, borderWidth: shape.border, backgroundColor: colors.card },
  checkboxRowActive: { borderColor: colors.accent },
  checkboxBox: { color: colors.accent, fontSize: 16, fontWeight: '700' },
  checkboxLabel: { color: colors.text, fontSize: font.body },
  chipsRow: { gap: 6, paddingVertical: 2 },
  chip: { paddingHorizontal: 10, paddingVertical: 8, borderRadius: shape.button, borderWidth: shape.border, borderColor: colors.line, backgroundColor: colors.card },
  chipSmall: { paddingHorizontal: 8, paddingVertical: 6, borderRadius: shape.button, borderWidth: shape.border, borderColor: colors.line, backgroundColor: colors.card },
  chipActive: { borderColor: colors.accent, backgroundColor: colors.accentSoft },
  chipText: { color: colors.text, fontSize: font.caption },
  chipTextActive: { color: colors.accent, fontWeight: '700' },
  listContent: { paddingHorizontal: gap.medium, paddingBottom: 40 },
  card: { backgroundColor: colors.card, borderColor: colors.line, borderRadius: shape.card, borderWidth: shape.border, marginTop: gap.small, padding: gap.medium },
  cardActive: { borderColor: colors.accent },
  cardKnown: { borderColor: KNOWN_GREEN, borderWidth: 2 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  phraseRow: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap' },
  baseWord: { color: colors.accent, fontSize: font.heading, fontWeight: '700' },
  affix: { color: colors.text, fontSize: font.body, fontWeight: '600' },
  ruleText: { color: colors.muted, fontSize: font.caption, marginTop: 2 },
  cardBadges: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  badge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: shape.button },
  badgeLevel: { backgroundColor: colors.cardAlt, color: colors.muted, fontSize: font.caption, fontWeight: '700' },
  repBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: shape.button, borderWidth: shape.border, borderColor: colors.line, color: colors.muted, fontSize: font.caption, fontWeight: '700' },
  repBadgeDone: { borderColor: KNOWN_GREEN, color: KNOWN_GREEN },
  ruleLine: { color: colors.muted, fontSize: font.caption, marginTop: 8 },
  meaningSlot: { minHeight: 22, justifyContent: 'center', marginTop: 6 },
  meaning: { color: colors.text, fontSize: font.body, lineHeight: 22 },
  hiddenSlotText: { opacity: 0 },
  hintSlotText: { color: colors.accent },
  exampleBlock: { marginTop: 6, gap: 2 },
  exampleUiText: { color: colors.text, fontSize: font.body, lineHeight: 22 },
  exampleEnText: { color: colors.accent, fontSize: font.body, lineHeight: 22 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10, flexWrap: 'wrap' },
  knownBtn: { minHeight: 36, paddingHorizontal: 10, alignItems: 'center', justifyContent: 'center', borderRadius: shape.button, borderWidth: shape.border, borderColor: colors.line, backgroundColor: colors.cardAlt },
  knownBtnChecked: { borderColor: KNOWN_GREEN },
  knownBtnText: { color: colors.muted, fontSize: font.caption, fontWeight: '600' },
  knownBtnTextChecked: { color: KNOWN_GREEN, fontWeight: '700' },
  actionBtn: { minWidth: 36, minHeight: 36, alignItems: 'center', justifyContent: 'center', borderRadius: shape.button, borderWidth: shape.border, borderColor: colors.line, backgroundColor: colors.cardAlt },
  actionBtnActive: { borderColor: colors.accent, backgroundColor: colors.accentSoft },
  actionBtnHint: { borderColor: colors.accent },
  actionBtnText: { fontSize: 17 },
  scannerBox: { marginTop: gap.small, paddingTop: gap.small, borderTopColor: colors.line, borderTopWidth: shape.border },
  centered: { marginTop: gap.large },
  error: { color: colors.danger, fontSize: font.caption, textAlign: 'center', marginTop: gap.medium },
  hint: { color: colors.muted, fontSize: font.caption, textAlign: 'center', marginTop: gap.medium },
  moreBtn: { alignSelf: 'center', marginTop: gap.medium, paddingHorizontal: 16, paddingVertical: 10, borderRadius: shape.button, borderWidth: shape.border, borderColor: colors.accent, backgroundColor: colors.accentSoft },
  moreBtnText: { color: colors.accent, fontSize: font.body, fontWeight: '700' },
});
