import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Text } from '../i18n/T';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  teacherCreateGroup,
  teacherDeleteGroup,
  teacherGroups,
  type TeacherGroup,
} from '../api/client';
import type { RootStack } from '../navigation/types';
import { colors, shape, gap, type as font, useSkinStyles } from '../theme';

type Props = NativeStackScreenProps<RootStack, 'TeacherHome'>;

/** Домашний экран преподавателя: группы создаются здесь, прогресс — отдельно. */
export function TeacherHomeScreen({ navigation }: Props) {
  const styles = useSkinStyles(makeStyles);
  const [groups, setGroups] = useState<TeacherGroup[]>([]);
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<number | null>(null);

  const load = useCallback(async (alive: () => boolean = () => true) => {
    setLoading(true);
    try {
      const data = await teacherGroups();
      if (!alive()) return;
      setGroups(data.groups ?? []);
      setError(null);
    } catch {
      if (alive()) setError('Не удалось загрузить группы.');
    } finally {
      if (alive()) setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      void load(() => alive);
      return () => { alive = false; };
    }, [load]),
  );

  const create = async () => {
    if (!name.trim()) {
      setError('Введите название группы.');
      return;
    }
    setBusy(true);
    try {
      await teacherCreateGroup(name.trim());
      setName('');
      setConfirmId(null);
      await load();
    } catch {
      setError('Не удалось создать группу.');
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: number) => {
    try {
      await teacherDeleteGroup(id);
      setConfirmId(null);
      await load();
    } catch {
      setError('Не удалось удалить группу.');
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Режим преподавателя</Text>
        <Text style={styles.lead}>
          Группы объединяют учеников. Список и задания приходят с сервера: права
          проверяются по вашему аккаунту, а не переключателем в приложении.
        </Text>

        <View style={styles.card}>
          <Text style={styles.label}>НОВАЯ ГРУППА</Text>
          <View style={styles.createRow}>
            <TextInput
              style={styles.input}
              value={name}
              onChangeText={setName}
              placeholder="Например, группа А1"
              placeholderTextColor={colors.muted}
              onSubmitEditing={() => void create()}
            />
            <Pressable
              style={[styles.createButton, busy && styles.buttonBusy]}
              onPress={() => void create()}
              disabled={busy}
            >
              <Text style={styles.createText}>СОЗДАТЬ</Text>
            </Pressable>
          </View>
        </View>

        <Pressable
          style={styles.progressButton}
          onPress={() => navigation.navigate('TeacherProgress')}
        >
          <Text style={styles.progressText}>ОБЩИЙ ПРОГРЕСС · ВСЕ ГРУППЫ →</Text>
        </Pressable>

        <Pressable
          style={styles.progressButton}
          onPress={() => navigation.navigate('TeacherCoverage')}
        >
          <Text style={styles.progressText}>ПОКРЫТИЕ КУРСА УРОВНЯ →</Text>
        </Pressable>

        {loading ? <ActivityIndicator color={colors.accent} /> : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Text style={styles.section}>ГРУППЫ · {groups.length}</Text>
        {!loading && !error && !groups.length ? (
          <Text style={styles.empty}>
            Групп пока нет. Создайте первую группу и добавьте в неё учеников.
          </Text>
        ) : null}
        {groups.map((group) => (
          <View key={group.id} style={styles.groupRow}>
            <Pressable
              style={styles.groupMain}
              onPress={() => navigation.navigate('TeacherGroup', { id: group.id, name: group.name })}
            >
              <Text style={styles.groupName}>{group.name || `Группа #${group.id}`}</Text>
              <Text style={styles.muted}>
                Учеников: {Number(group.student_count) || 0} · заданий:{' '}
                {Number(group.task_count) || 0}
              </Text>
            </Pressable>
            {confirmId === group.id ? (
              <View style={styles.confirm}>
                <Pressable onPress={() => void remove(group.id)}>
                  <Text style={styles.deleteText}>УДАЛИТЬ</Text>
                </Pressable>
                <Pressable onPress={() => setConfirmId(null)}>
                  <Text style={styles.cancelText}>ОТМЕНА</Text>
                </Pressable>
              </View>
            ) : (
              <Pressable
                style={styles.delete}
                onPress={() => setConfirmId(group.id)}
                accessibilityLabel={`Удалить группу ${group.name}`}
              >
                <Text style={styles.deleteGlyph}>×</Text>
              </Pressable>
            )}
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = () => StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: gap.large, paddingBottom: 40 },
  title: { color: colors.text, fontSize: font.title, fontWeight: '700' },
  lead: { color: colors.muted, fontSize: font.body, lineHeight: 24, marginTop: 6, marginBottom: gap.large },
  card: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderRadius: shape.card,
    borderWidth: shape.border,
    padding: gap.medium,
  },
  label: { color: colors.accent, fontSize: font.caption, fontWeight: '700', letterSpacing: 1 },
  createRow: { flexDirection: 'row', gap: gap.small, marginTop: 8 },
  input: {
    backgroundColor: colors.cardAlt,
    borderColor: colors.line,
    borderRadius: shape.card,
    borderWidth: shape.border,
    color: colors.text,
    flex: 1,
    fontSize: font.body,
    paddingHorizontal: gap.medium,
    paddingVertical: 12,
  },
  createButton: {
    backgroundColor: colors.accent,
    borderRadius: shape.card,
    justifyContent: 'center',
    paddingHorizontal: gap.medium,
  },
  buttonBusy: { opacity: 0.6 },
  createText: { color: colors.onAccent, fontSize: font.caption, fontWeight: '700' },
  progressButton: {
    alignItems: 'center',
    backgroundColor: colors.accentSoft,
    borderRadius: shape.card,
    marginTop: gap.medium,
    paddingVertical: 15,
  },
  progressText: { color: colors.accent, fontSize: font.caption, fontWeight: '700' },
  section: { color: colors.muted, fontSize: font.caption, fontWeight: '700', letterSpacing: 1, marginTop: gap.large, marginBottom: 6 },
  empty: { color: colors.muted, fontSize: font.body, lineHeight: 24, marginTop: gap.small },
  error: { color: colors.danger, fontSize: font.caption, lineHeight: 20, marginTop: gap.medium },
  groupRow: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderRadius: shape.card,
    borderWidth: shape.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: gap.small,
    marginTop: gap.small,
    paddingHorizontal: gap.medium,
    paddingVertical: 14,
  },
  groupMain: { flex: 1, flexShrink: 1 },
  groupName: { color: colors.text, fontSize: font.body, fontWeight: '700' },
  muted: { color: colors.muted, fontSize: font.caption, lineHeight: 20, marginTop: 3 },
  delete: { alignItems: 'center', justifyContent: 'center', minWidth: 32, paddingVertical: 8 },
  deleteGlyph: { color: colors.danger, fontSize: font.heading, fontWeight: '700' },
  deleteText: { color: colors.danger, fontSize: 11, fontWeight: '700' },
  cancelText: { color: colors.muted, fontSize: 11, fontWeight: '700' },
  confirm: { alignItems: 'flex-end', gap: 4 },
});
