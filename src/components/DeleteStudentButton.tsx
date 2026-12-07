import { useCallback } from 'react';
import { Pressable, StyleSheet, View, Text, TouchableWithoutFeedback } from 'react-native';
import { colors, gap, type as font } from '../theme';

/**
 * Кнопка удаления студента из списка задачи.
 * При нажатии удаляет студента из practice_task_students.
 */
export function DeleteStudentButton({
  pilotId,
  callsign,
  onDelete,
}: {
  pilotId: number;
  callsign: string;
  onDelete: () => void;
}) {
  const handleDelete = useCallback(() => {
    onDelete();
  }, [onDelete]);

  return (
    <TouchableWithoutFeedback
      onPress={handleDelete}
      style={styles.button}
    >
      <Text style={styles.text}>{t('Удалить')}</Text>
    </TouchableWithoutFeedback>
  );
}

const styles = StyleSheet.create({
  button: {
    paddingHorizontal: gap.small,
    paddingVertical: 4,
    backgroundColor: colors.danger,
    borderRadius: 8,
    marginLeft: gap.small,
  },
  text: {
    color: colors.bg,
    fontSize: font.caption,
    fontWeight: '700',
  },
});