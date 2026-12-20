import { Tabs } from 'expo-router';
import { StyleSheet, Text } from 'react-native';
import { font, palette } from '@/constants/design';

const icons: Record<string, string> = { home: '⌂', inventory: '▦', history: '◷', profile: 'ⓘ' };

export default function MainTabs() {
  return (
    <Tabs
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: palette.forest,
        tabBarInactiveTintColor: palette.textSoft,
        tabBarStyle: styles.bar,
        tabBarLabelStyle: styles.label,
        tabBarIcon: ({ color }) => <Text style={[styles.icon, { color }]}>{icons[route.name] ?? '•'}</Text>,
      })}
    >
      <Tabs.Screen name="home" options={{ title: 'Home' }} />
      <Tabs.Screen name="inventory" options={{ title: 'Kitchen' }} />
      <Tabs.Screen name="history" options={{ title: 'History' }} />
      <Tabs.Screen name="profile" options={{ title: 'About' }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  bar: { height: 72, paddingTop: 7, borderTopColor: '#E2E7DE', backgroundColor: '#FEFDF9' },
  label: { fontFamily: font, fontSize: 11, fontWeight: '700' },
  icon: { fontSize: 23, lineHeight: 24, fontWeight: '600' },
});
