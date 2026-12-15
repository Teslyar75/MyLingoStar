/** Ряд скинов — все семь, как в ряду скинов на десктопе.
 *
 * Тап сразу перекрашивает всё приложение; выбор сохраняется на телефоне. */
import { Pressable, StyleSheet, Text as NativeText, View } from 'react-native';

import { Text } from '../i18n/T';
import { colors, gap, useSkin, useSkinStyles } from '../theme';
import { SKINS } from '../theme/skins';

export function SkinPicker() {
  const styles = useSkinStyles(makeStyles);
  const { skin, setSkinId } = useSkin();
  return (
    <View style={styles.row}>
      {SKINS.map((item) => {
        const active = item.id === skin.id;
        return (
          <Pressable
            key={item.id}
            onPress={() => setSkinId(item.id)}
            accessibilityRole="radio"
            accessibilityState={{ selected: active }}
            accessibilityLabel={item.name}
            style={[
              styles.chip,
              {
                backgroundColor: item.colors.bg,
                borderColor: item.colors.line,
                borderWidth: item.borderWidth,
                borderRadius: item.radius.button,
              },
              active && { boxShadow: `0 0 0 2px ${item.colors.accent}` },
            ]}
          >
            <NativeText style={styles.glyph}>{item.glyph}</NativeText>
            <NativeText
              numberOfLines={1}
              style={[styles.name, { color: active ? item.colors.text : item.colors.muted }]}
            >
              {item.name}
            </NativeText>
          </Pressable>
        );
      })}
    </View>
  );
}

export function SkinSection({ hint }: { hint?: string }) {
  const styles = useSkinStyles(makeStyles);
  return (
    <View>
      <Text style={styles.label}>Оформление</Text>
      <SkinPicker />
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

const makeStyles = () => StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: gap.small },
  chip: {
    flexGrow: 1,
    minWidth: 76,
    paddingVertical: 10,
    paddingHorizontal: 4,
    alignItems: 'center',
  },
  glyph: { fontSize: 22 },
  name: { fontSize: 11, marginTop: 4 },
  label: {
    color: colors.muted,
    fontSize: 12,
    letterSpacing: 2,
    textTransform: 'uppercase',
    marginBottom: gap.small,
  },
  hint: { color: colors.muted, fontSize: 13, lineHeight: 19, marginTop: gap.small },
});
