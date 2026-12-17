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

import { getPhrasalVerbs, recordPhrasalRep, setPhrasalKnown, setPhrasalRepTarget, type PhrasalVerbsResponse, type PhrasalEntry } from '../api/client';
import { PronunciationCheck } from '../components/PronunciationCheck';
import {
  DEFAULT_HIDE_TRANSLATION,
  DEFAULT_REP_TARGET,
  REP_TARGETS,
  applyRepScore,
  isRepCompleted,
  isValidRepTarget,
  shouldCountRep,
  accordionGroups,
  autoExpandVerb,
  buildPracticeSentences,
  isHintRevealed,
  toggleKnownId,
  verbKnownCounts,
} from '../phrasalVerbs';
import { colors, shape, gap, type as font, useSkinStyles } from '../theme';
import { useLanguage } from '../i18n/LanguageContext';
import type { RootStack } from '../navigation/types';

type Props = NativeStackScreenProps<RootStack, 'PhrasalVerbs'>;

const KNOWN_GREEN = '#4ade80';

export function PhrasalVerbsScreen({ navigation }: Props) {
  const styles = useSkinStyles(makeStyles);
  const { t } = useLanguage();

  const [data, setData] = useState<PhrasalVerbsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  /* Аккордеон: null — виден только список базовых глаголов; иначе раскрыт один глагол в верхнем слоте. */
  const [expandedVerb, setExpandedVerb] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  /* Запрос, при котором пользователь сам нажал «Свернуть»: не раскрывать его снова автоматически. */
  const [userCollapsedQuery, setUserCollapsedQuery] = useState<string | null>(null);
  const [hideTranslation, setHideTranslation] = useState(DEFAULT_HIDE_TRANSLATION);
  const [holdingId, setHoldingId] = useState<string | null>(null);
  const [activeMicId, setActiveMicId] = useState<string | null>(null);
  const [knownIds, setKnownIds] = useState<Set<string>>(() => new Set());
  const [reps, setReps] = useState<Record<string, number>>({});
  const [repTarget, setRepTarget] = useState<number>(DEFAULT_REP_TARGET);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    void getPhrasalVerbs()
      .then((d: PhrasalVerbsResponse) => {
        if (alive) {
          setData(d);
          if (Array.isArray(d.known_ids)) {
            setKnownIds(new Set(d.known_ids));
          }
          if (d.reps && typeof d.reps === 'object') {
            setReps(d.reps);
          }
          if (typeof d.rep_target === 'number' && isValidRepTarget(d.rep_target)) {
            setRepTarget(d.rep_target);
          }
          setError(null);
        }
      })
      .catch(() => {
        if (alive) {
          setError(t('Не удалось загрузить фразовые глаголы.'));
        }
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  const groups = useMemo(() => (data ? accordionGroups(data, query) : []), [data, query]);

  /* Поиск: если совпал ровно один базовый глагол — раскрываем его, пока пользователь не свернул. */
  useEffect(() => {
    const q = query.trim();
    if (!q || userCollapsedQuery === q) return;
    const auto = autoExpandVerb(groups, q);
    if (auto) setExpandedVerb(auto);
  }, [query, groups, userCollapsedQuery]);

  const openGroup = expandedVerb ? groups.find((g) => g.verb === expandedVerb) ?? null : null;

  const expandVerb = (verb: string) => {
    setExpandedVerb(verb);
    setUserCollapsedQuery(null);
    setHoldingId(null);
    setActiveMicId(null);
  };

  const collapse = () => {
    setExpandedVerb(null);
    setUserCollapsedQuery(query.trim() || null);
    setHoldingId(null);
    setActiveMicId(null);
  };

  const handleToggleKnown = (entryId: string) => {
    const nextKnown = !knownIds.has(entryId);
    setKnownIds((prev) => toggleKnownId(prev, entryId));
    void setPhrasalKnown(entryId, nextKnown).catch(() => undefined);
  };

  const handleSelectRepTarget = (nextTarget: number) => {
    if (!isValidRepTarget(nextTarget)) return;
    setRepTarget(nextTarget);
    void setPhrasalRepTarget(nextTarget).catch(() => undefined);
  };

  const handleRepResult = (entryId: string, score: number) => {
    if (!shouldCountRep(score)) return;
    setReps((prev) => applyRepScore(prev, entryId, score));
    void recordPhrasalRep(entryId, score).catch(() => undefined);
  };

  const speak = (text: string) => {
    Speech.stop();
    Speech.speak(text, { language: 'en-US' });
  };

  const renderSearch = () => (
    <View style={styles.controlsBar}>
      <TextInput
        style={styles.searchInput}
        value={query}
        onChangeText={(text) => {
          setQuery(text);
          setUserCollapsedQuery(null);
        }}
        placeholder={t('Поиск по глаголам, частицам и значениям...')}
        placeholderTextColor={colors.muted}
        autoCapitalize="none"
      />
    </View>
  );

  const renderCardControls = () => (
    <View style={styles.controlsBar}>
      <View style={styles.controlsRow}>
        <Pressable
          style={[styles.checkboxRow, hideTranslation && styles.checkboxRowActive]}
          onPress={() => setHideTranslation((v) => !v)}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: hideTranslation }}
        >
          <Text style={styles.checkboxBox}>{hideTranslation ? '☑' : '☐'}</Text>
          <Text style={styles.checkboxLabel}>{t('Скрыть перевод')}</Text>
        </Pressable>
        <View style={styles.repTargetRow}>
          <Text style={styles.repTargetLabel}>{t('Повторы:')}</Text>
          {REP_TARGETS.map((n) => (
            <Pressable
              key={n}
              style={[styles.repTargetBtn, repTarget === n && styles.repTargetBtnActive]}
              onPress={() => handleSelectRepTarget(n)}
            >
              <Text style={[styles.repTargetBtnText, repTarget === n && styles.repTargetBtnTextActive]}>
                {String(n)}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>
    </View>
  );

  const renderCollapseBtn = (where: 'top' | 'bottom') => (
    <Pressable
      style={[styles.collapseBtn, where === 'bottom' && styles.collapseBtnBottom]}
      onPress={collapse}
      accessibilityRole="button"
      accessibilityLabel={t('Свернуть')}
      testID={where === 'top' ? 'phrasal-collapse-top' : 'phrasal-collapse-bottom'}
    >
      <Text style={styles.collapseBtnText}>{'▲ ' + t('Свернуть')}</Text>
    </Pressable>
  );

  const renderEntry = (entry: PhrasalEntry) => {
    const phraseParts = entry.phrase.split(' ');
    const baseVerb = phraseParts[0];
    const particlePart = phraseParts.slice(1).join(' ');
    const isHolding = holdingId === entry.id;
    const revealed = isHintRevealed(entry.id, hideTranslation, holdingId);
    const isMicOpen = activeMicId === entry.id;
    const isKnown = knownIds.has(entry.id);
    const repCount = reps[entry.id] ?? 0;
    const repDone = isRepCompleted(reps, entry.id, repTarget);
    const basePhrase = entry.phrase.split(' / ')[0];
    const practiceSentences = buildPracticeSentences(entry);

    return (
      <View
        key={entry.id}
        style={[
          styles.card,
          isMicOpen && styles.cardActive,
          isKnown && styles.cardKnown,
        ]}
      >
        <View style={styles.cardHeader}>
          <View style={styles.phraseRow}>
            <Text style={styles.baseVerb}>{baseVerb}</Text>
            {particlePart ? <Text style={styles.particles}>{' ' + particlePart}</Text> : null}
          </View>
          <View style={styles.cardBadges}>
            <Text style={[styles.badge, styles.badgeLevel]}>{entry.level}</Text>
            <Text style={[styles.repBadge, repDone && styles.repBadgeDone]}>
              {(repDone ? '✓ ' : '') + repCount + '/' + repTarget}
            </Text>
            <Pressable
              style={[styles.knownBtn, isKnown && styles.knownBtnChecked]}
              onPress={() => handleToggleKnown(entry.id)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: isKnown }}
            >
              <Text style={[styles.knownBtnText, isKnown && styles.knownBtnTextChecked]}>
                {(isKnown ? '☑ ' : '☐ ') + t('Знаю')}
              </Text>
            </Pressable>
            <Pressable
              style={[styles.actionBtn, isMicOpen && styles.actionBtnActive]}
              onPress={() => setActiveMicId((cur) => (cur === entry.id ? null : entry.id))}
              accessibilityLabel={t('Проверить произношение')}
            >
              <Text style={styles.actionBtnText}>🎤</Text>
            </Pressable>
            <Pressable
              style={[styles.actionBtn, isHolding && styles.actionBtnHint]}
              onPressIn={() => setHoldingId(entry.id)}
              onPressOut={() => setHoldingId((cur) => (cur === entry.id ? null : cur))}
              accessibilityLabel={t('Подсказка')}
            >
              <Text style={styles.actionBtnText}>💡</Text>
            </Pressable>
            <Pressable
              style={styles.actionBtn}
              onPress={() => speak(basePhrase)}
              accessibilityLabel={t('Озвучить')}
            >
              <Text style={styles.actionBtnText}>🔊</Text>
            </Pressable>
          </View>
        </View>

        {/* Зарезервированная строка перевода под фразовым глаголом (без скачка высоты) */}
        <View style={styles.meaningSlot}>
          <Text
            style={[
              styles.meaning,
              !revealed && styles.hiddenSlotText,
              isHolding && styles.hintSlotText,
            ]}
          >
            {entry.meaning_ru}
          </Text>
        </View>

        {/* Нижняя часть: пример на языке интерфейса + резервная строка EN оригинала */}
        {entry.examples.length > 0 && (
          <View style={styles.examples}>
            {entry.examples.map((ex, i) => (
              <View key={i} style={styles.exampleRow}>
                <View style={styles.exampleBody}>
                  <Text style={styles.exampleUiText}>{ex.ru}</Text>
                  <View style={styles.exampleEnSlot}>
                    <Text
                      style={[
                        styles.exampleEnText,
                        !revealed && styles.hiddenSlotText,
                        isHolding && styles.hintSlotText,
                      ]}
                    >
                      {ex.en}
                    </Text>
                  </View>
                </View>
                <Pressable style={styles.speakBtn} onPress={() => speak(ex.en)}>
                  <Text style={styles.speakBtnText}>🔊</Text>
                </Pressable>
              </View>
            ))}
          </View>
        )}

        {isMicOpen ? (
          <View style={styles.scannerBox}>
            <PronunciationCheck
              word={basePhrase}
              wordId={0}
              translation={entry.meaning_ru}
              sentences={practiceSentences}
              initialMode="translation"
              language="en-US"
              reportQuality={false}
              onResult={(score) => handleRepResult(entry.id, score)}
            />
          </View>
        ) : null}
      </View>
    );
  };

  const renderLemmaRow = (group: { verb: string; ru: string; entries: PhrasalEntry[] }) => {
    const verbObj = data?.verbs.find((v) => v.verb === group.verb);
    const counts = verbObj ? verbKnownCounts(verbObj, knownIds) : { known: 0, total: group.entries.length };
    const allDone = counts.total > 0 && counts.known >= counts.total;
    const prefix = allDone ? '✓ ' : counts.known > 0 ? '• ' : '';
    const suffix = counts.known > 0 ? counts.known + '/' + counts.total : String(counts.total);
    return (
      <Pressable
        key={group.verb}
        style={[styles.lemmaRow, allDone && styles.lemmaRowDone]}
        onPress={() => expandVerb(group.verb)}
        accessibilityRole="button"
        testID={'phrasal-lemma-' + group.verb}
      >
        <View style={styles.lemmaText}>
          <Text style={[styles.lemmaTitle, allDone && styles.lemmaTitleDone]}>
            {prefix + group.verb + ' · ' + group.ru}
          </Text>
          <Text style={styles.lemmaCount}>
            {counts.known + '/' + counts.total}
          </Text>
        </View>
        <Text style={styles.lemmaArrow}>▼</Text>
      </Pressable>
    );
  };

  const openVerbObj = openGroup ? data?.verbs.find((v) => v.verb === openGroup.verb) : undefined;
  const openCounts = openVerbObj ? verbKnownCounts(openVerbObj, knownIds) : { known: 0, total: 0 };

  return (
    <SafeAreaView style={styles.safe}>
      {openGroup ? (
        <>
          {/* Верхний слот: раскрытый базовый глагол + «Свернуть» */}
          <View style={styles.openHeader} testID="phrasal-open-header">
            <View style={styles.openHeaderText}>
              <Text style={styles.openTitle}>
                {openGroup.verb.toUpperCase() + ' — ' + openGroup.ru}
              </Text>
              <Text style={styles.openMeta}>
                {t('связок') + ': ' + String(openGroup.entries.length) + ' · ' + t('Знаю') + ': ' + openCounts.known + '/' + openCounts.total}
              </Text>
            </View>
            {renderCollapseBtn('top')}
          </View>
          {renderCardControls()}
          {renderSearch()}
          {loading ? (
            <ActivityIndicator color={colors.accent} style={styles.centered} />
          ) : openGroup.entries.length === 0 ? (
            <Text style={styles.hint}>{t('Ничего не найдено.')}</Text>
          ) : (
            <ScrollView contentContainerStyle={styles.listContent}>
              {openGroup.entries.map(renderEntry)}
              {renderCollapseBtn('bottom')}
            </ScrollView>
          )}
        </>
      ) : (
        <>
          <View style={styles.header}>
            <Text style={styles.mainTitle}>{t('Фразовые глаголы')}</Text>
            <Text style={styles.lemmaCount}>{t('БАЗОВЫЕ ГЛАГОЛЫ') + ' (' + String(data ? data.verbs.length : 0) + ')'}</Text>
          </View>
          {renderSearch()}
          {loading ? (
            <ActivityIndicator color={colors.accent} style={styles.centered} />
          ) : error ? (
            <Text style={styles.error}>{error}</Text>
          ) : groups.length === 0 ? (
            <Text style={styles.hint}>{t('Ничего не найдено.')}</Text>
          ) : (
            <ScrollView contentContainerStyle={styles.lemmaList} testID="phrasal-lemma-list">
              <Text style={styles.hint}>{t('Выберите базовый глагол — откроются его связки.')}</Text>
              {groups.map(renderLemmaRow)}
            </ScrollView>
          )}
        </>
      )}
    </SafeAreaView>
  );
}

const makeStyles = () => StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: gap.medium,
    paddingVertical: gap.medium,
    borderBottomColor: colors.line,
    borderBottomWidth: shape.border,
  },
  mainTitle: { color: colors.text, fontSize: font.heading, fontWeight: '700' },
  controlsBar: { paddingHorizontal: gap.medium, paddingTop: gap.small, gap: gap.small },
  searchInput: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderRadius: shape.card,
    borderWidth: shape.border,
    color: colors.text,
    fontSize: font.body,
    paddingHorizontal: gap.medium,
    paddingVertical: 12,
  },
  controlsRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: gap.small },
  repTargetRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  repTargetLabel: { color: colors.muted, fontSize: font.caption, marginRight: 2 },
  repTargetBtn: { minWidth: 34, minHeight: 34, alignItems: 'center', justifyContent: 'center', borderRadius: shape.button, borderWidth: shape.border, borderColor: colors.line, backgroundColor: colors.card },
  repTargetBtnActive: { borderColor: colors.accent, backgroundColor: colors.accentSoft },
  repTargetBtnText: { color: colors.text, fontSize: font.caption, fontWeight: '600' },
  repTargetBtnTextActive: { color: colors.accent, fontWeight: '700' },
  repBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: shape.button, borderWidth: shape.border, borderColor: colors.line, color: colors.muted, fontSize: font.caption, fontWeight: '700' },
  repBadgeDone: { borderColor: KNOWN_GREEN, color: KNOWN_GREEN },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: shape.button,
    borderColor: colors.line,
    borderWidth: shape.border,
    backgroundColor: colors.card,
    marginBottom: gap.small,
  },
  checkboxRowActive: { borderColor: colors.accent },
  checkboxBox: { color: colors.accent, fontSize: 16, fontWeight: '700' },
  checkboxLabel: { color: colors.text, fontSize: font.body },
  listContent: { paddingHorizontal: gap.medium, paddingBottom: 40 },
  card: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderRadius: shape.card,
    borderWidth: shape.border,
    marginTop: gap.small,
    padding: gap.medium,
    minHeight: 156,
  },
  cardActive: { borderColor: colors.accent },
  cardKnown: { borderColor: KNOWN_GREEN, borderWidth: 2 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginBottom: 4 },
  phraseRow: { flexDirection: 'row', alignItems: 'baseline', flexShrink: 1 },
  baseVerb: { color: colors.text, fontSize: font.heading, fontWeight: '700' },
  particles: { color: colors.accent, fontSize: font.heading, fontWeight: '700' },
  cardBadges: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  badge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: shape.button },
  badgeLevel: { backgroundColor: colors.cardAlt, color: colors.muted, fontSize: font.caption, fontWeight: '700' },
  knownBtn: {
    minHeight: 36,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: shape.button,
    borderWidth: shape.border,
    borderColor: colors.line,
    backgroundColor: colors.cardAlt,
  },
  knownBtnChecked: { borderColor: KNOWN_GREEN },
  knownBtnText: { color: colors.muted, fontSize: font.caption, fontWeight: '600' },
  knownBtnTextChecked: { color: KNOWN_GREEN, fontWeight: '700' },
  actionBtn: {
    minWidth: 36,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: shape.button,
    borderWidth: shape.border,
    borderColor: colors.line,
    backgroundColor: colors.cardAlt,
  },
  actionBtnActive: { borderColor: colors.accent, backgroundColor: colors.accentSoft },
  actionBtnHint: { borderColor: colors.accent },
  actionBtnText: { fontSize: 17 },
  meaningSlot: { minHeight: 24, justifyContent: 'center', marginBottom: 4 },
  meaning: { color: colors.text, fontSize: font.body, lineHeight: 22 },
  hiddenSlotText: { opacity: 0 },
  hintSlotText: { color: colors.accent },
  examples: { gap: gap.small },
  exampleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: gap.small },
  exampleBody: { flex: 1 },
  exampleUiText: { color: colors.text, fontSize: font.body, lineHeight: 22 },
  exampleEnSlot: { minHeight: 34, justifyContent: 'center', marginTop: 2 },
  exampleEnText: { color: colors.accent, fontSize: font.body, lineHeight: 22 },
  scannerBox: {
    marginTop: gap.small,
    paddingTop: gap.small,
    borderTopColor: colors.line,
    borderTopWidth: shape.border,
  },
  speakBtn: { padding: 4 },
  speakBtnText: { fontSize: 18 },
  centered: { marginTop: gap.large },
  error: { color: colors.danger, fontSize: font.caption, textAlign: 'center', marginTop: gap.medium },
  hint: { color: colors.muted, fontSize: font.caption, textAlign: 'center', marginTop: gap.medium },
  lemmaList: { paddingHorizontal: gap.medium, paddingBottom: 40 },
  lemmaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderRadius: shape.card,
    borderWidth: shape.border,
    marginTop: gap.small,
    paddingHorizontal: gap.medium,
    paddingVertical: 14,
  },
  lemmaRowDone: { borderColor: KNOWN_GREEN },
  lemmaText: { flex: 1 },
  lemmaTitle: { color: colors.text, fontSize: font.heading, fontWeight: '700' },
  lemmaTitleDone: { color: KNOWN_GREEN },
  lemmaCount: { color: colors.muted, fontSize: font.caption, marginTop: 2 },
  lemmaArrow: { color: colors.accent, fontSize: font.body, fontWeight: '700' },
  openHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: gap.small,
    paddingHorizontal: gap.medium,
    paddingVertical: gap.medium,
    borderBottomColor: colors.line,
    borderBottomWidth: shape.border,
    backgroundColor: colors.card,
  },
  openHeaderText: { flex: 1 },
  openTitle: { color: colors.accent, fontSize: font.heading, fontWeight: '700' },
  openMeta: { color: colors.muted, fontSize: font.caption, marginTop: 2 },
  collapseBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: shape.button,
    borderWidth: shape.border,
    borderColor: colors.accent,
    backgroundColor: colors.accentSoft,
  },
  collapseBtnBottom: { alignSelf: 'center', marginTop: gap.medium, paddingHorizontal: 24 },
  collapseBtnText: { color: colors.accent, fontSize: font.body, fontWeight: '700' },
});
