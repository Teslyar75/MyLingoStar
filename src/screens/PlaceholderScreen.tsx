import { ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../i18n/T';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, gap, type as font, useSkinStyles } from '../theme';

type Props = {
  title: string;
  lead: string;
  items: string[];
};

/** Экран-заготовка: честно показывает план, а не выдуманные данные. */
export function PlaceholderScreen({ title, lead, items }: Props) {
  const styles = useSkinStyles(makeStyles);
  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.lead}>{lead}</Text>
        {items.map((item) => (
          <View key={item} style={styles.row}>
            <Text style={styles.dot}>•</Text>
            <Text style={styles.item}>{item}</Text>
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
  row: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: gap.medium },
  dot: { color: colors.accent, fontSize: font.heading, marginRight: 10 },
  item: { flex: 1, color: colors.text, fontSize: font.body, lineHeight: 24 },
});
