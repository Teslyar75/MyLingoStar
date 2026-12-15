import { useCallback, useRef } from 'react';
import { Animated, PanResponder, Pressable, StyleSheet, View, Text } from 'react-native';
import { colors, shape, gap, type as font, useSkinStyles } from '../theme';

/**
 * Компонент свайпа для уроков грамматики.
 * Свайп вправо → "Знаю", влево → "Не знаю".
 * В боковых списках свайпы возвращают урок в основной список.
 */
export function SwipeGrammarLesson({
  lesson,
  onSwipeLeft,
  onSwipeRight,
  onPress,
}: {
  lesson: {
    id: string;
    title: string;
    level?: string;
    module?: string;
    worked?: boolean;
    exercise_count?: number;
    theory_count?: number;
  };
  onSwipeLeft?: () => void;
  onSwipeRight?: () => void;
  onPress?: () => void;
}) {
  const styles = useSkinStyles(makeStyles);
  const tx = useRef(new Animated.Value(0)).current;
  const handlers = useRef({ onSwipeLeft, onSwipeRight, tx });
  handlers.current = { onSwipeLeft, onSwipeRight, tx };

  const pan = useRef(
    PanResponder.create({
      // Свайп начинается при движении по горизонтали
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_event, gesture) =>
        Math.abs(gesture.dx) > 10 && Math.abs(gesture.dx) > Math.abs(gesture.dy),
      onPanResponderMove: (_event, gesture) => {
        handlers.current.tx.setValue(gesture.dx);
      },
      onPanResponderRelease: (_event, gesture) => {
        const { tx: value, onSwipeLeft: left, onSwipeRight: right } = handlers.current;
        if (gesture.dx > 72 && right) {
          Animated.timing(value, { toValue: 520, duration: 160, useNativeDriver: true }).start(() => right());
          return;
        }
        if (gesture.dx < -72 && left) {
          Animated.timing(value, { toValue: -520, duration: 160, useNativeDriver: true }).start(() => left());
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
    <View style={styles.wrap} {...pan.panHandlers}>
      <Pressable style={styles.rowInner} onPress={onPress}>
        <View style={styles.rowText}>
          <Text style={styles.lessonTitle}>{lesson.title}</Text>
          {lesson.level && (
            <Text style={styles.lessonLevel}>
              {lesson.level} · {lesson.exercise_count ?? 0} упражнений
            </Text>
          )}
        </View>
        <Text style={styles.lessonArrow}>{lesson.worked ? '✓' : '→'}</Text>
      </Pressable>
    </View>
  );
}

const makeStyles = () => StyleSheet.create({
  wrap: { borderTopColor: colors.line, borderTopWidth: 1, overflow: 'hidden' },
  row: { backgroundColor: colors.card, borderColor: colors.line, borderWidth: shape.border, borderRadius: shape.card },
  rowInner: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: gap.small,
    paddingVertical: 12,
    paddingHorizontal: gap.medium,
  },
  rowText: { flex: 1 },
  lessonTitle: {
    color: colors.text,
    fontSize: font.body,
    fontWeight: '600',
    flex: 1,
  },
  lessonLevel: {
    color: colors.muted,
    fontSize: font.caption,
    marginLeft: gap.small,
  },
  lessonArrow: {
    color: colors.accent,
    fontSize: font.heading,
    marginLeft: gap.small,
  },
});
