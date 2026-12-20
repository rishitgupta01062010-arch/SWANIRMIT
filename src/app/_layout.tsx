import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { AppProvider } from '@/context/app-context';

export default function RootLayout() {
  return (
    <AppProvider>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, animation: 'fade' }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="questionnaire" />
        <Stack.Screen name="results" />
        <Stack.Screen name="preparations" />
        <Stack.Screen name="recipe/[id]" />
        <Stack.Screen name="ingredients" />
        <Stack.Screen name="ingredient/[id]" />
        <Stack.Screen name="demo" />
      </Stack>
    </AppProvider>
  );
}
