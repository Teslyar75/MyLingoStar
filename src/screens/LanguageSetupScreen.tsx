/** Первый запуск: какой язык учим и на каком языке показываем интерфейс.
 *
 * Оба списка приходят с сервера. Пользователь может вернуться сюда из профиля
 * и сменить язык — в работе всегда ровно один, выбранный сегодня.
 */
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View, Text as NativeText } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { LanguageOption } from '../api/client';
import { useLanguage } from '../i18n/LanguageContext';
import { Text } from '../i18n/T';
import { SkinSection } from '../components/SkinPicker';
import { colors, shape, gap, type as font, useSkinStyles } from '../theme';

function OptionList({
  options,
  value,
  onPick,
}: {
  options: LanguageOption[];
  value: string;
  onPick: (code: string) => void;
}) {
  const styles = useSkinStyles(makeStyles);
  return (
    <View style={styles.options}>
      {options.map((option) => {
        const active = option.code === value;
        return (
          <Pressable
            key={option.code}
            onPress={() => onPick(option.code)}
            accessibilityRole="radio"
            accessibilityState={{ selected: active }}
            accessibilityLabel={option.native_name || option.name}
            style={[styles.option, active && styles.optionActive]}
          >
            <Text style={styles.flag}>{option.flag || '🌐'}</Text>
            {/* Название языка — его собственное имя, его не переводим. */}
            <NativeText style={[styles.optionName, active && styles.optionNameActive]}>
              {option.native_name || option.name}
            </NativeText>
            <NativeText style={styles.optionCode}>{option.code}</NativeText>
          </Pressable>
        );
      })}
    </View>
  );
}

export function LanguageSetupScreen() {
  const styles = useSkinStyles(makeStyles);
  const {
    learnOptions,
    uiOptions,
    learningLanguage,
    interfaceLanguage,
    preview,
    save,
    t,
  } = useLanguage();
  const [learn, setLearn] = useState(learningLanguage ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // Язык интерфейса живёт в провайдере: тап флага сразу меняет все подписи,
  // и «Продолжить» сохраняет ровно то, что пользователь видит на экране.
  const ui = interfaceLanguage ?? 'uk';

  const onSave = async () => {
    if (!learn || !ui) {
      setError('Выберите язык обучения и язык интерфейса');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await save({ learning_language: learn, interface_language: ui });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Не удалось сохранить выбор');
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Добро пожаловать в Star Typing</Text>
        <Text style={styles.lead}>
          Настроим приложение под вас. Позже язык можно будет изменить в профиле.
        </Text>

        <Text style={styles.section}>Какой язык будете учить?</Text>
        <Text style={styles.hint}>
          В работе только один язык — тот, что вы выбрали сегодня. Прогресс по остальным сохраняется.
        </Text>
        <OptionList options={learnOptions} value={learn} onPick={setLearn} />

        <Text style={styles.section}>На каком языке показывать интерфейс?</Text>
        <Text style={styles.hint}>
          Подписи, подсказки и объяснения будут на выбранном языке.
        </Text>
        <OptionList options={uiOptions} value={ui} onPick={preview} />

        {error ? <Text style={styles.error}>{t(error)}</Text> : null}

        <SkinSection hint="Скин — это цвета и форма приложения. Его можно сменить в любой момент в профиле." />

        <Pressable style={styles.save} onPress={onSave} disabled={busy}>
          {busy ? (
            <ActivityIndicator color={colors.onAccent} />
          ) : (
            <Text style={styles.saveText}>{t('Продолжить')}</Text>
          )}
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = () => StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: gap.large, paddingBottom: 48 },
  title: { color: colors.text, fontSize: font.title, fontWeight: '700' },
  lead: { color: colors.muted, fontSize: font.body, marginTop: 8, marginBottom: gap.large },
  section: { color: colors.text, fontSize: font.heading, fontWeight: '700', marginTop: gap.large },
  hint: { color: colors.muted, fontSize: font.caption, marginTop: 4, marginBottom: 12 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  option: {
    width: 96,
    paddingVertical: 12,
    paddingHorizontal: 6,
    borderRadius: shape.card,
    borderWidth: shape.border,
    borderColor: colors.line,
    backgroundColor: colors.card,
    alignItems: 'center',
  },
  optionActive: { borderColor: colors.accent, backgroundColor: colors.accent },
  flag: { fontSize: 34, lineHeight: 42 },
  optionName: { color: colors.text, fontSize: font.caption, fontWeight: '600', marginTop: 4 },
  optionNameActive: { color: colors.onAccent },
  optionCode: { color: colors.muted, fontSize: font.caption, marginTop: 2 },
  error: { color: colors.danger, fontSize: font.caption, marginTop: 16 },
  save: {
    marginTop: 24,
    paddingVertical: 14,
    borderRadius: shape.card,
    backgroundColor: colors.accent,
    alignItems: 'center',
  },
  saveText: { color: colors.onAccent, fontWeight: '700', fontSize: font.body },
});
