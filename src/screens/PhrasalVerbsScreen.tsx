import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  useWindowDimensions,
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
  buildPracticeSentences,
  filterEntries,
  getVerbInfo,
  isHintRevealed,
  toggleKnownId,
  verbHubs,
  verbKnownCounts,
} from '../phrasalVerbs';
import { colors, shape, gap, type as font, useSkinStyles } from '../theme';
import { useLanguage } from '../i18n/LanguageContext';
import type { RootStack } from '../navigation/types';

type Props = NativeStackScreenProps<RootStack, 'PhrasalVerbs'>;

const PANEL_WIDTH = 260;
const WIDE_THRESHOLD = 720;
const KNOWN_GREEN = '#4ade80';

export function PhrasalVerbsScreen({ navigation }: Props) {
  const styles = useSkinStyles(makeStyles);
  const { t } = useLanguage();
  const { width } = useWindowDimensions();

  const [data, setData] = useState<PhrasalVerbsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedVerb, setSelectedVerb] = useState('give');
  const [query, setQuery] = useState('');
  const [panelOpen, setPanelOpen] = useState(width < WIDE_THRESHOLD);
  const [entries, setEntries] = useState<PhrasalEntry[]>([]);
  const [hideTranslation, setHideTranslation] = useState(DEFAULT_HIDE_TRANSLATION);
  const [holdingId, setHoldingId] = useState<string | null>(null);
  const [activeMicId, setActiveMicId] = useState<string | null>(null);
  const [knownIds, setKnownIds] = useState<Set<string>>(() => new Set());
  const [reps, setReps] = useState<Record<string, number>>({});
  const [repTarget, setRepTarget] = useState<number>(DEFAULT_REP_TARGET);

  const isWide = width >= WIDE_THRESHOLD;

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
          updateEntries(d);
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

  useEffect(() => {
    if (data) updateEntries(data);
  }, [data, selectedVerb, query]);

  const updateEntries = (d: PhrasalVerbsResponse) => {
    if (query.trim()) {
      setEntries(filterEntries(d, selectedVerb, query));
    } else {
      const info = getVerbInfo(d, selectedVerb);
      setEntries(info ? d.verbs.find((v) => v.verb === selectedVerb)?.entries ?? [] : []);
    }
  };

  const hubs = data ? verbHubs(data) : [];
  const verbInfo = data ? getVerbInfo(data, selectedVerb) : null;

  const handleVerbPress = (verb: string) => {
    setSelectedVerb(verb);
    setQuery('');
    setHoldingId(null);
    setActiveMicId(null);
    if (!isWide) setPanelOpen(false);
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

  const renderControls = () => (
    <View style={styles.controlsBar}>
      <TextInput
        style={styles.searchInput}
        value={query}
        onChangeText={setQuery}
        placeholder={t('Поиск по глаголам, частицам и значениям...')}
        placeholderTextColor={colors.muted}
        autoCapitalize="none"
      />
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

  const renderPanel = () => (
    <View style={styles.panel}>
      <View style={styles.panelHeader}>
        <Text style={styles.panelTitle}>
          {t('БАЗОВЫЕ ГЛАГОЛЫ')} ({hubs.length})
        </Text>
      </View>
      <ScrollView contentContainerStyle={styles.panelContent}>
        {hubs.map((hub) => {
          const verbObj = data?.verbs.find((v) => v.verb === hub.verb);
          const counts = verbObj ? verbKnownCounts(verbObj, knownIds) : { known: 0, total: hub.count };
          const allDone = counts.total > 0 && counts.known >= counts.total;
          const prefix = allDone ? '✓ ' : counts.known > 0 ? '• ' : '';
          const suffix = counts.known > 0 ? counts.known + '/' + counts.total : String(hub.count);
          return (
            <Pressable
              key={hub.verb}
              style={[
                styles.panelItem,
                hub.verb === selectedVerb && styles.panelItemSelected,
                allDone && styles.panelItemDone,
              ]}
              onPress={() => handleVerbPress(hub.verb)}
            >
              <Text
                style={[
                  styles.panelItemText,
                  hub.verb === selectedVerb && styles.panelItemTextSelected,
                  allDone && styles.panelItemTextDone,
                ]}
              >
                {prefix + hub.verb + ' · ' + hub.ru + '  ' + suffix}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );

  return (
    <SafeAreaView style={styles.safe}>
      {isWide ? (
        <View style={styles.wideContainer}>
          <View style={[styles.panelWrapper, !panelOpen && styles.panelWrapperCollapsed]}>
            {renderPanel()}
          </View>
          <View style={styles.mainWrapper}>
            <View style={styles.header}>
              <Pressable style={styles.burgerBtn} onPress={() => setPanelOpen((v) => !v)}>
                <Text style={styles.burgerText}>☰ ГЛАГОЛЫ</Text>
              </Pressable>
              <View style={styles.headerRight}>
                {verbInfo && (
                  <Text style={styles.mainTitle}>
                    {verbInfo.verb.toUpperCase()} — {verbInfo.ru} · {verbInfo.count} связок
                  </Text>
                )}
              </View>
            </View>
            {renderControls()}
            {loading ? (
              <ActivityIndicator color={colors.accent} style={styles.centered} />
            ) : error ? (
              <Text style={styles.error}>{error}</Text>
            ) : entries.length === 0 ? (
              <Text style={styles.hint}>{t('Ничего не найдено.')}</Text>
            ) : (
              <ScrollView contentContainerStyle={styles.listContent}>
                {entries.map(renderEntry)}
              </ScrollView>
            )}
          </View>
        </View>
      ) : (
        <>
          <View style={styles.header}>
            <Pressable style={styles.burgerBtn} onPress={() => setPanelOpen((v) => !v)}>
              <Text style={styles.burgerText}>☰ ГЛАГОЛЫ</Text>
            </Pressable>
            <View style={styles.headerRight}>
              {verbInfo && (
                <Text style={styles.mainTitle}>
                  {verbInfo.verb.toUpperCase()} — {verbInfo.ru} · {verbInfo.count} связок
                </Text>
              )}
            </View>
          </View>
          {renderControls()}
          {loading ? (
            <ActivityIndicator color={colors.accent} style={styles.centered} />
          ) : error ? (
            <Text style={styles.error}>{error}</Text>
          ) : entries.length === 0 ? (
            <Text style={styles.hint}>{t('Ничего не найдено.')}</Text>
          ) : (
            <ScrollView contentContainerStyle={styles.listContent}>
              {entries.map(renderEntry)}
            </ScrollView>
          )}
          <Modal
            visible={panelOpen}
            animationType="slide"
            transparent={true}
            onRequestClose={() => setPanelOpen(false)}
          >
            <Pressable style={styles.modalOverlay} onPress={() => setPanelOpen(false)} />
            <View style={styles.modalPanel}>
              <Pressable style={styles.modalClose} onPress={() => setPanelOpen(false)}>
                <Text style={styles.modalCloseText}>✕</Text>
              </Pressable>
              {renderPanel()}
            </View>
          </Modal>
        </>
      )}
    </SafeAreaView>
  );
}

const makeStyles = () => StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  wideContainer: { flex: 1, flexDirection: 'row' },
  panelWrapper: { width: PANEL_WIDTH, borderRightColor: colors.line, borderRightWidth: shape.border },
  panelWrapperCollapsed: { width: 0, overflow: 'hidden' },
  mainWrapper: { flex: 1 },
  panel: { flex: 1, backgroundColor: colors.card },
  panelHeader: { padding: gap.medium, borderBottomColor: colors.line, borderBottomWidth: shape.border },
  panelTitle: { color: colors.accent, fontSize: font.caption, fontWeight: '700', letterSpacing: 1 },
  panelContent: { paddingVertical: gap.small },
  panelItem: { paddingHorizontal: gap.medium, paddingVertical: 12 },
  panelItemSelected: { backgroundColor: colors.accentSoft },
  panelItemDone: { borderLeftColor: KNOWN_GREEN, borderLeftWidth: 3 },
  panelItemText: { color: colors.text, fontSize: font.body },
  panelItemTextSelected: { color: colors.accent, fontWeight: '700' },
  panelItemTextDone: { color: KNOWN_GREEN, fontWeight: '700' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: gap.medium,
    paddingVertical: gap.medium,
    borderBottomColor: colors.line,
    borderBottomWidth: shape.border,
  },
  burgerBtn: { paddingVertical: 6 },
  burgerText: { color: colors.accent, fontSize: font.caption, fontWeight: '700' },
  headerRight: { flex: 1, alignItems: 'flex-end' },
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
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.3)' },
  modalPanel: { flex: 1, maxWidth: PANEL_WIDTH, backgroundColor: colors.card },
  modalClose: { position: 'absolute', top: 12, right: 12, zIndex: 10 },
  modalCloseText: { color: colors.text, fontSize: font.heading, fontWeight: '700' },
});
