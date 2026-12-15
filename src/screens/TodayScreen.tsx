import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { Text } from '../i18n/T';
import { SafeAreaView } from 'react-native-safe-area-context';

import { MenuCard } from '../components/LearnMenu';
import { useAuth } from '../auth/AuthContext';
import { contentSetWords, contentSets, practiceTasks, wordOfDay } from '../api/client';
import { useLanguage } from '../i18n/LanguageContext';
import type { RootStack, RootTabs } from '../navigation/types';
import { colors, gap, type as font, useSkinStyles } from '../theme';

type Nav = NativeStackNavigationProp<RootStack> & BottomTabNavigationProp<RootTabs>;
type TodayTarget = 'language' | 'word' | 'warehouse' | 'task' | 'activity';

const TODAY_MENU: Array<{
  id: TodayTarget;
  icon: string;
  label: string;
  hint: string;
}> = [
  {
    id: 'language',
    icon: '🏳️',
    label: 'Язык обучения и интерфейс',
    hint: 'Выберите флагом язык в работе и язык интерфейса.',
  },
  {
    id: 'word',
    icon: '🎯',
    label: 'Слово для изучения',
    hint: 'Карточка дня: перевод, примеры, произношение и проверка чтения.',
  },
  {
    id: 'warehouse',
    icon: '🗄️',
    label: 'Слова для отработки на складе',
    hint: 'Качественные повторения и подсказка, сколько осталось до цели.',
  },
  {
    id: 'task',
    icon: '📥',
    label: 'Задание преподавателя',
    hint: 'Сразу в корзину заданий: назначенное, своё и созданное ученикам.',
  },
  {
    id: 'activity',
    icon: '🟩',
    label: 'Календарь активности',
    hint: 'Тепловая карта по дням, как в сервисе: слова, чтение и синхронизированные тесты.',
  },
];

/** Главная — только пункты меню, каждый ведёт в свой раздел. */
export function TodayScreen() {
  const styles = useSkinStyles(makeStyles);
  const { pilot } = useAuth();
  const { learningLanguage, learnOptions } = useLanguage();
  const sections = learnOptions.find((option) => option.code === learningLanguage)?.available_sections;
  const navigation = useNavigation<Nav>();
  const [dailyWord, setDailyWord] = useState<string | null>(null);
  const [taskCount, setTaskCount] = useState<number | null>(null);

  useEffect(() => {
    let alive = true;
    /** Для языков плагина слово дня берём из первого реального частотного набора. */
    const load = learningLanguage && learningLanguage !== 'en'
      ? contentSets(learningLanguage)
          .then(async (sets) => {
            if (!sets.length) return null;
            return contentSetWords(learningLanguage, sets[0].id, { limit: 1 });
          })
          .then((data) => ({ word: data?.items?.[0]?.word ?? '' }))
      : wordOfDay();
    void load
      .then((data) => { if (alive) setDailyWord(data.word || null); })
      .catch(() => { if (alive) setDailyWord(null); });
    return () => { alive = false; };
  }, [learningLanguage]);

  /** Корзина заданий обновляется и после возвращения из «Плана». */
  useFocusEffect(
    useCallback(() => {
      let alive = true;
      void practiceTasks()
        .then((data) => { if (alive) setTaskCount(data.tasks?.length ?? 0); })
        .catch(() => { if (alive) setTaskCount(null); });
      return () => { alive = false; };
    }, []),
  );

  const open = (target: TodayTarget) => {
    switch (target) {
      case 'language':
        navigation.navigate('LanguageSetup');
        break;
      case 'word':
        navigation.navigate('Scanner', dailyWord ? { word: dailyWord } : {});
        break;
      case 'warehouse':
        navigation.navigate('Warehouse');
        break;
      case 'task':
        navigation.navigate('Plan');
        break;
      case 'activity':
        navigation.navigate('Activity');
        break;
    }
  };

  const date = new Date().toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.date}>{date}</Text>
        <Text style={styles.title}>Сегодня</Text>
        <Text style={styles.greeting}>
          Привет, {pilot?.display_name || pilot?.callsign || 'пилот'}!
        </Text>

        {TODAY_MENU.filter((item) => {
          if (item.id === 'warehouse' && sections && !sections.includes('warehouse')) return false;
          return true;
        }).map((item) => {
          const hint = item.id === 'word' && dailyWord
            ? `Сегодня: ${dailyWord}. ${item.hint}`
            : item.id === 'task' && taskCount !== null
              ? `В корзине ${taskCount} заданий. ${item.hint}`
              : item.hint;
          return (
            <MenuCard
              key={item.id}
              icon={item.icon}
              label={item.label}
              hint={hint}
              onPress={() => open(item.id)}
            />
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = () => StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: gap.large, paddingBottom: 40 },
  date: { color: colors.accent, fontSize: font.caption, letterSpacing: 1 },
  title: { color: colors.text, fontSize: font.title, fontWeight: '700', marginTop: 4 },
  greeting: { color: colors.muted, fontSize: font.body, marginTop: 6, marginBottom: gap.large },
});
