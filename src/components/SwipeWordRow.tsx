import { useRef } from 'react';
import { Animated, PanResponder, Pressable, StyleSheet, View } from 'react-native';

import { Text } from '../i18n/T';
import { colors, gap, type as font, useSkinStyles } from '../theme';

type Props = {
  word: string;
  translation?: string;
  ipa?: string;
  note?: string;
  onPress?: () => void;
  onSwipeLeft?: () => void;
  onSwipeRight?: () => void;
  leftLabel?: string;
  rightLabel?: string;
};

/**
 * Строка слова с сортировкой одним движением пальца.
 * Вправо → «Знаю» (список known), влево → «Не знаю» (список unknown).
 * В боковых списках те же свайпы возвращают слово в основной список.
 */
export function SwipeWordRow({
  word,
  translation,
  ipa,
  note,
  onPress,
  onSwipeLeft,
  onSwipeRight,
  leftLabel = 'НЕ ЗНАЮ',
  rightLabel = 'ЗНАЮ',
}: Props) {
  const styles = useSkinStyles(makeStyles);
  const tx = useRef(new Animated.Value(0)).current;
  const handlers = useRef({ onSwipeLeft, onSwipeRight, tx });
  handlers.current = { onSwipeLeft, onSwipeRight, tx };

  const pan = useRef(
    PanResponder.create({
      // Тап остаётся за Pressable, свайп забирает PanResponder.
      onStartShouldSetPanResponder: () => false,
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
        Animated.spring(value, { toValue: 0, bounciness: 6, useNativeDriver: true }).start();
      },
      onPanResponderTerminate: () => {
        Animated.spring(handlers.current.tx, { toValue: 0, useNativeDriver: true }).start();
      },
    }),
  ).current;

  return (
    <View style={styles.wrap}>
      <View style={[styles.action, styles.actionRight]}>
        <Text style={styles.actionText}>{rightLabel}</Text>
      </View>
      <View style={[styles.action, styles.actionLeft]}>
        <Text style={[styles.actionText, styles.actionTextLeft]}>{leftLabel}</Text>
      </View>
      <Animated.View style={[styles.row, { transform: [{ translateX: tx }] }]} {...pan.panHandlers}>
        <Pressable style={styles.rowInner} onPress={onPress}>
          <View style={styles.rowText}>
            <Text style={styles.word}>{word}</Text>
            {ipa ? <Text style={styles.muted}>{ipa}</Text> : null}
            {note ? <Text style={styles.note}>{note}</Text> : null}
          </View>
          <Text style={styles.translation}>{translation || '→'}</Text>
        </Pressable>
      </Animated.View>
    </View>
  );
}

const makeStyles = () => StyleSheet.create({
  wrap: { borderTopColor: colors.line, borderTopWidth: 1, overflow: 'hidden' },
  action: {
    alignItems: 'center',
    bottom: 0,
    justifyContent: 'center',
    paddingHorizontal: gap.medium,
    position: 'absolute',
    top: 0,
  },
  actionLeft: { backgroundColor: colors.danger, right: 0 },
  actionRight: { backgroundColor: colors.accentSoft, left: 0 },
  actionText: { color: colors.accent, fontSize: font.caption, fontWeight: '800', letterSpacing: 1 },
  actionTextLeft: { color: colors.onAccent },
  row: { backgroundColor: colors.card },
  rowInner: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: gap.small,
    justifyContent: 'space-between',
    paddingVertical: 12,
  },
  rowText: { flexShrink: 1 },
  word: { color: colors.text, fontSize: font.body, fontWeight: '600' },
  translation: { color: colors.accent, fontSize: font.caption, flexShrink: 1, textAlign: 'right' },
  muted: { color: colors.muted, fontSize: font.caption, lineHeight: 20, marginTop: 4 },
  note: { color: colors.accent, fontSize: font.caption, lineHeight: 20, marginTop: 2 },
});
