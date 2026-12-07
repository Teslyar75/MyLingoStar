import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View, Text, TouchableWithoutFeedback } from 'react-native';
import { colors, gap, type as font } from '../theme';
import { DeleteStudentButton } from './DeleteStudentButton';

/**
 * Компонент выбора студентов для практики.
 * Показывает список студентов с возможностью выделения и удаления.
 * При нажатии на студента переключается галочка.
 * При свайпе влево — удаление студента.
 */
export function StudentSelector({
  students,
  selectedIds,
  onToggle,
  onDelete,
}: {
  students: Array<{ pilotId: number; callsign: string; is_creator?: boolean }>;
  selectedIds: number[];
  onToggle: (pilotId: number) => void;
  onDelete: (pilotId: number) => void;
}) {
  const toggleStudent = useCallback((pilotId: number) => {
    onToggle(pilotId);
  }, [onToggle]);

  return (
    <View style={styles.container}>
      {students.map((student) => (
        <View key={student.pilotId} style={styles.studentContainer}>
          <TouchableWithoutFeedback
            onPress={() => toggleStudent(student.pilotId)}
            style={[
              styles.studentItem,
              { backgroundColor: selectedIds.includes(student.pilotId) ? colors.primary : colors.background },
            ]}
          >
            <View style={styles.row}>
              <Text style={styles.name}>{student.callsign}</Text>
              <View style={styles.statusDot}>
                {selectedIds.includes(student.pilotId) && (
                  <Text style={styles.checkmark}>✓</Text>
                )}
              </View>
            </View>
          </TouchableWithoutFeedback>
          <DeleteStudentButton
            pilotId={student.pilotId}
            callsign={student.callsign}
            onDelete={() => onDelete(student.pilotId)}
          />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: gap.medium },
  studentItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.background,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: gap.medium,
    paddingVertical: 8,
    marginBottom: gap.small,
  },
  name: {
    flex: 1,
    color: colors.text,
    fontSize: font.body,
    fontWeight: '600',
  },
  statusDot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: colors.muted,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: gap.small,
  },
  checkmark: {
    color: colors.white,
    fontSize: font.body,
    fontWeight: '700',
  },
});