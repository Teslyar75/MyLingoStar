import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { NavigationContainer } from '@react-navigation/native';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';

import { AuthProvider, useAuth } from './src/auth/AuthContext';
import type { RootTabs } from './src/navigation/types';
import { LearnScreen } from './src/screens/LearnScreen';
import { LoginScreen } from './src/screens/LoginScreen';
import { PlaceholderScreen } from './src/screens/PlaceholderScreen';
import { ProfileScreen } from './src/screens/ProfileScreen';
import { TodayScreen } from './src/screens/TodayScreen';
import { colors } from './src/theme';

const Tab = createBottomTabNavigator<RootTabs>();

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
      <Tab.Screen
        name="Plan"
        options={{ title: 'План', tabBarIcon: () => <TabIcon glyph="📅" /> }}
      >
        {() => (
          <PlaceholderScreen
            title="Мой план"
            lead="Свои задания и дедлайны преподавателя в одном списке."
            items={[
              'конструктор заданий без класса',
              'назначение заданий ученикам класса',
              'напоминания о сроках в мессенджере',
            ]}
          />
        )}
      </Tab.Screen>
      <Tab.Screen name="Profile" component={ProfileScreen} options={{ title: 'Профиль', tabBarIcon: () => <TabIcon glyph="👤" /> }} />
    </Tab.Navigator>
  );
}

function TabIcon({ glyph }: { glyph: string }) {
  return <Text style={styles.tabIcon}>{glyph}</Text>;
}

function Root() {
  const { ready, pilot } = useAuth();
  if (!ready) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={colors.accent} />
      </View>
    );
  }
  return pilot ? <MainTabs /> : <LoginScreen />;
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
