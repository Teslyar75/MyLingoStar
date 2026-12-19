import { Pressable, StyleSheet, View } from 'react-native';
import { useLanguage } from '../i18n/LanguageContext';
import { Text } from '../i18n/T';

import { colors, shape, gap, type as font, useSkinStyles } from '../theme';

/** Одинаковый набор пунктов на «Сегодня» и в «Учить». */
export type LearnMenuTarget =
  | { screen: 'Scanner'; params: { word?: string } }
  | { screen: 'Warehouse' }
  | { screen: 'Books' }
  | { screen: 'Grammar' }
  | { screen: 'Verbs' }
  | { screen: 'PhrasalVerbs' }
  | { screen: 'WordFormation' }
  | { screen: 'Sets'; params: { mode: 'cefr' | 'frequency' } };

export const LEARN_MENU: Array<{
  id: string;
  icon: string;
  label: string;
  hint: string;
  target: LearnMenuTarget;
}> = [
  {
    id: 'search',
    icon: '🔍',
    label: 'Найти слово',
    hint: 'Карточка слова: перевод, примеры, произношение и озвучка.',
    target: { screen: 'Scanner', params: {} },
  },
  {
    id: 'warehouse',
    icon: '🗄️',
    label: 'Склад слов',
    hint: 'Качественные повторения, цель 5/10/15/20 и подсказка по удержанию.',
    target: { screen: 'Warehouse' },
  },
  {
    id: 'books',
    icon: '📖',
    label: 'Книги',
    hint: 'Свои книги и свободный каталог — читайте, слушайте и проверяйте чтение.',
    target: { screen: 'Books' },
  },
  {
    id: 'grammar',
    icon: '✍️',
    label: 'Грамматика',
    hint: 'Уроки с теорией, таблицами и упражнениями.',
    target: { screen: 'Grammar' },
  },
  {
    id: 'verbs',
    icon: '🔧',
    label: 'Склонение глаголов',
    hint: '12 времён с примерами и проверкой произношения каждой формы.',
    target: { screen: 'Verbs' },
  },
  {
    id: 'phrasal',
    icon: '🔗',
    label: 'Фразовые глаголы',
    hint: '20 базовых глаголов, 152 связки с CEFR, примерами и озвучкой.',
    target: { screen: 'PhrasalVerbs' },
  },
  {
    id: 'word_formation',
    icon: '🧩',
    label: 'Словообразование',
    hint: 'Префиксы, суффиксы, конверсия, сложные слова и семейства слов.',
    target: { screen: 'WordFormation' },
  },
  {
    id: 'cefr',
    icon: '🎓',
    label: 'Наборы слов A1 — C2',
    hint: 'Восемь уровней: каждый следующий открывается на 80% предыдущего.',
    target: { screen: 'Sets', params: { mode: 'cefr' } },
  },
  {
    id: 'frequency',
    icon: '🔤',
    label: 'Другие наборы слов',
    hint: 'Частотные наборы: от тысячи самых нужных слов до dev-interview.',
    target: { screen: 'Sets', params: { mode: 'frequency' } },
  },
];

export function MenuCard({
  icon,
  label,
  hint,
  onPress,
}: {
  icon: string;
  label: string;
  hint: string;
  onPress: () => void;
}) {
  const styles = useSkinStyles(makeStyles);
  return (
    <Pressable style={styles.item} onPress={onPress}>
      <Text style={styles.icon}>{icon}</Text>
      <View style={styles.itemText}>
        <Text style={styles.itemTitle}>{label}</Text>
        <Text style={styles.hint}>{hint}</Text>
      </View>
      <Text style={styles.arrow}>→</Text>
    </Pressable>
  );
}

/** Разделы, которых у плагина нет, скрываются по данным сервера. */
const REQUIRED_SECTION: Record<string, string> = {
  search: 'words',
  warehouse: 'warehouse',
  books: 'books',
  grammar: 'grammar',
  verbs: 'verbs',
  phrasal: 'phrasal',
  word_formation: 'word_formation',
  cefr: 'cefr',
  frequency: 'frequency',
};

export function LearnMenu({
  onOpen,
  sections,
}: {
  onOpen: (target: LearnMenuTarget) => void;
  sections?: string[] | null;
}) {
  const { t } = useLanguage();
  const plugin = !!sections && !sections.includes('warehouse');
  const pluginHint: Record<string, string> = {
    grammar: 'Уроки с теорией, таблицами и упражнениями.',
    cefr: 'Уровни от A1 до C2. Слова приходят из плагина выбранного языка.',
    frequency: 'Частотные наборы выбранного языка. Слова приходят из плагина.',
    phrasal: 'Фразовые глаголы доступны только для английского.',
  };
  const visible = LEARN_MENU.filter((item) => {
    const required = REQUIRED_SECTION[item.id];
    if (item.id === 'phrasal') {
      // Фразовые глаголы доступны, когда есть phrasal или verbs.
      return !sections || sections.includes('phrasal') || sections.includes('verbs');
    }
    if (item.id === 'word_formation') {
      // Словообразование — рядом с глаголами/фразовыми; показываем при word_formation/verbs или без ограничений.
      return !sections || sections.includes('word_formation') || sections.includes('verbs') || sections.includes('phrasal');
    }
    return !required || !sections || sections.includes(required);
  });
  return (
    <>
      {visible.map((item) => (
        <MenuCard
          key={item.id}
          icon={item.icon}
          label={item.label}
          hint={plugin && pluginHint[item.id] ? t(pluginHint[item.id]) : item.hint}
          onPress={() => onOpen(item.target)}
        />
      ))}
    </>
  );
}

const makeStyles = () => StyleSheet.create({
  item: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderRadius: shape.card,
    borderWidth: shape.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: gap.medium,
    marginBottom: gap.medium,
    paddingHorizontal: gap.medium,
    paddingVertical: 16,
  },
  icon: { fontSize: 26 },
  itemText: { flex: 1, flexShrink: 1 },
  itemTitle: { color: colors.text, fontSize: font.heading, fontWeight: '700' },
  hint: { color: colors.muted, fontSize: font.caption, lineHeight: 20, marginTop: 4 },
  arrow: { color: colors.accent, fontSize: font.heading, fontWeight: '700' },
});
