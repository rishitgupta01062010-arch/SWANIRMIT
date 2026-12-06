import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { Card, PrimaryButton, SafetyNote, Screen, SwanLogo, TextButton } from '@/components/app-ui';
import { displayFont, font, palette, radius } from '@/constants/design';
import { useApp } from '@/context/app-context';

export default function WelcomeScreen() {
  const { profile, ready } = useApp();

  // Local storage is read first. Showing the sign-in actions before it resolves
  // makes a returning visitor see the wrong screen for a moment.
  if (!ready) {
    return (
      <Screen contentStyle={styles.loading}>
        <SwanLogo size={132} />
        <Text style={styles.loadingText}>Opening your kitchen…</Text>
      </Screen>
    );
  }

  return (
    <Screen contentStyle={styles.content}>
      <View style={styles.top}>
        <SwanLogo size={188} style={styles.heroLogo} />
      </View>
      <View style={styles.hero}>
        <Text style={styles.tagline}>MADE AT HOME, CRAFTED WITH PURPOSE!</Text>
        <Text style={styles.title}>Gentle wellness,{'\n'}from your own kitchen.</Text>
        <Text style={styles.copy}>
          SWANIRMIT helps you explore simple, traditional, kitchen-based preparations using ingredients you may already have at home — with clear, honest safety guidance.
        </Text>
        <View style={styles.leafRow}>
          <View style={styles.rule} />
          <Text style={styles.leafMark}>🌿</Text>
          <View style={styles.rule} />
        </View>
      </View>
      <Card style={styles.promise}>
        <Text style={styles.promiseTitle}>What we promise</Text>
        <View style={styles.promiseRow}><Text style={styles.promiseIcon}>✓</Text><Text style={styles.promiseText}>Warning signs always come first</Text></View>
        <View style={styles.promiseRow}><Text style={styles.promiseIcon}>✓</Text><Text style={styles.promiseText}>Ordinary ingredients, ordinary amounts</Text></View>
        <View style={styles.promiseRow}><Text style={styles.promiseIcon}>✓</Text><Text style={styles.promiseText}>Your details stay on this device</Text></View>
        <View style={styles.promiseRow}><Text style={styles.promiseIcon}>✓</Text><Text style={styles.promiseText}>No diagnosis, no medicine, no dosage advice</Text></View>
      </Card>
      <View style={styles.actions}>
        {profile ? (
          <PrimaryButton label="Continue to my kitchen" onPress={() => router.replace('/home')} />
        ) : (
          <>
            <PrimaryButton label="Create demo profile" onPress={() => router.push('/auth?mode=signup')} />
            <PrimaryButton label="Log in to demo" tone="light" onPress={() => router.push('/auth?mode=login')} />
          </>
        )}
      </View>
      <SafetyNote kind="warning">
        SWANIRMIT offers general wellness information about traditional home preparations. It is not a doctor, does not diagnose, and does not replace medical care.
      </SafetyNote>
      <TextButton label="See how SWANIRMIT works — 3-minute walkthrough" onPress={() => router.push('/demo')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  loading: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 16 },
  loadingText: { color: palette.textMuted, fontFamily: font, fontSize: 14, letterSpacing: 0.3 },
  content: { justifyContent: 'space-between', flexGrow: 1, paddingBottom: 28, gap: 16 },
  top: { alignItems: 'center', paddingTop: 4 },
  heroLogo: { backgroundColor: palette.background },
  hero: { gap: 12, alignItems: 'center' },
  tagline: { color: palette.brown, fontFamily: font, letterSpacing: 1.6, fontSize: 10, fontWeight: '800', textAlign: 'center' },
  title: { color: palette.forestDark, fontFamily: displayFont, fontSize: 36, lineHeight: 42, letterSpacing: -0.6, fontWeight: '700', textAlign: 'center' },
  copy: { color: palette.textMuted, fontSize: 15, lineHeight: 23, fontFamily: font, maxWidth: 480, textAlign: 'center' },
  leafRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 2 },
  rule: { width: 46, height: 1, backgroundColor: palette.sageDeep },
  leafMark: { fontSize: 14, color: palette.leaf },
  promise: { gap: 11, paddingVertical: 18, backgroundColor: palette.surface },
  promiseTitle: { color: palette.forestDark, fontSize: 16, fontFamily: displayFont, fontWeight: '700', marginBottom: 1 },
  promiseRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  promiseIcon: { color: palette.leaf, fontSize: 13, fontWeight: '900' },
  promiseText: { color: palette.textMuted, fontFamily: font, fontSize: 14, lineHeight: 20, flex: 1 },
  actions: { gap: 10, borderRadius: radius.medium },
});
