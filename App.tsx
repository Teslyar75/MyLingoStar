import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';

import { AuthProvider, useAuth } from './src/auth/AuthContext';
import { BookReaderScreen } from './src/screens/BookReaderScreen';
import { BooksScreen } from './src/screens/BooksScreen';
import type { RootStack, RootTabs } from './src/navigation/types';
import { GrammarLessonScreen } from './src/screens/GrammarLessonScreen';
import { GrammarScreen } from './src/screens/GrammarScreen';
import { LearnScreen } from './src/screens/LearnScreen';
import { LoginScreen } from './src/screens/LoginScreen';
import { PlaceholderScreen } from './src/screens/PlaceholderScreen';
import { PlanScreen } from './src/screens/PlanScreen';
import { ProfileScreen } from './src/screens/ProfileScreen';
import { ScannerScreen } from './src/screens/ScannerScreen';
import { TaskDetailScreen } from './src/screens/TaskDetailScreen';
import { TaskEditorScreen } from './src/screens/TaskEditorScreen';
import { TodayScreen } from './src/screens/TodayScreen';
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
        options={{ title: 'Цитаты', tabBarIcon: () => <TabIcon glyph="💬" /> }}
      >
        {() => (
          <PlaceholderScreen
            title="Цитаты дня"
            lead="Ежедневная цитата на языке с переводом, заметками и шарингом."
            items={[
              'цитата дня и краткое пояснение на родном языке',
              'личные заметки к цитате',
              'отправка цитаты в мессенджер',
            ]}
          />
        )}
      </Tab.Screen>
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
      <Stack.Screen name="Books" component={BooksScreen} options={{ title: 'Свои книги' }} />
      <Stack.Screen name="BookReader" component={BookReaderScreen} options={{ title: 'Чтение' }} />
      <Stack.Screen name="Grammar" component={GrammarScreen} options={{ title: 'Грамматика' }} />
      <Stack.Screen name="GrammarLesson" component={GrammarLessonScreen} options={{ title: 'Урок Мёрфи' }} />
      <Stack.Screen name="TaskDetail" component={TaskDetailScreen} options={{ title: 'Задание' }} />
      <Stack.Screen name="TaskEditor" component={TaskEditorScreen} options={{ title: 'Конструктор заданий' }} />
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
