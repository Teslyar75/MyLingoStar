import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '../auth/AuthContext';
import type { RootStack } from '../navigation/types';
import { colors, gap, type as font } from '../theme';

type Nav = NativeStackNavigationProp<RootStack, 'Tabs'>;

export function ProfileScreen() {
  const { pilot, signOut } = useAuth();
  const navigation = useNavigation<Nav>();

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

        {pilot?.is_teacher ? (
          <Pressable
            style={styles.teacherCard}
            onPress={() => navigation.navigate('TeacherHome')}
          >
            <Text style={styles.teacherLabel}>РЕЖИМ ПРЕПОДАВАТЕЛЯ</Text>
            <Text style={styles.teacherText}>Группы, задания и прогресс учеников →</Text>
          </Pressable>
        ) : null}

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

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: gap.large },
  title: { color: colors.text, fontSize: font.title, fontWeight: '700', marginBottom: gap.large },
  card: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderRadius: 22,
    padding: gap.large,
  },
  label: { color: colors.accent, fontSize: font.caption, letterSpacing: 2 },
  name: { color: colors.text, fontSize: font.heading, fontWeight: '700', marginTop: gap.small },
  callsign: { color: colors.muted, fontSize: font.body, marginTop: 4 },
  dev: { color: colors.warning, fontSize: font.caption, fontWeight: '700', marginTop: 8 },
  xp: { flexDirection: 'row', alignItems: 'baseline', gap: gap.small, marginTop: gap.large },
  xpValue: { color: colors.text, fontSize: 34, fontWeight: '700' },
  xpLabel: { color: colors.muted, fontSize: font.caption },
  teacherCard: {
    backgroundColor: colors.accentDark,
    borderColor: colors.accent,
    borderRadius: 18,
    borderWidth: 1,
    marginTop: gap.medium,
    padding: gap.medium,
  },
  teacherLabel: { color: colors.accent, fontSize: font.body, fontWeight: '700', letterSpacing: 1 },
  teacherText: { color: colors.text, fontSize: font.caption, lineHeight: 20, marginTop: 6 },
  note: { color: colors.muted, fontSize: font.body, lineHeight: 24, marginTop: gap.large },
  button: {
    borderColor: colors.danger,
    borderWidth: 1,
    borderRadius: 14,
    marginTop: gap.large,
    paddingVertical: 14,
    alignItems: 'center',
  },
  buttonText: { color: colors.danger, fontSize: font.body, fontWeight: '600' },
});
