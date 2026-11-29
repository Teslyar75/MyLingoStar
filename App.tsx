import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';

import { AuthProvider, useAuth } from './src/auth/AuthContext';
import { ActivityScreen } from './src/screens/ActivityScreen';
import { BookReaderScreen } from './src/screens/BookReaderScreen';
import { BooksScreen } from './src/screens/BooksScreen';
import { FreeBooksScreen } from './src/screens/FreeBooksScreen';
import type { RootStack, RootTabs } from './src/navigation/types';
import { GrammarLessonScreen } from './src/screens/GrammarLessonScreen';
import { GrammarScreen } from './src/screens/GrammarScreen';
import { LearnScreen } from './src/screens/LearnScreen';
import { LoginScreen } from './src/screens/LoginScreen';
import { PlaceholderScreen } from './src/screens/PlaceholderScreen';
import { PlanScreen } from './src/screens/PlanScreen';
import { ProfileScreen } from './src/screens/ProfileScreen';
import { QuotesScreen } from './src/screens/QuotesScreen';
import { ScannerScreen } from './src/screens/ScannerScreen';
import { SetsScreen } from './src/screens/SetsScreen';
import { TaskDetailScreen } from './src/screens/TaskDetailScreen';
import { TaskEditorScreen } from './src/screens/TaskEditorScreen';
import { TeacherGroupScreen } from './src/screens/TeacherGroupScreen';
import { TeacherHomeScreen } from './src/screens/TeacherHomeScreen';
import { TeacherProgressScreen } from './src/screens/TeacherProgressScreen';
import { TodayScreen } from './src/screens/TodayScreen';
import { VerbDetailScreen } from './src/screens/VerbDetailScreen';
import { VerbScreen } from './src/screens/VerbScreen';
import { WarehouseScreen } from './src/screens/WarehouseScreen';
import { colors } from './src/theme';

const Tab = createBottomTabNavigator<RootTabs>();
const Stack = createNativeStackNavigator<RootStack>();

function MainTabs() {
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
      <Tab.Screen name="Today" component={TodayScreen} options={{ title: 'Сегодня', tabBarIcon: () => <TabIcon glyph="☀️" /> }} />
      <Tab.Screen name="Learn" component={LearnScreen} options={{ title: 'Учить', tabBarIcon: () => <TabIcon glyph="📚" /> }} />
      <Tab.Screen
        name="Quotes"
        component={QuotesScreen}
        options={{ title: 'Цитаты', tabBarIcon: () => <TabIcon glyph="💬" /> }}
      />
      <Tab.Screen name="Plan" component={PlanScreen} options={{ title: 'План', tabBarIcon: () => <TabIcon glyph="📅" /> }} />
      <Tab.Screen name="Profile" component={ProfileScreen} options={{ title: 'Профиль', tabBarIcon: () => <TabIcon glyph="👤" /> }} />
    </Tab.Navigator>
  );
}

function TabIcon({ glyph }: { glyph: string }) {
  return <Text style={styles.tabIcon}>{glyph}</Text>;
}

const screenOptions = {
  contentStyle: { backgroundColor: colors.bg },
  headerStyle: { backgroundColor: colors.card },
  headerTintColor: colors.text,
  headerTitleStyle: { fontWeight: '600' as const },
};

function Root() {
  const { ready, pilot } = useAuth();
  if (!ready) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={colors.accent} />
      </View>
    );
  }
  if (!pilot) return <LoginScreen />;
  return (
    <Stack.Navigator screenOptions={screenOptions}>
      <Stack.Screen name="Tabs" component={MainTabs} options={{ headerShown: false }} />
      <Stack.Screen name="Scanner" component={ScannerScreen} options={{ title: 'Сканер' }} />
      <Stack.Screen name="Warehouse" component={WarehouseScreen} options={{ title: 'Склад' }} />
      <Stack.Screen name="Activity" component={ActivityScreen} options={{ title: 'Активность' }} />
      <Stack.Screen name="Sets" component={SetsScreen} options={{ title: 'Наборы слов' }} />
      <Stack.Screen name="Verbs" component={VerbScreen} options={{ title: 'Склонение глаголов' }} />
      <Stack.Screen name="VerbDetail" component={VerbDetailScreen} options={{ title: 'Глагол' }} />
      <Stack.Screen name="Books" component={BooksScreen} options={{ title: 'Книги' }} />
      <Stack.Screen name="FreeBooks" component={FreeBooksScreen} options={{ title: 'Свободные книги' }} />
      <Stack.Screen name="BookReader" component={BookReaderScreen} options={{ title: 'Чтение' }} />
      <Stack.Screen name="Grammar" component={GrammarScreen} options={{ title: 'Грамматика' }} />
      <Stack.Screen name="GrammarLesson" component={GrammarLessonScreen} options={{ title: 'Урок Мёрфи' }} />
      <Stack.Screen name="TaskDetail" component={TaskDetailScreen} options={{ title: 'Задание' }} />
      <Stack.Screen name="TaskEditor" component={TaskEditorScreen} options={{ title: 'Конструктор заданий' }} />
      <Stack.Screen name="TeacherHome" component={TeacherHomeScreen} options={{ title: 'Режим преподавателя' }} />
      <Stack.Screen name="TeacherGroup" component={TeacherGroupScreen} options={{ title: 'Группа' }} />
      <Stack.Screen name="TeacherProgress" component={TeacherProgressScreen} options={{ title: 'Прогресс учеников' }} />
    </Stack.Navigator>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <NavigationContainer>
          <Root />
        </NavigationContainer>
        <StatusBar style="light" />
      </AuthProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
  tabIcon: { fontSize: 20 },
});
