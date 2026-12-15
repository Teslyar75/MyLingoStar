import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as Speech from 'expo-speech';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Text } from '../i18n/T';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  contentLookup,
  contentMark,
  sendWordToReview,
  type WordDetail,
  type WordMark,
} from '../api/client';
import { PronunciationCheck } from '../components/PronunciationCheck';
import { useLanguage } from '../i18n/LanguageContext';
import type { RootStack } from '../navigation/types';
import { colors, shape, gap, type as font, useSkinStyles } from '../theme';

type Props = NativeStackScreenProps<RootStack, 'Scanner'>;

/**
 * Мобильный сканер: одно слово — одна карточка.
 * Десктоп показывает три колонки (слово / анализ произношения / данные объекта)
 * плюс канал связи с практикой предложений. Здесь всё то же, но по смыслу:
 * слово с транскрипцией, перевод, определение, примеры, озвучка, проверка речи
 * (слово или предложение с ним) и два действия — «знаю» и «в проверку».
 */
const SPEECH_LOCALE: Record<string, string> = {
  en: 'en-US', de: 'de-DE', es: 'es-ES', fr: 'fr-FR', it: 'it-IT',
};

export function ScannerScreen({ route }: Props) {
  const styles = useSkinStyles(makeStyles);
  const { learningLanguage, t } = useLanguage();
  const isPluginLanguage = !!learningLanguage && learningLanguage !== 'en';
  const initial = route.params?.word ?? '';
  const taskId = route.params?.taskId ?? null;
  const [query, setQuery] = useState(initial);
  const [word, setWord] = useState<WordDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState('');
  /** -1 — перевод слова, i — перевод i-го предложения; null — подсказка скрыта. */
  const [hintIndex, setHintIndex] = useState<number | null>(null);

  const search = useCallback(async (text: string) => {
    const needle = text.trim();
    if (!needle) {
      setError('Введите слово, которое хотите разобрать.');
      return;
    }
    setLoading(true);
    setError(null);
    setStatus('');
    setHintIndex(null);
    try {
      const found = await contentLookup(learningLanguage, needle);
      setWord(found);
      setQuery(found.word || needle);
    } catch {
      setWord(null);
      setError('Слово не найдено. Проверьте написание или попробуйте основную форму.');
    } finally {
      setLoading(false);
    }
  }, [learningLanguage]);

  useFocusEffect(
    useCallback(() => {
      if (initial) void search(initial);
    }, [initial, search]),
  );

  const say = (text: string, slow = false) => {
    if (!text) return;
    try {
      void Speech.speak(text, {
        language: SPEECH_LOCALE[learningLanguage ?? 'en'] ?? 'en-US',
        rate: slow ? 0.6 : 1,
      });
    } catch {
      setStatus('Озвучка недоступна на этом устройстве.');
    }
  };

  const toggleKnown = async () => {
    if (!word) return;
    const current: WordMark = word.mark === 'known' || (!word.mark && word.known) ? 'known' : word.mark === 'unknown' ? 'unknown' : '';
    // Снятая галочка «знаю» отправляет слово в «Не знаю», а не просто стирает отметку.
    const next: WordMark = current === 'known' ? 'unknown' : 'known';
    try {
      await contentMark(learningLanguage, word, next);
      setWord({ ...word, mark: next, known: next === 'known' });
      setStatus(
        next === 'known'
          ? 'Слово в списке «Знаю».'
          : 'Слово в списке «Не знаю».',
      );
    } catch {
      setStatus('Не удалось сохранить отметку. Попробуйте ещё раз.');
    }
  };

  const toReview = async () => {
    if (!word) return;
    if (learningLanguage && learningLanguage !== 'en') {
      setStatus(t('Склад пока доступен только для английского.'));
      return;
    }
    try {
      await sendWordToReview(word.id);
      setStatus('Слово отправлено в проверку.');
    } catch {
      setStatus('Не удалось отправить слово в проверку.');
    }
  };

  const pronunciation = word?.respelling || word?.ipa || '';
  const isKnown = word ? (word.mark ? word.mark === 'known' : !!word.known) : false;
  const notes = (word?.notes ?? []).filter(Boolean);
  const practiceSentences = useMemo(
    () => [
      ...(word?.sentences ?? []).filter((s) => s.en).map((s) => ({ en: s.en, ru: s.ru || '' })),
      ...(word?.example ? [{ en: word.example, ru: word.example_ru || '' }] : []),
    ],
    [word],
  );

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>Сканер слова</Text>
        <Text style={styles.lead}>
          Найдите слово — и сразу увидите произношение, перевод и живые примеры.
        </Text>
        {taskId ? (
          <Text style={styles.status}>
            Задание #{taskId} · повторения засчитываются при оценке ≥ 80%
          </Text>
        ) : null}

        <View style={styles.searchRow}>
          <TextInput
            style={styles.input}
            value={query}
            onChangeText={setQuery}
            onSubmitEditing={() => void search(query)}
            placeholder="Например, negotiate"
            placeholderTextColor={colors.muted}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
          />
          <Pressable style={styles.searchButton} onPress={() => void search(query)}>
            {loading ? (
              <ActivityIndicator color={colors.onAccent} />
            ) : (
              <Text style={styles.searchButtonText}>Найти</Text>
            )}
          </Pressable>
        </View>

        {error && <Text style={styles.error}>{error}</Text>}
        {status ? <Text style={styles.status}>{status}</Text> : null}

        {word && (
          <>
            <View style={styles.card}>
              <View style={styles.chips}>
                {word.rank ? <Text style={styles.chip}>#{word.rank} по частоте</Text> : null}
                {word.pos ? <Text style={styles.chip}>{word.pos}</Text> : null}
                {word.difficulty ? <Text style={styles.chip}>{word.difficulty}</Text> : null}
              </View>
              <Text style={styles.word}>{word.word}</Text>
              {pronunciation ? <Text style={styles.ipa}>[ {pronunciation} ]</Text> : null}

              <Text style={styles.label}>ПЕРЕВОД · ПОДСКАЗКА ПО УДЕРЖАНИЮ</Text>
              <View style={styles.revealRow}>
                <Pressable
                  style={[styles.revealButton, hintIndex === -1 && styles.revealButtonActive]}
                  onPressIn={() => setHintIndex(-1)}
                  onPressOut={() => setHintIndex(null)}
                  onTouchCancel={() => setHintIndex(null)}
                >
                  <Text style={[styles.revealButtonText, hintIndex === -1 && styles.revealButtonTextActive]}>
                    💡 ПЕРЕВОД
                  </Text>
                </Pressable>
                <Text style={styles.translation}>
                  {hintIndex === -1
                    ? (word.my_tr || word.translation || 'перевода нет')
                    : 'Удерживайте кнопку слева, чтобы увидеть перевод'}
                </Text>
              </View>

              {word.definition ? (
                <>
                  <Text style={styles.label}>ЗНАЧЕНИЕ</Text>
                  <Text style={styles.body}>{word.definition}</Text>
                </>
              ) : null}

              {word.example ? (
                <>
                  <Text style={styles.label}>ПРИМЕР</Text>
                  <Text style={styles.example}>“{word.example}”</Text>
                  {word.example_ru && hintIndex === -1 ? (
                    <Text style={styles.muted}>{word.example_ru}</Text>
                  ) : null}
                </>
              ) : null}

              <View style={styles.speakRow}>
                <Pressable style={styles.softButton} onPress={() => say(word.word)}>
                  <Text style={styles.softButtonText}>🔊 Прослушать</Text>
                </Pressable>
                <Pressable style={styles.softButton} onPress={() => say(word.word, true)}>
                  <Text style={styles.softButtonText}>🐢 Медленно</Text>
                </Pressable>
              </View>

              {word.guide || notes.length ? (
                <View style={styles.noteBox}>
                  <Text style={styles.label}>КАК ПРОИЗНОСИТЬ</Text>
                  {word.guide ? <Text style={styles.body}>{word.guide}</Text> : null}
                  {notes.map((note, i) => (
                    <Text key={i} style={styles.body}>• {note}</Text>
                  ))}
                </View>
              ) : null}

              <View style={styles.actionRow}>
                <Pressable
                  style={[styles.action, isKnown ? styles.actionKnown : styles.actionPlain]}
                  onPress={() => void toggleKnown()}
                >
                  <Text style={[styles.actionText, isKnown ? styles.actionTextOn : undefined]}>
                    {isKnown ? '✓ ЗНАЮ' : '○ НЕ ЗНАЮ'}
                  </Text>
                </Pressable>
                <Pressable style={styles.action} onPress={() => void toReview()}>
                  <Text style={styles.actionText}>
                    {isPluginLanguage ? t('СКЛАД ТОЛЬКО ДЛЯ EN') : 'В ПРОВЕРКУ'}
                  </Text>
                </Pressable>
              </View>
            </View>

            {isPluginLanguage ? (
              <Text style={styles.hint}>
                {t('Проверка произношения пока доступна только для английского.')}
              </Text>
            ) : (
              <PronunciationCheck
                word={word.word}
                wordId={word.id}
                translation={word.my_tr || word.translation || ''}
                sentences={practiceSentences}
                taskId={taskId}
                practiceWordId={route.params?.practiceWordId ?? (taskId ? word.id : null)}
                practiceItemKey={route.params?.itemKey}
                practiceSentenceKeys={route.params?.sentenceKeys}
              />
            )}

            {word.sentences.length ? (
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Предложения со словом</Text>
                <Text style={styles.hint}>Перевод появляется, только пока вы удерживаете кнопку.</Text>
                {word.sentences.slice(0, 5).map((sentence, i) => (
                  <View key={i} style={styles.sentence}>
                    <View style={styles.revealRow}>
                      <Pressable
                        style={[styles.revealButton, hintIndex === i && styles.revealButtonActive]}
                        onPressIn={() => setHintIndex(i)}
                        onPressOut={() => setHintIndex(null)}
                        onTouchCancel={() => setHintIndex(null)}
                      >
                        <Text style={[styles.revealButtonText, hintIndex === i && styles.revealButtonTextActive]}>
                          💡 ПЕРЕВОД
                        </Text>
                      </Pressable>
                      <View style={styles.sentenceText}>
                        <Text style={styles.sentenceEn}>{sentence.en}</Text>
                        {hintIndex === i && sentence.ru ? (
                          <Text style={styles.revealText}>{sentence.ru}</Text>
                        ) : null}
                      </View>
                    </View>
                    <Pressable onPress={() => say(sentence.en)}>
                      <Text style={styles.link}>🔊 Прослушать</Text>
                    </Pressable>
                  </View>
                ))}
              </View>
            ) : null}
          </>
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
  searchRow: { flexDirection: 'row', gap: gap.small, marginBottom: gap.medium },
  input: {
    flex: 1,
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderWidth: shape.border,
    borderRadius: shape.card,
    color: colors.text,
    fontSize: font.body,
    paddingHorizontal: gap.medium,
    paddingVertical: 12,
  },
  searchButton: {
    backgroundColor: colors.accent,
    borderRadius: shape.card,
    justifyContent: 'center',
    minWidth: 90,
    paddingHorizontal: gap.medium,
  },
  searchButtonText: { color: colors.onAccent, fontSize: font.body, fontWeight: '700' },
  error: { color: colors.danger, fontSize: font.body, marginBottom: gap.medium },
  status: { color: colors.accent, fontSize: font.caption, marginBottom: gap.medium },
  card: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderRadius: shape.card,
    marginBottom: gap.medium,
    padding: gap.medium,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: gap.small, marginBottom: 10 },
  chip: {
    backgroundColor: colors.cardAlt,
    borderRadius: shape.button,
    color: colors.muted,
    fontSize: font.caption,
    overflow: 'hidden',
    paddingHorizontal: 10,
    paddingVertical: 5,
    textTransform: 'uppercase',
  },
  word: { color: colors.text, fontSize: 34, fontWeight: '700' },
  ipa: { color: colors.accent, fontSize: font.heading, marginTop: 4 },
  label: {
    color: colors.muted,
    fontSize: font.caption,
    fontWeight: '700',
    letterSpacing: 1,
    marginTop: gap.medium,
  },
  translation: { color: colors.text, fontSize: font.heading, lineHeight: 28, flexShrink: 1 },
  revealRow: { flexDirection: 'row', alignItems: 'flex-start', gap: gap.small, marginTop: 6 },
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
  revealText: { color: colors.accent, fontSize: font.caption, lineHeight: 20, marginTop: 4 },
  hint: { color: colors.muted, fontSize: font.caption, lineHeight: 20, marginTop: 6 },
  body: { color: colors.text, fontSize: font.body, lineHeight: 24, marginTop: 6 },
  example: { color: colors.text, fontSize: font.body, fontStyle: 'italic', lineHeight: 24, marginTop: 6 },
  muted: { color: colors.muted, fontSize: font.body, lineHeight: 24, marginTop: 4 },
  speakRow: { flexDirection: 'row', flexWrap: 'wrap', gap: gap.small, marginTop: gap.medium },
  softButton: {
    backgroundColor: colors.cardAlt,
    borderRadius: shape.card,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  softButtonText: { color: colors.text, fontSize: font.caption, fontWeight: '600' },
  noteBox: { borderTopColor: colors.line, borderTopWidth: 1, marginTop: gap.medium, paddingTop: 4 },
  actionRow: { flexDirection: 'row', gap: gap.small, marginTop: gap.medium },
  action: {
    backgroundColor: colors.cardAlt,
    borderRadius: shape.card,
    flex: 1,
    paddingVertical: 13,
    alignItems: 'center',
  },
  actionKnown: { backgroundColor: colors.accentSoft },
  actionPlain: { backgroundColor: colors.cardAlt },
  actionText: { color: colors.text, fontSize: font.caption, fontWeight: '700' },
  actionTextOn: { color: colors.accent },
  sectionTitle: { color: colors.text, fontSize: font.heading, fontWeight: '600' },
  link: { color: colors.accent, fontSize: font.caption, marginTop: 8 },
  sentence: { borderTopColor: colors.line, borderTopWidth: 1, marginTop: gap.medium, paddingTop: gap.medium },
  sentenceText: { flexShrink: 1 },
  sentenceEn: { color: colors.text, fontSize: font.body, lineHeight: 24 },
});
