import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../i18n/T';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '../auth/AuthContext';
import { useLanguage } from '../i18n/LanguageContext';
import { SkinSection } from '../components/SkinPicker';
import type { RootStack } from '../navigation/types';
import { colors, shape, gap, type as font, useSkinStyles } from '../theme';

type Nav = NativeStackNavigationProp<RootStack, 'Tabs'>;

export function ProfileScreen() {
  const styles = useSkinStyles(makeStyles);
  const { pilot, signOut } = useAuth();
  const { learningLanguage, interfaceLanguage, learnOptions, uiOptions } = useLanguage();
  const navigation = useNavigation<Nav>();

  const learnFlag = learnOptions.find((o) => o.code === learningLanguage)?.flag || '🌐';
  const uiFlag = uiOptions.find((o) => o.code === interfaceLanguage)?.flag || '🌐';

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.content}>
        <Text style={styles.title}>Профиль</Text>

        <View style={styles.card}>
          <Text style={styles.label}>АККАУНТ STAR TYPING</Text>
          <Text style={styles.name}>{pilot?.display_name || pilot?.callsign || '—'}</Text>
          <Text style={styles.callsign}>@{pilot?.callsign || '—'}</Text>
          {pilot?.is_developer ? (
            <Text style={styles.dev}>РЕЖИМ РАЗРАБОТЧИКА · все разделы открыты</Text>
          ) : null}
          <View style={styles.xp}>
            <Text style={styles.xpValue}>{pilot?.xp ?? 0}</Text>
            <Text style={styles.xpLabel}>XP в общей системе</Text>
          </View>
        </View>

        <Pressable
          style={styles.accentCard}
          onPress={() => navigation.navigate('LanguageSetup')}
        >
          <Text style={styles.accentLabel}>ЯЗЫК ОБУЧЕНИЯ И ИНТЕРФЕЙС</Text>
          <Text style={styles.accentText}>
            {learnFlag} {learningLanguage || '—'} · {uiFlag} {interfaceLanguage || '—'} →
          </Text>
        </Pressable>

        {pilot?.is_teacher ? (
          <Pressable
            style={styles.accentCard}
            onPress={() => navigation.navigate('TeacherHome')}
          >
            <Text style={styles.accentLabel}>РЕЖИМ ПРЕПОДАВАТЕЛЯ</Text>
            <Text style={styles.accentText}>Группы, задания и прогресс учеников →</Text>
          </Pressable>
        ) : null}

        <View style={styles.skinCard}>
          <SkinSection hint="Цвета и форма приложения. Выбор сохраняется на этом телефоне." />
        </View>

        <Text style={styles.note}>
          Право доступа и подписка проверяются на сервере. Здесь нет локального
          переключателя — как и на десктопе, аккаунт один.
        </Text>

        <Pressable style={styles.button} onPress={() => void signOut()}>
          <Text style={styles.buttonText}>Выйти</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const makeStyles = () => StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: gap.large },
  title: { color: colors.text, fontSize: font.title, fontWeight: '700', marginBottom: gap.large },
  card: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderRadius: shape.card,
    padding: gap.large,
  },
  label: { color: colors.accent, fontSize: font.caption, letterSpacing: 2 },
  name: { color: colors.text, fontSize: font.heading, fontWeight: '700', marginTop: gap.small },
  callsign: { color: colors.muted, fontSize: font.body, marginTop: 4 },
  dev: { color: colors.warning, fontSize: font.caption, fontWeight: '700', marginTop: 8 },
  xp: { flexDirection: 'row', alignItems: 'baseline', gap: gap.small, marginTop: gap.large },
  xpValue: { color: colors.text, fontSize: 34, fontWeight: '700' },
  xpLabel: { color: colors.muted, fontSize: font.caption },
  accentCard: {
    backgroundColor: colors.accentSoft,
    borderColor: colors.accent,
    borderRadius: shape.card,
    borderWidth: shape.border,
    marginTop: gap.medium,
    padding: gap.medium,
  },
  accentLabel: { color: colors.accent, fontSize: font.body, fontWeight: '700', letterSpacing: 1 },
  accentText: { color: colors.text, fontSize: font.caption, lineHeight: 20, marginTop: 6 },
  skinCard: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderWidth: shape.border,
    borderRadius: shape.card,
    marginTop: gap.medium,
    padding: gap.medium,
  },
  note: { color: colors.muted, fontSize: font.body, lineHeight: 24, marginTop: gap.large },
  button: {
    borderColor: colors.danger,
    borderWidth: shape.border,
    borderRadius: shape.card,
    marginTop: gap.large,
    paddingVertical: 14,
    alignItems: 'center',
  },
  buttonText: { color: colors.danger, fontSize: font.body, fontWeight: '600' },
});
