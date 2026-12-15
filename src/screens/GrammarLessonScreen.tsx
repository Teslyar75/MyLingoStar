import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Text } from '../i18n/T';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  contentGrammarLesson,
  grammarCheck,
  type GrammarLesson,
} from '../api/client';
import { lessonNumber, type GrammarSource } from '../grammarCatalog';
import { useLanguage } from '../i18n/LanguageContext';
import type { RootStack } from '../navigation/types';
import { colors, shape, gap, type as font, useSkinStyles } from '../theme';

type Props = NativeStackScreenProps<RootStack, 'GrammarLesson'>;

/** Урок грамматики на телефоне: теория блоками, затем упражнения по одному. */
export function GrammarLessonScreen({ route }: Props) {
  const styles = useSkinStyles(makeStyles);
  const navigation = useNavigation<NativeStackNavigationProp<RootStack>>();
  const { learningLanguage, t } = useLanguage();
  const { id, title, source, moduleTitle } = route.params ?? {
    id: '', title: undefined, source: undefined, moduleTitle: undefined,
  };
  const [lesson, setLesson] = useState<GrammarLesson | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState(0);
  const [typed, setTyped] = useState('');
  const [checked, setChecked] = useState(false);
  const [correct, setCorrect] = useState(false);
  const [serverFeedback, setServerFeedback] = useState('');

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      setLesson(null);
      setError(null);
      setStep(0);
      setTyped('');
      setChecked(false);
      setServerFeedback('');
      void contentGrammarLesson(learningLanguage, id, source)
        .then((data) => { if (alive) setLesson(data); })
        .catch(() => { if (alive) setError(t('Урок не загрузился. Проверьте связь с сервером.')); });
      return () => { alive = false; };
    }, [id, source, learningLanguage, t]),
  );

  if (!lesson) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.loading}>
          {error ? <Text style={styles.error}>{error}</Text> : <ActivityIndicator color={colors.accent} />}
        </View>
      </SafeAreaView>
    );
  }

  const exercises = lesson.exercises ?? [];
  const current = exercises[step];
  const answers = current ? (Array.isArray(current.a) ? current.a : []) : [];
  const correctText = answers[0] ?? (typeof current?.a === 'number' ? current.options?.[current.a] ?? '' : '');
  const optionIsCorrect = (option: string, index: number) =>
    Array.isArray(current?.a) ? current.a.includes(option) : index === current?.a;

  /** Ответ сверяет сервер: он же ставит отметку «проработано» урока и упражнения. */
  const askServer = async (answer: string): Promise<void> => {
    if (!current?.id) return;
    const book: GrammarSource | undefined = lesson?.source ?? source;
    try {
      const verdict = await grammarCheck(learningLanguage ?? 'en', lesson?.id ?? id, current.id, answer, book);
      setCorrect(verdict.correct);
      setServerFeedback(
        verdict.feedback || (verdict.correct ? '' : `Правильно: ${verdict.correct_answer ?? verdict.answers[0] ?? ''}`),
      );
      setChecked(true);
      if (verdict.correct) {
        setLesson((prev) => {
          if (!prev) return prev;
          const exercises = (prev.exercises ?? []).map((ex, i) =>
            i === step ? { ...ex, worked: true } : ex,
          );
          return {
            ...prev,
            exercises,
            worked: prev.worked || exercises.every((ex) => ex.worked),
          };
        });
      }
    } catch {
      // Правила проверки не дублируем: если сервер недоступен, честно говорим об этом.
      setCorrect(false);
      setServerFeedback(t('Урок не загрузился. Проверьте связь с сервером.'));
      setChecked(true);
    }
  };

  const checkTyped = () => askServer(typed.trim());
  const choose = (index: number) => {
    const option = current?.options?.[index];
    if (option !== undefined) return askServer(option);
  };

  const next = () => {
    setStep((s) => Math.min(s + 1, exercises.length - 1));
    setTyped('');
    setChecked(false);
    setServerFeedback('');
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.eyebrow}>{lesson.level} · {moduleTitle || lesson.module}</Text>
        <Text style={styles.title}>
          {lesson.title || title || `Урок ${lessonNumber(lesson.n ?? lesson.id)}`}
        </Text>
        {lesson.worked ? <Text style={styles.worked}>✓ {t('Проработано')}</Text> : null}
        {lesson.summary ? <Text style={styles.lead}>{lesson.summary}</Text> : null}
        {lesson.attribution ? <Text style={styles.attribution}>{lesson.attribution}</Text> : null}

        {(lesson.can_do ?? []).length ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Что освоите</Text>
            {(lesson.can_do ?? []).map((item, i) => (
              <Text key={i} style={styles.body}>✓ {item}</Text>
            ))}
          </View>
        ) : null}

        {(lesson.theory ?? []).map((block, i) => (
          <View key={i} style={styles.card}>
            {block.h ? <Text style={styles.sectionTitle}>{block.h}</Text> : null}
            {block.p ? <Text style={styles.body}>{block.p}</Text> : null}
            {block.formula ? <Text style={styles.formula}>{block.formula}</Text> : null}
            {block.table?.head && block.table.rows ? (
              <View style={styles.table}>
                {block.table.head.map((cell, hi) => (
                  <Text key={`h${hi}`} style={styles.tableHead}>{cell}</Text>
                ))}
                {block.table.rows.map((row, ri) => row.map((cell, ci) => (
                  <Text key={`${ri}-${ci}`} style={styles.tableCell}>{cell}</Text>
                )))}
              </View>
            ) : null}
          </View>
        ))}

        {(lesson.examples ?? []).length ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Примеры</Text>
            {(lesson.examples ?? []).slice(0, 8).map((ex, i) => (
              <View key={i} style={styles.example}>
                <Text style={styles.body}>{ex.en}</Text>
                {ex.ru ? <Text style={styles.muted}>{ex.ru}</Text> : null}
              </View>
            ))}
          </View>
        ) : null}

        {(lesson.traps ?? []).length ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Ловушки</Text>
            {(lesson.traps ?? []).map((trap, i) => (
              <View key={i} style={styles.trap}>
                <Text style={styles.bad}>✕ {trap.bad}</Text>
                <Text style={styles.good}>✓ {trap.good}</Text>
                {trap.why ? <Text style={styles.muted}>{trap.why}</Text> : null}
              </View>
            ))}
          </View>
        ) : null}

        {(lesson.vocabulary ?? []).length ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Слова урока</Text>
            {(lesson.vocabulary ?? []).slice(0, 12).map((item, i) => (
              <Pressable
                key={`${item.word ?? i}`}
                style={styles.wordRow}
                onPress={() => navigation.navigate('Scanner', { word: item.word || '' })}
              >
                <Text style={styles.body}>{item.word}</Text>
                <Text style={styles.wordRu}>{item.ru || item.translation || '→'}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}

        {current ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>
              Упражнение {step + 1} / {exercises.length}
              {current.worked ? ` · ✓ ${t('Проработано')}` : ''}
            </Text>
            <Text style={styles.question}>{current.q}</Text>

            {current.type === 'choice' && current.options ? (
              <View style={styles.options}>
                {current.options.map((option, i) => (
                  <Pressable
                    key={i}
                    style={[styles.option, checked && optionIsCorrect(option, i) && styles.optionGood]}
                    onPress={() => choose(i)}
                  >
                    <Text style={styles.optionText}>{option}</Text>
                  </Pressable>
                ))}
              </View>
            ) : (
              <>
                <TextInput
                  style={styles.input}
                  value={typed}
                  onChangeText={setTyped}
                  placeholder="Ваш ответ"
                  placeholderTextColor={colors.muted}
                  autoCapitalize="none"
                />
                <Pressable style={styles.primaryButton} onPress={checkTyped}>
                  <Text style={styles.primaryButtonText}>Проверить</Text>
                </Pressable>
              </>
            )}

            {checked ? (
              <View style={styles.feedback}>
                <Text style={correct ? styles.good : styles.bad}>
                  {correct ? 'Верно' : serverFeedback || `Правильно: ${correctText}`}
                </Text>
                {current.why && current.why !== serverFeedback ? (
                  <Text style={styles.muted}>{current.why}</Text>
                ) : null}
              </View>
            ) : null}

            {step < exercises.length - 1 ? (
              <Pressable style={styles.nextButton} onPress={next}>
                <Text style={styles.primaryButtonText}>Дальше →</Text>
              </Pressable>
            ) : (
              <Text style={styles.finish}>Урок пройден до конца.</Text>
            )}
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = () => StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: gap.large, paddingBottom: 40 },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  error: { color: colors.danger, fontSize: font.body, textAlign: 'center' },
  eyebrow: { color: colors.accent, fontSize: font.caption, fontWeight: '700', letterSpacing: 1 },
  title: { color: colors.text, fontSize: font.title, fontWeight: '700', marginTop: 6 },
  worked: { color: colors.accent, fontSize: font.caption, lineHeight: 20, marginTop: 4 },
  lead: { color: colors.muted, fontSize: font.body, lineHeight: 24, marginTop: 10, marginBottom: gap.large },
  attribution: {
    color: colors.muted,
    fontSize: font.caption,
    fontStyle: 'italic',
    lineHeight: 20,
    marginBottom: gap.medium,
  },
  card: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderRadius: shape.card,
    marginBottom: gap.medium,
    padding: gap.medium,
  },
  sectionTitle: { color: colors.text, fontSize: font.heading, fontWeight: '600', marginBottom: 8 },
  body: { color: colors.text, fontSize: font.body, lineHeight: 24, marginTop: 6 },
  muted: { color: colors.muted, fontSize: font.body, lineHeight: 24, marginTop: 4 },
  formula: {
    backgroundColor: colors.bg,
    borderRadius: shape.card,
    color: colors.accent,
    fontSize: font.body,
    lineHeight: 24,
    marginTop: 10,
    padding: 12,
  },
  table: {
    borderColor: colors.line,
    borderRadius: shape.card,
    borderWidth: shape.border,
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 10,
    overflow: 'hidden',
  },
  tableHead: {
    color: colors.accent,
    flex: 1,
    fontSize: font.caption,
    fontWeight: '700',
    minWidth: 90,
    padding: 8,
  },
  tableCell: { color: colors.text, flex: 1, fontSize: font.caption, minWidth: 90, padding: 8 },
  example: { borderTopColor: colors.line, borderTopWidth: 1, marginTop: 10, paddingTop: 10 },
  trap: { borderTopColor: colors.line, borderTopWidth: 1, marginTop: 10, paddingTop: 10 },
  bad: { color: colors.danger, fontSize: font.body, marginTop: 4 },
  good: { color: colors.accent, fontSize: font.body, marginTop: 4 },
  wordRow: {
    borderTopColor: colors.line,
    borderTopWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: gap.small,
    paddingVertical: 10,
  },
  wordRu: { color: colors.accent, fontSize: font.caption, flexShrink: 1, textAlign: 'right' },
  question: { color: colors.text, fontSize: font.heading, lineHeight: 30, marginBottom: gap.medium },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: gap.small },
  option: {
    backgroundColor: colors.cardAlt,
    borderRadius: shape.card,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  optionGood: { backgroundColor: colors.accentSoft },
  optionText: { color: colors.text, fontSize: font.body, fontWeight: '600' },
  input: {
    backgroundColor: colors.bg,
    borderColor: colors.line,
    borderWidth: shape.border,
    borderRadius: shape.card,
    color: colors.text,
    fontSize: font.body,
    padding: 12,
  },
  primaryButton: {
    backgroundColor: colors.accent,
    borderRadius: shape.card,
    marginTop: gap.small,
    paddingVertical: 13,
    alignItems: 'center',
  },
  primaryButtonText: { color: colors.onAccent, fontSize: font.body, fontWeight: '700' },
  nextButton: {
    backgroundColor: colors.cardAlt,
    borderRadius: shape.card,
    marginTop: gap.medium,
    paddingVertical: 13,
    alignItems: 'center',
  },
  feedback: { borderTopColor: colors.line, borderTopWidth: 1, marginTop: gap.medium, paddingTop: gap.medium },
  finish: { color: colors.accent, fontSize: font.caption, marginTop: gap.medium },
});
