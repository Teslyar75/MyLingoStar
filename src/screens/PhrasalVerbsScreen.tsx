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
import { verbHubs, filterEntries, getVerbInfo } from '../phrasalVerbs';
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
    if (!isWide) setPanelOpen(false);
  };

  const renderEntry = (entry: PhrasalEntry) => {
    const particles = entry.particles.join(' ');
    const phraseParts = entry.phrase.split(' ');
    const baseVerb = phraseParts[0];
    const particlePart = phraseParts.slice(1).join(' ');

    return (
      <View key={entry.id} style={styles.card}>
        <View style={styles.cardHeader}>
          <View style={styles.phraseRow}>
            <Text style={styles.baseVerb}>{baseVerb}</Text>
            {particlePart && <Text style={styles.particles}>{` ${particlePart}`}</Text>}
          </View>
          <View style={styles.cardBadges}>
            <Text style={[styles.badge, styles.badgeLevel]}>{entry.level}</Text>
            <Pressable style={styles.speakBtn} onPress={() => speak(entry.phrase)}>
              <Text style={styles.speakBtnText}>🔊</Text>
            </Pressable>
          </View>
        </View>
        <Text style={styles.meaning}>{entry.meaning_ru}</Text>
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
                {ex.ru && <Text style={styles.exampleRu}>{ex.ru}</Text>}
              </View>
            ))}
          </View>
        )}
      </View>
    );
  };

  const { learningLanguage } = useLanguage();
  const speak = (text: string) => {
    const code = learningLanguage === 'de' ? 'de-DE' : learningLanguage === 'es' ? 'es-ES' : learningLanguage === 'fr' ? 'fr-FR' : learningLanguage === 'it' ? 'it-IT' : learningLanguage === 'ru' ? 'ru-RU' : 'en-US';
    void Speech.speak(text, { language: code, rate: 0.85 });
  };

  const renderPanel = () => (
    <View style={styles.panel}>
      <View style={styles.panelHeader}>
        <Text style={styles.panelTitle}>БАЗОВЫЕ ГЛАГОЛЫ ({hubs.length})</Text>
      </View>
      <ScrollView contentContainerStyle={styles.panelContent}>
        {hubs.map((hub) => (
          <Pressable
            key={hub.verb}
            style={[
              styles.panelItem,
              selectedVerb === hub.verb && styles.panelItemSelected,
            ]}
            onPress={() => handleVerbPress(hub.verb)}
          >
            <Text style={[styles.panelItemText, selectedVerb === hub.verb && styles.panelItemTextSelected]}>
              {selectedVerb === hub.verb ? '> ' : '  '}
              {hub.verb} · {hub.ru} {'  '}{hub.count}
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
            <TextInput
              style={styles.searchInput}
              value={query}
              onChangeText={setQuery}
              placeholder={t('Поиск по глаголам, частицам и значениям...')}
              placeholderTextColor={colors.muted}
              autoCapitalize="none"
            />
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
          <TextInput
            style={styles.searchInput}
            value={query}
            onChangeText={setQuery}
            placeholder={t('Поиск по глаголам, частицам и значениям...')}
            placeholderTextColor={colors.muted}
            autoCapitalize="none"
          />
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
  searchInput: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderRadius: shape.card,
    borderWidth: shape.border,
    color: colors.text,
    fontSize: font.body,
    marginHorizontal: gap.medium,
    marginBottom: gap.medium,
    paddingHorizontal: gap.medium,
    paddingVertical: 13,
  },
  listContent: { paddingHorizontal: gap.medium, paddingBottom: 40 },
  card: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderRadius: shape.card,
    borderWidth: shape.border,
    marginTop: gap.small,
    padding: gap.medium,
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: gap.small },
  phraseRow: { flexDirection: 'row', alignItems: 'baseline', flexShrink: 1 },
  baseVerb: { color: colors.text, fontSize: font.heading, fontWeight: '700' },
  particles: { color: colors.accent, fontSize: font.heading, fontWeight: '700' },
  cardBadges: { flexDirection: 'row', alignItems: 'center', gap: gap.small },
  badge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: shape.button },
  badgeLevel: { backgroundColor: colors.cardAlt, color: colors.muted, fontSize: font.caption, fontWeight: '700' },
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