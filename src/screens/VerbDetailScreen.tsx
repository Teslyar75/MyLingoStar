import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../i18n/T';
import { SafeAreaView } from 'react-native-safe-area-context';

import { englishVerb, type VerbTense } from '../api/client';
import { PronunciationCheck } from '../components/PronunciationCheck';
import type { RootStack } from '../navigation/types';
import { colors, shape, gap, type as font, useSkinStyles } from '../theme';

type Props = NativeStackScreenProps<RootStack, 'VerbDetail'>;

/** Отдельное окно выбранного глагола: примеры и работа с ними сразу на экране. */
export function VerbDetailScreen({ route }: Props) {
  const styles = useSkinStyles(makeStyles);
  const lemma = route.params.lemma;
  const [detail, setDetail] = useState<{ tenses: VerbTense[]; verb: { ru?: string; s?: string; ing?: string; v2?: string; v3?: string; ipa?: string } } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showTenses, setShowTenses] = useState(false);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    void englishVerb(lemma)
      .then((data) => { if (alive) { setDetail(data); setError(null); } })
      .catch(() => { if (alive) setError('Не удалось открыть спряжение глагола.'); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [lemma]);

  /** Для проверки берём живые примеры с глаголом; если их нет — форму времени. */
  const practiceSentences = [...new Map((detail?.tenses ?? [])
    .map((tense) => tense.example?.en
      ? { en: tense.example.en, ru: tense.example.ru || tense.ru }
      : { en: tense.en, ru: tense.ru })
    .filter((row) => !!row.en)
    .map((row) => [row.en, row])).values()];

  const forms = detail?.verb
    ? [
        detail.verb.s && `S ${detail.verb.s}`,
        detail.verb.ing && `ING ${detail.verb.ing}`,
        detail.verb.v2 && `V2 ${detail.verb.v2}`,
        detail.verb.v3 && `V3 ${detail.verb.v3}`,
        detail.verb.ipa,
      ].filter(Boolean).join(' · ')
    : '';

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>{lemma}</Text>
        {detail?.verb?.ru ? <Text style={styles.translation}>{detail.verb.ru}</Text> : null}
        {forms ? <Text style={styles.forms}>{forms}</Text> : null}
        {loading ? <ActivityIndicator color={colors.accent} /> : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}

        {practiceSentences.length ? (
          <>
            <Text style={styles.section}>ПРЕДЛОЖЕНИЯ С ГЛАГОЛОМ · {practiceSentences.length}</Text>
            {practiceSentences.map((sentence, index) => (
              <Text key={`${sentence.en}-${index}`} style={styles.sentence}>
                {sentence.en}
                {sentence.ru ? `\n${sentence.ru}` : ''}
              </Text>
            ))}
            <View style={styles.checkBox}>
              <Text style={styles.section}>ПОРАБОТАТЬ С ПРЕДЛОЖЕНИЯМИ</Text>
              <Text style={styles.hint}>
                Произносите предложения по очереди: при оценке ≥ 85% следующее появится само.
              </Text>
              <PronunciationCheck
                word={lemma}
                wordId={0}
                translation={detail?.verb?.ru || ''}
                sentences={practiceSentences}
                initialMode="reading"
                language="en-US"
                reportQuality={false}
              />
            </View>
          </>
        ) : null}

        <Pressable style={styles.toggle} onPress={() => setShowTenses((value) => !value)}>
          <Text style={styles.toggleText}>
            {showTenses ? 'СКРЫТЬ 12 ВРЕМЁН' : 'ПОКАЗАТЬ 12 ВРЕМЁН'}
          </Text>
        </Pressable>
        {showTenses ? (detail?.tenses ?? []).map((tense) => (
          <View key={tense.key} style={styles.tense}>
            <Text style={styles.tenseName}>{tense.tense_ru || tense.tense}</Text>
            <Text style={styles.tenseEn}>{tense.en}</Text>
            {tense.ru ? <Text style={styles.muted}>{tense.ru}</Text> : null}
            {tense.hint ? <Text style={styles.hint}>{tense.hint}</Text> : null}
            {tense.example ? (
              <Text style={styles.example}>
                {tense.example.en}
                {tense.example.ru ? `\n${tense.example.ru}` : ''}
              </Text>
            ) : null}
          </View>
        )) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = () => StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: gap.large, paddingBottom: 40 },
  title: { color: colors.text, fontSize: font.title, fontWeight: '700' },
  translation: { color: colors.accent, fontSize: font.body, marginTop: 4 },
  forms: { color: colors.text, fontSize: font.body, lineHeight: 24, marginTop: 8 },
  section: { color: colors.accent, fontSize: font.caption, fontWeight: '700', letterSpacing: 1, marginTop: gap.large },
  sentence: { color: colors.text, fontSize: font.caption, lineHeight: 20, marginTop: 8 },
  muted: { color: colors.muted, fontSize: font.caption, lineHeight: 20, marginTop: 2 },
  hint: { color: colors.muted, fontSize: font.caption, lineHeight: 20, marginTop: 6 },
  error: { color: colors.danger, fontSize: font.caption, lineHeight: 20, marginTop: gap.medium },
  checkBox: { marginTop: gap.large },
  toggle: { alignItems: 'center', marginTop: gap.large, paddingVertical: 14 },
  toggleText: { color: colors.accent, fontSize: font.caption, fontWeight: '700' },
  tense: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderRadius: shape.card,
    borderWidth: shape.border,
    marginTop: gap.small,
    padding: gap.medium,
  },
  tenseName: { color: colors.accent, fontSize: font.caption, fontWeight: '700' },
  tenseEn: { color: colors.text, fontSize: font.body, fontWeight: '600', marginTop: 4 },
  example: { color: colors.text, fontSize: font.caption, lineHeight: 20, marginTop: 8 },
});
