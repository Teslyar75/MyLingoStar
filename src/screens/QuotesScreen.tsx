import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import * as Speech from 'expo-speech';
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { Text } from '../i18n/T';
import { SafeAreaView } from 'react-native-safe-area-context';

import { API_URL, dailyQuote, translateQuote, type DailyQuote } from '../api/client';
import { useLanguage } from '../i18n/LanguageContext';
import { colors, shape, gap, type as font, useSkinStyles } from '../theme';

const LANGS = [
  { id: 'en', label: 'English' },
  { id: 'de', label: 'Deutsch' },
  { id: 'fr', label: 'Français' },
  { id: 'es', label: 'Español' },
  { id: 'it', label: 'Italiano' },
  { id: 'ru', label: 'Русский' },
];

/** Голос для озвучивания: цитата читается на своём языке (`quote.lang`). */
const SPEECH_LOCALE: Record<string, string> = {
  en: 'en-US', de: 'de-DE', es: 'es-ES', fr: 'fr-FR', it: 'it-IT', ru: 'ru-RU',
};

const NATURAL_VOICE: Record<string, string> = {
  en: 'en-US-AriaNeural',
  de: 'de-DE-KatjaNeural',
  es: 'es-ES-ElviraNeural',
  fr: 'fr-FR-DeniseNeural',
  it: 'it-IT-ElsaNeural',
  ru: 'ru-RU-SvetlanaNeural',
};

const sourceName = (source: string) =>
  source === 'wikiquote' ? 'Wikiquote · общественное достояние по лицензии CC BY-SA' : 'ZenQuotes';

/** Цитата дня на изучаемом языке — сервер сам берёт её из бесплатного источника. */
export function QuotesScreen() {
  const styles = useSkinStyles(makeStyles);
  const { interfaceLanguage } = useLanguage();
  const [lang, setLang] = useState('en');
  const [quote, setQuote] = useState<DailyQuote | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const [speechError, setSpeechError] = useState<string | null>(null);
  const [translation, setTranslation] = useState<string | null>(null);
  const [translationApproximate, setTranslationApproximate] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [translationError, setTranslationError] = useState<string | null>(null);
  const naturalPlayer = useRef<AudioPlayer | null>(null);

  const stopNatural = useCallback(() => {
    if (naturalPlayer.current) {
      naturalPlayer.current.pause();
      naturalPlayer.current.remove();
      naturalPlayer.current = null;
    }
  }, []);

  const load = useCallback(async (nextLang: string, refresh = false) => {
    // Новая цитата — прежнюю озвучку останавливаем.
    void Speech.stop();
    stopNatural();
    setSpeaking(false);
    setSpeechError(null);
    setTranslation(null);
    setTranslationApproximate(false);
    setTranslationError(null);
    setTranslating(false);
    setLoading(true);
    setError(null);
    try {
      setQuote(await dailyQuote(nextLang, refresh));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Цитата не загрузилась');
    } finally {
      setLoading(false);
    }
  }, [stopNatural]);

  useEffect(() => {
    void load(lang);
  }, [lang, load]);

  // Уход с экрана — голос замолкает.
  useEffect(() => () => {
    void Speech.stop();
    stopNatural();
  }, [stopNatural]);

  useEffect(() => {
    setTranslation(null);
    setTranslationApproximate(false);
    setTranslationError(null);
  }, [interfaceLanguage]);

  const translate = async () => {
    if (!quote || translating) return;
    if (translation) {
      setTranslation(null);
      setTranslationError(null);
      setTranslationApproximate(false);
      return;
    }
    const dst = interfaceLanguage || 'uk';
    setTranslating(true);
    setTranslationError(null);
    try {
      const result = await translateQuote(quote.text, quote.lang, dst);
      if (result.tr) {
        setTranslation(result.tr);
        setTranslationApproximate(result.approximate);
      } else {
        setTranslationError('Перевод сейчас недоступен. Попробуйте ещё раз.');
      }
    } catch {
      setTranslationError('Не удалось получить перевод.');
    } finally {
      setTranslating(false);
    }
  };

  const listen = async () => {
    if (!quote) return;
    setSpeechError(null);
    if (speaking) {
      void Speech.stop();
      stopNatural();
      setSpeaking(false);
      return;
    }
    setSpeaking(true);
    try {
      const lang = quote.lang in NATURAL_VOICE ? quote.lang : 'en';
      const voice = NATURAL_VOICE[lang];
      const url =
        `${API_URL}/api/tts?text=${encodeURIComponent(quote.text.slice(0, 1000))}` +
        `&voice=${encodeURIComponent(voice)}&rate=0.90`;

      const response = await fetch(url);
      if (!response.ok) throw new Error(`TTS ${response.status}`);

      await setAudioModeAsync({
        allowsRecording: false,
        playsInSilentMode: true,
        shouldPlayInBackground: false,
      });
      stopNatural();
      const player = createAudioPlayer({ uri: url });
      naturalPlayer.current = player;
      player.addListener('playbackStatusUpdate', (status) => {
        if (status.didJustFinish) {
          setSpeaking(false);
          player.remove();
          if (naturalPlayer.current === player) naturalPlayer.current = null;
        }
      });
      player.play();
    } catch {
      stopNatural();
      try {
        await Speech.speak(quote.text, {
          language: SPEECH_LOCALE[quote.lang] ?? quote.lang,
          rate: 0.9,
          onDone: () => setSpeaking(false),
          onStopped: () => setSpeaking(false),
          onError: () => setSpeaking(false),
        });
      } catch {
        setSpeaking(false);
        setSpeechError('Не удалось озвучить цитату: нейроголос недоступен и на устройстве нет подходящего голоса.');
      }
    }
  };

  const share = async () => {
    if (!quote) return;
    try {
      await Share.share({
        message: `«${quote.text}» — ${quote.author} · ${quote.source_url}`,
      });
    } catch {
      // на вебе Share может быть недоступен — цитата остаётся на экране
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Цитата дня</Text>
        <Text style={styles.lead}>
          Одна цитата на изучаемом языке каждый день. Источник и лицензию показывает сервер —
          ключи и подписка в телефоне не хранятся.
        </Text>

        <Text style={styles.sectionTitle}>Язык</Text>
        <View style={styles.chips}>
          {LANGS.map((item) => (
            <Pressable
              key={item.id}
              style={[styles.chip, lang === item.id && styles.chipActive]}
              onPress={() => setLang(item.id)}
            >
              <Text style={[styles.chipText, lang === item.id && styles.chipTextActive]}>
                {item.label}
              </Text>
            </Pressable>
          ))}
        </View>

        {loading ? <ActivityIndicator color={colors.accent} style={styles.loading} /> : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}

        {quote ? (
          <View style={styles.card}>
            <Text style={styles.quote}>«{quote.text}»</Text>
            <View style={styles.row}>
              <Pressable
                style={[styles.action, styles.actionPrimary]}
                onPress={() => void translate()}
                disabled={translating}
                accessibilityRole="button"
                accessibilityLabel={translation ? 'Скрыть перевод цитаты' : 'Перевести цитату на язык интерфейса'}
              >
                <Text style={styles.actionPrimaryText}>
                  {translating
                    ? 'ПЕРЕВОДИМ…'
                    : translation
                      ? '■ СКРЫТЬ ПЕРЕВОД'
                      : '🌐 ПЕРЕВОД НА ЯЗЫК ИНТЕРФЕЙСА'}
                </Text>
              </Pressable>
            </View>
            {translation ? (
              <View style={styles.translationBox}>
                <Text style={styles.translationLabel}>
                  {translationApproximate ? 'Приблизительный перевод' : 'Перевод'} · {(interfaceLanguage || 'uk').toUpperCase()}
                </Text>
                <Text style={styles.translationText}>{translation}</Text>
              </View>
            ) : null}
            {translationError ? <Text style={styles.error}>{translationError}</Text> : null}
            <Pressable
              style={[styles.action, styles.actionPrimary]}
              onPress={() => void listen()}
              disabled={!quote.text}
              accessibilityRole="button"
              accessibilityLabel={speaking ? 'Остановить озвучивание' : 'Озвучить цитату'}
            >
              <Text style={styles.actionPrimaryText}>{speaking ? '■ ОСТАНОВИТЬ' : '▶ ОЗВУЧИТЬ'}</Text>
            </Pressable>
            {speechError ? <Text style={styles.error}>{speechError}</Text> : null}
            <Text style={styles.author}>— {quote.author || 'Автор не указан'}</Text>
            <Text style={styles.meta}>
              {quote.lang.toUpperCase()} · {sourceName(quote.source)} · {quote.date}
            </Text>
            {quote.note ? <Text style={styles.note}>{quote.note}</Text> : null}
            <View style={styles.row}>
              <Pressable style={styles.action} onPress={() => void load(lang, true)}>
                <Text style={styles.actionText}>ДРУГАЯ →</Text>
              </Pressable>
              <Pressable style={styles.action} onPress={() => void share()}>
                <Text style={styles.actionText}>ПОДЕЛИТЬСЯ</Text>
              </Pressable>
            </View>
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = () => StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: gap.large, paddingBottom: 40 },
  title: { color: colors.text, fontSize: font.title, fontWeight: '700' },
  lead: { color: colors.muted, fontSize: font.body, lineHeight: 24, marginTop: 6, marginBottom: gap.large },
  sectionTitle: { color: colors.text, fontSize: font.heading, fontWeight: '700', marginTop: gap.large },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: gap.small, marginTop: gap.small },
  chip: {
    backgroundColor: colors.cardAlt,
    borderRadius: shape.card,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  chipActive: { backgroundColor: colors.accent },
  chipText: { color: colors.muted, fontSize: font.caption, fontWeight: '700' },
  chipTextActive: { color: colors.onAccent },
  loading: { marginTop: gap.large },
  error: { color: colors.danger, fontSize: font.caption, lineHeight: 20, marginTop: gap.medium },
  card: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderRadius: shape.card,
    marginTop: gap.large,
    padding: gap.large,
  },
  quote: { color: colors.text, fontSize: 24, lineHeight: 34 },
  translationBox: {
    backgroundColor: colors.cardAlt,
    borderColor: colors.line,
    borderRadius: shape.card,
    borderWidth: 1,
    marginTop: gap.medium,
    padding: gap.medium,
  },
  translationLabel: { color: colors.muted, fontSize: font.caption, fontWeight: '700' },
  translationText: { color: colors.text, fontSize: font.body, lineHeight: 24, marginTop: gap.small },
  author: { color: colors.accent, fontSize: font.body, fontWeight: '700', marginTop: gap.medium },
  meta: { color: colors.muted, fontSize: font.caption, lineHeight: 20, marginTop: gap.small },
  note: { color: colors.warning, fontSize: font.caption, lineHeight: 20, marginTop: gap.small },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: gap.small, marginTop: gap.large },
  action: {
    backgroundColor: colors.cardAlt,
    borderRadius: shape.card,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  actionText: { color: colors.accent, fontSize: font.caption, fontWeight: '700' },
  actionPrimary: { backgroundColor: colors.accent, marginTop: gap.medium, alignSelf: 'flex-start' },
  actionPrimaryText: { color: colors.onAccent, fontSize: font.caption, fontWeight: '700' },
});
