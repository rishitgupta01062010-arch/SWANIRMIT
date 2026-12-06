import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, Text, TextInput, View } from 'react-native';

import { AppLogo, BackButton, Card, PrimaryButton, SafetyNote, Screen } from '@/components/app-ui';
import { font, palette, radius } from '@/constants/design';
import { useApp } from '@/context/app-context';

export default function DemoAuthScreen() {
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const { signIn } = useApp();
  const [name, setName] = useState('Aarav');
  const [email, setEmail] = useState('aarav@example.com');
  const [error, setError] = useState('');
  const isLogin = mode === 'login';
  const continueDemo = async () => {
    if (!name.trim() || !email.trim() || !email.includes('@')) { setError('Please enter a display name and an email-shaped value for this demo.'); return; }
    await signIn({ name: name.trim(), email: email.trim() });
    router.replace('/home');
  };
  return <KeyboardAvoidingView style={styles.flex} behavior={Platform.select({ ios: 'padding', default: undefined })}><Screen contentStyle={styles.content}>
    <BackButton onPress={() => router.back()} /><AppLogo compact />
    <View style={styles.heading}><Text style={styles.title}>{isLogin ? 'Welcome back' : 'A calmer start'}</Text><Text style={styles.copy}>{isLogin ? 'Use any display details to enter the local demo.' : 'Set up a local demo profile in a moment.'}</Text></View>
    <Card style={styles.form}><View style={styles.demoLabel}><Text style={styles.demoLabelText}>LOCAL DEMO ONLY</Text></View><Text style={styles.formCopy}>This is not production authentication. We do not ask for or store a password.</Text>
      <View style={styles.field}><Text style={styles.label}>Your name</Text><TextInput value={name} onChangeText={setName} placeholder="e.g. Aarav" placeholderTextColor={palette.textSoft} autoCapitalize="words" style={styles.input} /></View>
      <View style={styles.field}><Text style={styles.label}>Email for display</Text><TextInput value={email} onChangeText={setEmail} placeholder="you@example.com" placeholderTextColor={palette.textSoft} keyboardType="email-address" autoCapitalize="none" style={styles.input} /></View>
      {error ? <Text style={styles.error}>{error}</Text> : null}<PrimaryButton label={isLogin ? 'Enter demo' : 'Create demo profile'} onPress={continueDemo} />
    </Card>
    <SafetyNote>This app provides general wellness education. It cannot diagnose symptoms, assess emergencies, or replace a qualified clinician.</SafetyNote>
  </Screen></KeyboardAvoidingView>;
}

const styles = StyleSheet.create({ flex: { flex: 1, backgroundColor: palette.background }, content: { gap: 22 }, heading: { gap: 8 }, title: { color: palette.forestDark, fontFamily: font, fontWeight: '800', fontSize: 34, letterSpacing: -0.8 }, copy: { color: palette.textMuted, fontFamily: font, fontSize: 16, lineHeight: 23 }, form: { gap: 17 }, demoLabel: { alignSelf: 'flex-start', backgroundColor: palette.amberSoft, paddingHorizontal: 9, paddingVertical: 5, borderRadius: radius.pill }, demoLabelText: { color: palette.amber, fontSize: 10, letterSpacing: 0.8, fontWeight: '800', fontFamily: font }, formCopy: { color: palette.textMuted, fontSize: 13, lineHeight: 19, fontFamily: font }, field: { gap: 7 }, label: { color: palette.text, fontSize: 13, fontFamily: font, fontWeight: '700' }, input: { height: 50, borderWidth: 1, borderColor: palette.line, backgroundColor: '#FCFCFA', borderRadius: 13, paddingHorizontal: 14, color: palette.text, fontFamily: font, fontSize: 16 }, error: { color: palette.red, fontFamily: font, fontSize: 13, lineHeight: 18 } });
