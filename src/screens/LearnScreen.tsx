import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ScrollView, StyleSheet } from 'react-native';
import { Text } from '../i18n/T';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LearnMenu, type LearnMenuTarget } from '../components/LearnMenu';
import { useLanguage } from '../i18n/LanguageContext';
import type { RootStack } from '../navigation/types';
import { colors, gap, type as font, useSkinStyles } from '../theme';

type Nav = NativeStackNavigationProp<RootStack, 'Tabs'>;

/** Учить — точка входа в шесть разделов; весь контент живёт за экранами. */
export function LearnScreen() {
  const styles = useSkinStyles(makeStyles);
  const navigation = useNavigation<Nav>();
  const { learningLanguage, learnOptions } = useLanguage();
  const sections = learnOptions.find((option) => option.code === learningLanguage)?.available_sections;

  const open = (target: LearnMenuTarget) => {
    switch (target.screen) {
      case 'Scanner':
        navigation.navigate('Scanner', target.params);
        break;
      case 'Warehouse':
        navigation.navigate('Warehouse');
        break;
      case 'Books':
        navigation.navigate('Books');
        break;
      case 'Grammar':
        navigation.navigate('Grammar');
        break;
      case 'Verbs':
        navigation.navigate('Verbs');
        break;
      case 'PhrasalVerbs':
        navigation.navigate('PhrasalVerbs');
        break;
      case 'WordFormation':
        navigation.navigate('WordFormation');
        break;
      case 'Sets':
        navigation.navigate('Sets', target.params);
        break;
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Учить</Text>
        <Text style={styles.lead}>
          Выберите раздел. Слова, уровни и книги приходят из общего аккаунта.
        </Text>
        <LearnMenu onOpen={open} sections={sections} />
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = () => StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: gap.large, paddingBottom: 40 },
  title: { color: colors.text, fontSize: font.title, fontWeight: '700' },
  lead: { color: colors.muted, fontSize: font.body, lineHeight: 24, marginTop: 6, marginBottom: gap.large },
});
