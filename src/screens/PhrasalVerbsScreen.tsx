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

import { getPhrasalVerbs, type PhrasalVerbsResponse, type PhrasalEntry } from '../api/client';
import { PronunciationCheck } from '../components/PronunciationCheck';
import {
  DEFAULT_HIDE_TRANSLATION,
  buildPracticeSentences,
  filterEntries,
  getVerbInfo,
  isTranslationVisible,
  togglePeekId,
  verbHubs,
} from '../phrasalVerbs';
import { colors, shape, gap, type as font, useSkinStyles } from '../theme';
import { useLanguage } from '../i18n/LanguageContext';
import type { RootStack } from '../navigation/types';

type Props = NativeStackScreenProps<RootStack, 'PhrasalVerbs'>;

const PANEL_WIDTH = 260;
const WIDE_THRESHOLD = 720;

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
  const [peekedIds, setPeekedIds] = useState<Set<string>>(() => new Set());
  const [activeMicId, setActiveMicId] = useState<string | null>(null);

  const isWide = width >= WIDE_THRESHOLD;

  useEffect(() => {
    let alive = true;
    setLoading(true);
    void getPhrasalVerbs()
      .then((d: PhrasalVerbsResponse) => {
        if (alive) {
          setData(d);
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
    setPeekedIds(new Set());
    setActiveMicId(null);
    if (!isWide) setPanelOpen(false);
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
      <Pressable
        style={[styles.checkboxRow, hideTranslation && styles.checkboxRowActive]}
        onPress={() => setHideTranslation((v) => !v)}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: hideTranslation }}
      >
        <Text style={styles.checkboxBox}>{hideTranslation ? '☑' : '☐'}</Text>
        <Text style={styles.checkboxLabel}>{t('Скрыть перевод')}</Text>
      </Pressable>
    </View>
  );

  const renderEntry = (entry: PhrasalEntry) => {
    const phraseParts = entry.phrase.split(' ');
    const baseVerb = phraseParts[0];
    const particlePart = phraseParts.slice(1).join(' ');
    const isPeeked = peekedIds.has(entry.id);
    const showRu = isTranslationVisible(entry.id, hideTranslation, peekedIds);
    const isMicOpen = activeMicId === entry.id;
    const basePhrase = entry.phrase.split(' / ')[0];
    const practiceSentences = buildPracticeSentences(entry);

    return (
      <View key={entry.id} style={[styles.card, isMicOpen && styles.cardActive]}>
        <View style={styles.cardHeader}>
          <View style={styles.phraseRow}>
            <Text style={styles.baseVerb}>{baseVerb}</Text>
            {particlePart ? <Text style={styles.particles}>{' ' + particlePart}</Text> : null}
          </View>
          <View style={styles.cardBadges}>
            <Text style={[styles.badge, styles.badgeLevel]}>{entry.level}</Text>
            <Pressable
              style={[styles.actionBtn, isMicOpen && styles.actionBtnActive]}
              onPress={() => setActiveMicId((cur) => (cur === entry.id ? null : entry.id))}
              accessibilityLabel={t('Проверить произношение')}
            >
              <Text style={styles.actionBtnText}>🎤</Text>
            </Pressable>
            <Pressable
              style={[styles.actionBtn, isPeeked && styles.actionBtnHint]}
              onPress={() => setPeekedIds((prev) => togglePeekId(prev, entry.id))}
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
        {isPeeked ? (
          <View style={styles.hintBox}>
            <Text style={styles.hintBoxText}>
              {'💡 ' + entry.phrase + (entry.examples[0]?.en ? ' · ' + entry.examples[0].en : '')}
            </Text>
          </View>
        ) : null}
        {showRu ? <Text style={styles.meaning}>{entry.meaning_ru}</Text> : null}
        {entry.examples.length > 0 && (
          <View style={styles.examples}>
            {entry.examples.map((ex, i) => (
              <View key={i} style={styles.exampleRow}>
                <View style={styles.exampleEn}>
                  <Text style={styles.exampleText}>{ex.en}</Text>
                  <Pressable style={styles.speakBtn} onPress={() => speak(ex.en)}>
                    <Text style={styles.speakBtnText}>🔊</Text>
                  </Pressable>
                </View>
                {showRu && ex.ru ? <Text style={styles.exampleRu}>{ex.ru}</Text> : null}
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
              initialMode="reading"
              language="en-US"
              reportQuality={false}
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
        {hubs.map((hub) => (
          <Pressable
            key={hub.verb}
            style={[
              styles.panelItem,
              hub.verb === selectedVerb && styles.panelItemSelected,
            ]}
            onPress={() => handleVerbPress(hub.verb)}
          >
            <Text
              style={[
                styles.panelItemText,
                hub.verb === selectedVerb && styles.panelItemTextSelected,
              ]}
            >
              {hub.verb} · {hub.ru}  {hub.count}
            </Text>
          </Pressable>
        ))}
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
  panelItemText: { color: colors.text, fontSize: font.body },
  panelItemTextSelected: { color: colors.accent, fontWeight: '700' },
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
  },
  cardActive: { borderColor: colors.accent },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: gap.small },
  phraseRow: { flexDirection: 'row', alignItems: 'baseline', flexShrink: 1 },
  baseVerb: { color: colors.text, fontSize: font.heading, fontWeight: '700' },
  particles: { color: colors.accent, fontSize: font.heading, fontWeight: '700' },
  cardBadges: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  badge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: shape.button },
  badgeLevel: { backgroundColor: colors.cardAlt, color: colors.muted, fontSize: font.caption, fontWeight: '700' },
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
  hintBox: {
    borderColor: colors.accent,
    borderWidth: shape.border,
    borderRadius: shape.button,
    backgroundColor: colors.accentSoft,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginBottom: gap.small,
  },
  hintBoxText: { color: colors.accent, fontSize: font.caption, fontWeight: '600' },
  scannerBox: {
    marginTop: gap.small,
    paddingTop: gap.small,
    borderTopColor: colors.line,
    borderTopWidth: shape.border,
  },
  speakBtn: { padding: 4 },
  speakBtnText: { fontSize: 18 },
  meaning: { color: colors.text, fontSize: font.body, lineHeight: 24, marginBottom: gap.small },
  examples: { gap: gap.small },
  exampleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: gap.medium },
  exampleEn: { flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: gap.small },
  exampleText: { color: colors.text, fontSize: font.body, lineHeight: 24 },
  exampleRu: { color: colors.muted, fontSize: font.body, lineHeight: 24, maxWidth: '40%' },
  centered: { marginTop: gap.large },
  error: { color: colors.danger, fontSize: font.caption, textAlign: 'center', marginTop: gap.medium },
  hint: { color: colors.muted, fontSize: font.caption, textAlign: 'center', marginTop: gap.medium },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.3)' },
  modalPanel: { flex: 1, maxWidth: PANEL_WIDTH, backgroundColor: colors.card },
  modalClose: { position: 'absolute', top: 12, right: 12, zIndex: 10 },
  modalCloseText: { color: colors.text, fontSize: font.heading, fontWeight: '700' },
});
