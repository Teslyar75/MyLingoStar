import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Text } from '../i18n/T';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiError } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { SkinSection } from '../components/SkinPicker';
import { colors, shape, gap, type as font, font as skinFont, useSkinStyles } from '../theme';

function messageFor(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code === 'bad_pin') return 'Позывной или PIN не подошли.';
    if (error.code === 'pin_locked') return 'Слишком много попыток. Подождите немного.';
    if (error.status === 401) return 'Не удалось войти. Проверьте позывной и PIN.';
    return error.message;
  }
  return 'Не удалось связаться с сервером. Проверьте EXPO_PUBLIC_API_URL.';
}

export function LoginScreen() {
  const styles = useSkinStyles(makeStyles);
  const { signIn, signUp } = useAuth();
  // Тестовый вход: по умолчанию подставлены «George Orwell» / «1984».
  const [callsign, setCallsign] = useState('George Orwell');
  const [pin, setPin] = useState('1984');
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (!callsign.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      if (mode === 'login') await signIn(callsign.trim(), pin);
      else await signUp(callsign.trim(), pin);
    } catch (e) {
      setError(messageFor(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        contentContainerStyle={styles.wrap}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.spacer} />
        <Text style={styles.brand}>STAR TYPING</Text>
        <Text style={styles.title}>Языки</Text>
        <Text style={styles.lead}>
          Входите тем же аккаунтом, что и на десктопе. Прогресс и словарь общие.
        </Text>

        <View style={styles.form}>
          <Text style={styles.label}>Позывной</Text>
          <TextInput
            style={styles.input}
            value={callsign}
            onChangeText={setCallsign}
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="Например, Orion"
            placeholderTextColor={colors.muted}
          />
          <Text style={styles.label}>PIN</Text>
          <TextInput
            style={styles.input}
            value={pin}
            onChangeText={setPin}
            secureTextEntry
            keyboardType="numeric"
            placeholder="Код аккаунта"
            placeholderTextColor={colors.muted}
          />

          {error && <Text style={styles.error}>{error}</Text>}

          <Pressable
            style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]}
            onPress={() => void submit()}
            disabled={busy || !callsign.trim()}
          >
            {busy ? (
              <ActivityIndicator color={colors.onAccent} />
            ) : (
              <Text style={styles.buttonText}>
                {mode === 'login' ? 'Войти' : 'Создать аккаунт'}
              </Text>
            )}
          </Pressable>

          <Pressable
            onPress={() => {
              setError(null);
              setMode(mode === 'login' ? 'register' : 'login');
            }}
          >
            <Text style={styles.switch}>
              {mode === 'login' ? 'Нет аккаунта? Создать' : 'Уже есть аккаунт? Войти'}
            </Text>
          </Pressable>
        </View>

        <View style={styles.skins}>
          <SkinSection hint="Оформление можно сменить позже в профиле." />
        </View>
        <View style={styles.spacer} />
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = () => StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  wrap: { flexGrow: 1, padding: gap.large, paddingBottom: 24 },
  /** На высоком экране держит форму по центру, на низком просто схлопывается. */
  spacer: { flexGrow: 1, maxHeight: 64 },
  brand: { color: colors.accent, fontSize: font.caption, letterSpacing: 3 },
  title: { color: colors.text, fontSize: font.title, fontWeight: '700', marginTop: gap.small },
  lead: { color: colors.muted, fontSize: font.body, lineHeight: 24, marginTop: gap.medium },
  form: { marginTop: 40 },
  label: { color: colors.muted, fontSize: font.caption, marginBottom: 6, marginTop: gap.medium },
  input: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderWidth: shape.border,
    borderRadius: shape.card,
    color: colors.text,
    fontFamily: skinFont.ui,
    fontSize: font.body,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  skins: { marginTop: gap.large },
  error: { color: colors.danger, fontSize: font.body, marginTop: gap.medium },
  button: {
    backgroundColor: colors.accent,
    borderRadius: shape.card,
    marginTop: gap.large,
    paddingVertical: 16,
    alignItems: 'center',
  },
  buttonPressed: { opacity: 0.8 },
  buttonText: { color: colors.onAccent, fontSize: font.heading, fontWeight: '700' },
  switch: { color: colors.accent, fontSize: font.body, textAlign: 'center', marginTop: gap.large },
});
