import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as Speech from 'expo-speech';
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../i18n/T';
import { SafeAreaView } from 'react-native-safe-area-context';

import { API_URL, bookContent, saveBookPosition } from '../api/client';
import { PronunciationCheck } from '../components/PronunciationCheck';
import type { RootStack } from '../navigation/types';
import { colors, shape, gap, type as font, useSkinStyles } from '../theme';

type Props = NativeStackScreenProps<RootStack, 'BookReader'>;

/** Приём readable-size: длинная книга режется на страницы по ~1200 символов. */
const PAGE_CHARS = 1200;

const locale = (lang: string) => ({
  en: 'en-US', de: 'de-DE', fr: 'fr-FR', es: 'es-ES', it: 'it-IT', ru: 'ru-RU',
}[lang.toLowerCase()] ?? lang);

const NATURAL_VOICE: Record<string, string> = {
  en: 'en-US-AriaNeural',
  de: 'de-DE-KatjaNeural',
  es: 'es-ES-ElviraNeural',
  fr: 'fr-FR-DeniseNeural',
  it: 'it-IT-ElsaNeural',
  ru: 'ru-RU-SvetlanaNeural',
};

const splitSentences = (paragraph: string) =>
  (paragraph.match(/[^.!?]+[.!?]+["'»)]*|[^.!?]+$/g) ?? [])
    .map((s) => s.trim())
    .filter((s) => s.length > 3);

const splitForSpeech = (text: string, maxChars = 850) => {
  const sentences = (text.match(/[^.!?]+[.!?]+["'»)]*\s*|[^.!?]+$/g) ?? [text])
    .map((s) => s.trim())
    .filter(Boolean);
  const chunks: string[] = [];
  let chunk = '';
  for (const sentence of sentences) {
    if (chunk && `${chunk} ${sentence}`.length > maxChars) {
      chunks.push(chunk);
      chunk = sentence;
    } else {
      chunk = chunk ? `${chunk} ${sentence}` : sentence;
    }
  }
  if (chunk) chunks.push(chunk);
  return chunks;
};

/** Читалка с инструментами обучения: послушать, остановить, прочитать самому с оценкой. */
export function BookReaderScreen({ route }: Props) {
  const styles = useSkinStyles(makeStyles);
  const { id, title, position = 0 } = route.params;
  const [body, setBody] = useState('');
  const [lang, setLang] = useState('en');
  const [index, setIndex] = useState(Math.max(0, position));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const [rate, setRate] = useState(0.9);
  const [selfCheck, setSelfCheck] = useState(false);
  const [paragraph, setParagraph] = useState(0);
  const naturalPlayer = useRef<AudioPlayer | null>(null);
  const readerRun = useRef(0);

  const stopNatural = useCallback(() => {
    if (naturalPlayer.current) {
      naturalPlayer.current.pause();
      naturalPlayer.current.remove();
      naturalPlayer.current = null;
    }
  }, []);

  useEffect(() => {
    let alive = true;
    void bookContent(id)
      .then((doc) => {
        if (!alive) return;
        setBody(doc.body || '');
        setLang(doc.lang || 'en');
      })
      .catch((e: unknown) => {
        if (alive) setError(e instanceof Error ? e.message : 'Книга не загрузилась');
      })
      .finally(() => { if (alive) setLoading(false); });
    return () => {
      alive = false;
      readerRun.current += 1;
      void Speech.stop();
      stopNatural();
    };
  }, [id, stopNatural]);

  const pages = useMemo(() => {
    const paras = body.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
    const out: string[] = [];
    let buf = '';
    for (const para of paras) {
      const next = buf ? `${buf}\n\n${para}` : para;
      if (buf && next.length > PAGE_CHARS) {
        out.push(buf);
        buf = para;
      } else {
        buf = next;
      }
    }
    if (buf) out.push(buf);
    return out;
  }, [body]);

  const total = pages.length;
  const safeIndex = total ? Math.min(index, total - 1) : 0;
  const current = pages[safeIndex] ?? '';
  const percent = total ? Math.round(((safeIndex + 1) / total) * 100) : 0;
  const paragraphs = useMemo(
    () => current.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean),
    [current],
  );
  const activeParagraph = paragraphs[Math.min(paragraph, paragraphs.length - 1)] ?? '';
  const sentences = useMemo(
    () => splitSentences(activeParagraph).map((en) => ({ en })),
    [activeParagraph],
  );

  const go = (delta: number) => {
    if (!total) return;
    const next = Math.max(0, Math.min(total - 1, index + delta));
    readerRun.current += 1;
    void Speech.stop();
    stopNatural();
    setSpeaking(false);
    setSelfCheck(false);
    setParagraph(0);
    setIndex(next);
    void saveBookPosition(id, next, 'reader').catch(() => undefined);
  };

  const listenFallback = useCallback((text: string, run: number) => {
    void Speech.speak(text, {
      language: locale(lang),
      rate,
      onDone: () => {
        if (readerRun.current === run) setSpeaking(false);
      },
      onStopped: () => {
        if (readerRun.current === run) setSpeaking(false);
      },
      onError: () => {
        if (readerRun.current === run) setSpeaking(false);
      },
    });
  }, [lang, rate]);

  const listen = async () => {
    if (!current) return;
    setSelfCheck(false);
    readerRun.current += 1;
    const run = readerRun.current;
    void Speech.stop();
    setSpeaking(true);
    stopNatural();

    const chunks = splitForSpeech(current);
    const code = lang.toLowerCase();
    const voice = NATURAL_VOICE[code] ?? NATURAL_VOICE.en;

    try {
      await setAudioModeAsync({
        allowsRecording: false,
        playsInSilentMode: true,
        shouldPlayInBackground: false,
      });

      for (const chunk of chunks) {
        if (readerRun.current !== run) return;
        const url =
          `${API_URL}/api/tts?text=${encodeURIComponent(chunk.slice(0, 1000))}` +
          `&voice=${encodeURIComponent(voice)}&rate=${encodeURIComponent(rate.toFixed(2))}`;
        const response = await fetch(url);
        if (!response.ok) throw new Error(`TTS ${response.status}`);
        if (readerRun.current !== run) return;

        await new Promise<void>((resolve, reject) => {
          const player = createAudioPlayer({ uri: url });
          naturalPlayer.current = player;
          const finish = (cancelled = false) => {
            if (naturalPlayer.current === player) naturalPlayer.current = null;
            player.remove();
            if (cancelled) reject(new Error('cancelled'));
            else resolve();
          };
          player.addListener('playbackStatusUpdate', (status) => {
            if (readerRun.current !== run) {
              finish(true);
            } else if (status.didJustFinish) {
              finish();
            }
          });
          player.play();
        });
      }
      if (readerRun.current === run) setSpeaking(false);
    } catch {
      stopNatural();
      if (readerRun.current === run) {
        listenFallback(current, run);
      }
    }
  };

  const stop = () => {
    readerRun.current += 1;
    void Speech.stop();
    stopNatural();
    setSpeaking(false);
    // Остановить чтеца и сразу перейти к самостоятельному чтению абзаца.
    setSelfCheck(true);
  };

  const readMyself = useCallback(() => {
    readerRun.current += 1;
    void Speech.stop();
    stopNatural();
    setSpeaking(false);
    setSelfCheck(true);
  }, [stopNatural]);

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>{title || 'Книга'}</Text>
        <Text style={styles.meta}>
          {lang.toUpperCase()} · страница {total ? safeIndex + 1 : 0}/{total} · {percent}%
        </Text>

        <Text style={styles.label}>ИНСТРУМЕНТЫ ОБУЧЕНИЯ</Text>
        <View style={styles.row}>
          <Pressable style={[styles.tool, speaking && styles.toolActive]} disabled={!current} onPress={listen}>
            <Text style={[styles.toolText, speaking && styles.toolTextActive]}>🔊 ПОСЛУШАТЬ</Text>
          </Pressable>
          <Pressable style={[styles.tool, !speaking && styles.toolOff]} disabled={!speaking} onPress={stop}>
            <Text style={styles.toolText}>⏹ ОСТАНОВИТЬ</Text>
          </Pressable>
          <Pressable style={[styles.tool, selfCheck && styles.toolActive]} disabled={!current} onPress={readMyself}>
            <Text style={[styles.toolText, selfCheck && styles.toolTextActive]}>🎤 ЧИТАТЬ САМОМУ</Text>
          </Pressable>
        </View>
        <View style={styles.row}>
          <Text style={styles.hint}>Скорость чтеца</Text>
          {[0.7, 0.9, 1.1].map((value) => (
            <Pressable
              key={value}
              style={[styles.chip, rate === value && styles.chipActive]}
              onPress={() => { setRate(value); if (speaking) listen(); }}
            >
              <Text style={[styles.chipText, rate === value && styles.chipTextActive]}>{value}×</Text>
            </Pressable>
          ))}
        </View>

        {loading ? <ActivityIndicator color={colors.accent} /> : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {!loading && total === 0 ? <Text style={styles.hint}>В книге нет текста.</Text> : null}

        {selfCheck ? (
          <>
            <Text style={styles.hint}>
              Выберите абзац и прочитайте его вслух по предложениям. Оценка ≥85 — качественно.
            </Text>
            <View style={styles.row}>
              {paragraphs.map((p, i) => (
                <Pressable
                  key={i}
                  style={[styles.chip, paragraph === i && styles.chipActive]}
                  onPress={() => {
                    readerRun.current += 1;
                    setParagraph(i);
                    void Speech.stop();
                    stopNatural();
                    setSpeaking(false);
                  }}
                >
                  <Text style={[styles.chipText, paragraph === i && styles.chipTextActive]}>
                    АБЗАЦ {i + 1}
                  </Text>
                </Pressable>
              ))}
            </View>
            <Text style={styles.body}>{activeParagraph}</Text>
            {sentences.length ? (
              <PronunciationCheck
                key={`${safeIndex}-${paragraph}`}
                word={activeParagraph.slice(0, 60)}
                wordId={0}
                sentences={sentences}
                initialMode="reading"
                language={locale(lang)}
                reportQuality={false}
              />
            ) : (
              <Text style={styles.hint}>В этом абзаце нет предложений для проверки.</Text>
            )}
          </>
        ) : (
          <Text style={styles.body}>{current}</Text>
        )}

        <View style={styles.row}>
          <Pressable style={[styles.nav, safeIndex === 0 && styles.navOff]} disabled={safeIndex === 0} onPress={() => go(-1)}>
            <Text style={styles.navText}>← НАЗАД</Text>
          </Pressable>
          <Pressable style={styles.nav} onPress={() => go(1)}>
            <Text style={styles.navText}>ДАЛЬШЕ →</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = () => StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: gap.large, paddingBottom: 40 },
  title: { color: colors.text, fontSize: font.heading, fontWeight: '700' },
  meta: { color: colors.muted, fontSize: font.caption, marginTop: 4 },
  label: { color: colors.muted, fontSize: font.caption, fontWeight: '700', letterSpacing: 1, marginTop: gap.large },
  hint: { color: colors.muted, fontSize: font.caption, lineHeight: 20, marginTop: gap.small },
  error: { color: colors.danger, fontSize: font.caption, marginTop: gap.small },
  body: {
    color: colors.text,
    fontSize: font.body,
    lineHeight: 28,
    marginTop: gap.large,
  },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: gap.small, marginTop: gap.medium, alignItems: 'center' },
  tool: {
    backgroundColor: colors.cardAlt,
    borderColor: colors.line,
    borderRadius: shape.card,
    borderWidth: shape.border,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  toolActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  toolOff: { opacity: 0.45 },
  toolText: { color: colors.text, fontSize: font.caption, fontWeight: '700' },
  toolTextActive: { color: colors.onAccent },
  chip: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderRadius: shape.button,
    borderWidth: shape.border,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  chipActive: { backgroundColor: colors.accentSoft, borderColor: colors.accent },
  chipText: { color: colors.muted, fontSize: font.caption, fontWeight: '700' },
  chipTextActive: { color: colors.accent },
  nav: {
    backgroundColor: colors.cardAlt,
    borderColor: colors.line,
    borderRadius: shape.card,
    borderWidth: shape.border,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  navOff: { opacity: 0.4 },
  navText: { color: colors.text, fontSize: font.caption, fontWeight: '700' },
});
