import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';

import { AuthProvider, useAuth } from './src/auth/AuthContext';
import { LanguageProvider, useLanguage } from './src/i18n/LanguageContext';
import { ActivityScreen } from './src/screens/ActivityScreen';
import { BookReaderScreen } from './src/screens/BookReaderScreen';
import { BooksScreen } from './src/screens/BooksScreen';
import { FreeBooksScreen } from './src/screens/FreeBooksScreen';
import type { RootStack, RootTabs } from './src/navigation/types';
import { GrammarLessonScreen } from './src/screens/GrammarLessonScreen';
import { GrammarScreen } from './src/screens/GrammarScreen';
import { LearnScreen } from './src/screens/LearnScreen';
import { LanguageSetupScreen } from './src/screens/LanguageSetupScreen';
import { LoginScreen } from './src/screens/LoginScreen';
import { PlaceholderScreen } from './src/screens/PlaceholderScreen';
import { PlanScreen } from './src/screens/PlanScreen';
import { ProfileScreen } from './src/screens/ProfileScreen';
import { QuotesScreen } from './src/screens/QuotesScreen';
import { ScannerScreen } from './src/screens/ScannerScreen';
import { SetWordsScreen } from './src/screens/SetWordsScreen';
import { SetsScreen } from './src/screens/SetsScreen';
import { TaskDetailScreen } from './src/screens/TaskDetailScreen';
import { TaskEditorScreen } from './src/screens/TaskEditorScreen';
import { TeacherCoverageScreen } from './src/screens/TeacherCoverageScreen';
import { TeacherGroupScreen } from './src/screens/TeacherGroupScreen';
import { TeacherHomeScreen } from './src/screens/TeacherHomeScreen';
import { TeacherProgressScreen } from './src/screens/TeacherProgressScreen';
import { TodayScreen } from './src/screens/TodayScreen';
import { VerbDetailScreen } from './src/screens/VerbDetailScreen';
import { VerbScreen } from './src/screens/VerbScreen';
import { PhrasalVerbsScreen } from './src/screens/PhrasalVerbsScreen';
import { WordFormationScreen } from './src/screens/WordFormationScreen';
import { WarehouseScreen } from './src/screens/WarehouseScreen';
import { colors, useSkin } from './src/theme';
import { SkinProvider } from './src/theme/SkinContext';

const Tab = createBottomTabNavigator<RootTabs>();
const Stack = createNativeStackNavigator<RootStack>();

function MainTabs() {
  const { t } = useLanguage();
  /** Скин читается здесь, чтобы вкладки перекрашивались сразу после выбора. */
  useSkin();
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.line },
        tabBarLabelStyle: { fontSize: 13, fontWeight: '600' },
      }}
    >
      <Tab.Screen name="Today" component={TodayScreen} options={{ title: t('Сегодня'), tabBarIcon: () => <TabIcon glyph="☀️" /> }} />
      <Tab.Screen name="Learn" component={LearnScreen} options={{ title: t('Учить'), tabBarIcon: () => <TabIcon glyph="📚" /> }} />
      <Tab.Screen
        name="Quotes"
        component={QuotesScreen}
        options={{ title: t('Цитаты'), tabBarIcon: () => <TabIcon glyph="💬" /> }}
      />
      <Tab.Screen name="Plan" component={PlanScreen} options={{ title: t('План'), tabBarIcon: () => <TabIcon glyph="📅" /> }} />
      <Tab.Screen name="Profile" component={ProfileScreen} options={{ title: t('Профиль'), tabBarIcon: () => <TabIcon glyph="👤" /> }} />
    </Tab.Navigator>
  );
}

function TabIcon({ glyph }: { glyph: string }) {
  return <Text style={styles.tabIcon}>{glyph}</Text>;
}

const styles = StyleSheet.create({
  loading: { flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
  tabIcon: { fontSize: 20 },
});

function Root() {
  const { ready, pilot } = useAuth();
  const { ready: languageReady, needsSetup, t, learningLanguage } = useLanguage();
  /** Шапки экранов собираются из цветов текущего скина. */
  const { skin } = useSkin();
  const screenOptions = {
    contentStyle: { backgroundColor: colors.bg },
    headerStyle: { backgroundColor: colors.card },
    headerTintColor: colors.text,
    headerTitleStyle: { fontWeight: '600' as const },
  };
  if (!ready || !languageReady) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={colors.accent} />
      </View>
    );
  }
  if (!pilot) return <LoginScreen />;
  /** Язык не выбран — приложение открывается только в настройке выбора. */
  if (needsSetup) return <LanguageSetupScreen />;
  return (
    <Stack.Navigator screenOptions={screenOptions}>
      <Stack.Screen name="Tabs" component={MainTabs} options={{ headerShown: false }} />
      <Stack.Screen name="LanguageSetup" component={LanguageSetupScreen} options={{ title: t('Язык обучения и интерфейса') }} />
      <Stack.Screen name="Scanner" component={ScannerScreen} options={{ title: t('Сканер') }} />
      <Stack.Screen name="Warehouse" component={WarehouseScreen} options={{ title: t('Склад') }} />
      <Stack.Screen name="Activity" component={ActivityScreen} options={{ title: t('Активность') }} />
      <Stack.Screen name="Sets" component={SetsScreen} options={{ title: t('Наборы слов') }} />
      <Stack.Screen name="SetWords" component={SetWordsScreen} options={{ title: t('Слова набора') }} />
      <Stack.Screen name="Verbs" component={VerbScreen} options={{ title: t('Склонение глаголов') }} />
      <Stack.Screen name="VerbDetail" component={VerbDetailScreen} options={{ title: t('Глагол') }} />
      <Stack.Screen name="PhrasalVerbs" component={PhrasalVerbsScreen} options={{ title: t('Фразовые глаголы') }} />
      <Stack.Screen name="WordFormation" component={WordFormationScreen} options={{ title: t('Словообразование') }} />
      <Stack.Screen name="Books" component={BooksScreen} options={{ title: t('Книги') }} />
      <Stack.Screen name="FreeBooks" component={FreeBooksScreen} options={{ title: t('Свободные книги') }} />
      <Stack.Screen name="BookReader" component={BookReaderScreen} options={{ title: t('Чтение') }} />
      <Stack.Screen name="Grammar" component={GrammarScreen} options={{ title: t('Грамматика') }} />
      <Stack.Screen
        name="GrammarLesson"
        component={GrammarLessonScreen}
        options={{
          title: t(
            learningLanguage && learningLanguage !== 'en'
              ? 'Грамматика языка'
              : 'Грамматика',
          ),
        }}
      />
      <Stack.Screen name="TaskDetail" component={TaskDetailScreen} options={{ title: t('Задание') }} />
      <Stack.Screen name="TaskEditor" component={TaskEditorScreen} options={{ title: t('Конструктор заданий') }} />
      <Stack.Screen name="TeacherHome" component={TeacherHomeScreen} options={{ title: t('Режим преподавателя') }} />
      <Stack.Screen name="TeacherGroup" component={TeacherGroupScreen} options={{ title: t('Группа') }} />
      <Stack.Screen name="TeacherProgress" component={TeacherProgressScreen} options={{ title: t('Прогресс учеников') }} />
      <Stack.Screen name="TeacherCoverage" component={TeacherCoverageScreen} options={{ title: t('Покрытие курса') }} />
    </Stack.Navigator>
  );
}

/** Светлым скинам нужна тёмная системная строка. */
function AppStatusBar() {
  const { skin } = useSkin();
  return <StatusBar style={skin.tone === 'light' ? 'dark' : 'light'} />;
}

export default function App() {
  return (
    <SafeAreaProvider>
      <SkinProvider>
        <AuthProvider>
          <LanguageProvider>
            <NavigationContainer>
              <Root />
            </NavigationContainer>
          </LanguageProvider>
        </AuthProvider>
        <AppStatusBar />
      </SkinProvider>
    </SafeAreaProvider>
  );
}
