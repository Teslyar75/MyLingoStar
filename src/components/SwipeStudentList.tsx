import { useCallback } from 'react';
import { Animated, PanResponder, Pressable, StyleSheet, View } from 'react-native';
import { colors, gap, type as font } from '../theme';

/**
 * Компонент для свайпа выделенных студентов в списки "Сделано/Не сделано".
 * Свайп вправо → "Сделано", влево → "Не сделано".
 */
export function SwipeStudentList({
  selectedIds,
  onSwipe,
  onClearSelection,
}: {
  selectedIds: number[];
  onSwipe: (direction: 'done' | 'not_done') => void;
  onClearSelection: () => void;
}) {
  const tx = useRef(new Animated.Value(0)).current;
  const handlers = useRef({ onSwipe, tx });
  handlers.current = { onSwipe, tx };

  const pan = useRef(
    PanResponder.create({
      // Свайп начинается только если есть выделенные студенты
      onStartShouldSetPanResponder: () => selectedIds.length > 0,
      onMoveShouldSetPanResponder: (_event, gesture) =>
        Math.abs(gesture.dx) > 10 && Math.abs(gesture.dx) > Math.abs(gesture.dy),
      onPanResponderMove: (_event, gesture) => {
        handlers.current.tx.setValue(gesture.dx);
      },
      onPanResponderRelease: (_event, gesture) => {
        const { tx: value, onSwipe: swipe } = handlers.current;
        const threshold = 30;
        if (gesture.dx > threshold && swipe) {
          // Свайп вправо → "Сделано"
          Animated.timing(value, { toValue: 520, duration: 160, useNativeDriver: true }).start(() => swipe('done'));
          return;
        }
        if (gesture.dx < -threshold && swipe) {
          // Свайп влево → "Не сделано"
          Animated.timing(value, { toValue: -520, duration: 160, useNativeDriver: true }).start(() => swipe('not_done'));
          return;
        }
        // Возврат в исходное состояние
        Animated.spring(value, { toValue: 0, bounciness: 6, useNativeDriver: true }).start();
      },
      onPanResponderTerminate: () => {
        Animated.spring(handlers.current.tx, { toValue: 0, useNativeDriver: true }).start();
      },
    }),
  ).current;

  return (
    <View style={styles.wrap}>
      {selectedIds.map((pilotId) => (
        <View
          key={pilotId}
          style={styles.swipeableItem}
          {...pan.panHandlers}
        >
          <View style={styles.content}>
            <Text style={styles.pilotName}>Студент {pilotId}</Text>
          </View>
          <View style={styles.handle} />
        </View>
      ))}

      {/* Полоски действия (как в SwipeWordRow) */}
      <View style={styles.actionRight} />
      <View style={styles.actionLeft} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'relative', overflow: 'hidden' },
  swipeableItem: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: 12,
    padding: gap.medium,
    marginBottom: gap.small,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  content: {
    flex: 1,
  },
  pilotName: {
    color: colors.text,
    fontSize: font.body,
    fontWeight: '600',
  },
  handle: {
    width: 30,
    height: '100%',
    backgroundColor: colors.background,
  },
  action: {
    alignItems: 'center',
    bottom: 0,
    justifyContent: 'center',
    paddingHorizontal: gap.medium,
    position: 'absolute',
    top: 0,
    width: '20%',
  },
  actionLeft: {
    left: 0,
    backgroundColor: colors.danger,
  },
  actionRight: {
    right: 0,
    backgroundColor: colors.accentDark,
  },
});