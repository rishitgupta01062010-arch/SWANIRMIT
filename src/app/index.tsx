import { router } from 'expo-router';
import { useSyncExternalStore, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Card, PrimaryButton, SafetyNote, Screen, SwanLogo, TextButton } from '@/components/app-ui';
import { displayFont, font, palette, radius } from '@/constants/design';
import { useApp } from '@/context/app-context';

/** Stable no-op subscription for the hydration flag below. */
const subscribeToNothing = () => () => {};

export default function WelcomeScreen() {
  const { account, profile, ready, startFreshCheck, clearDraft, clearHistory } = useApp();
  const [confirmClear, setConfirmClear] = useState(false);

  // The static export contains the loading screen. "mounted" is false while the
  // HTML hydrates and true in the browser afterwards, so the first client render
  // matches the exported markup instead of causing a hydration mismatch.
  const mounted = useSyncExternalStore(subscribeToNothing, () => true, () => false);

  // Local storage is read first. Showing the sign-in actions before it resolves
  // makes a returning visitor see the wrong screen for a moment.
  if (!mounted || !ready) {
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
        <View style={styles.promiseRow}><Text style={styles.promiseIcon}>✓</Text><Text style={styles.promiseText}>Private by default — device-only unless you choose an account</Text></View>
        <View style={styles.promiseRow}><Text style={styles.promiseIcon}>✓</Text><Text style={styles.promiseText}>No diagnosis, no medicine, no dosage advice</Text></View>
      </Card>
      <View style={styles.actions}>
        <PrimaryButton label="Start a wellness check" onPress={() => { startFreshCheck(); router.replace('/home'); }} />
        <PrimaryButton
          label={account ? 'Open my account' : profile ? 'Open my kitchen' : 'Create an account or add a display name (optional)'}
          tone="light"
          onPress={() => router.push(account ? '/profile' : profile ? '/home' : '/auth?mode=signup')}
        />
        <Text style={styles.noAccount}>No account is needed. Start a check straight away, or create an optional account to keep your saved checks with your email.</Text>
      </View>
      {confirmClear ? (
        <View style={styles.clearBlock}>
          <Text style={styles.clearText}>Remove every saved check and unfinished answer from this browser or device?</Text>
          <View style={styles.clearRow}>
            <View style={styles.clearHalf}><PrimaryButton label="Cancel" tone="light" onPress={() => setConfirmClear(false)} /></View>
            <View style={styles.clearHalf}>
              <PrimaryButton label="Clear saved checks" tone="danger" onPress={() => { void clearDraft(); void clearHistory(); setConfirmClear(false); }} />
            </View>
          </View>
        </View>
      ) : (
        <TextButton label="Shared device? Clear saved checks" onPress={() => setConfirmClear(true)} />
      )}
      <Card style={styles.privacy}>
        <Text style={styles.privacyTitle}>Privacy, in short</Text>
        <Text style={styles.privacyText}>
          Without an account, your answers, the short summary saved after each check, your kitchen list and any optional display name stay only in this browser or device.
        </Text>
        <Text style={styles.privacyText}>
          An account is optional. If you create one, your email, display name, kitchen list and short check summaries are stored on the SWANIRMIT server for your account only. Your answers are never sent to third-party AI or analytics services. You can export or delete all of it from Profile at any time.
        </Text>
        <Text style={styles.privacyText}>
          Anyone using this same browser can see its saved checks — use “Shared device? Clear saved checks” before handing the device on. Hosting: the site is served by Cloudflare, which may keep standard request logs and performance measurements (IP address, browser, time). The app adds no analytics, advertising or tracking code.
        </Text>
      </Card>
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
  noAccount: { color: palette.textMuted, fontFamily: font, fontSize: 12, lineHeight: 17, textAlign: 'center' },
  clearBlock: { gap: 9, padding: 13, borderRadius: radius.medium, backgroundColor: palette.cream, borderWidth: 1, borderColor: palette.line },
  clearText: { color: palette.text, fontFamily: font, fontSize: 13, lineHeight: 19 },
  clearRow: { flexDirection: 'row', gap: 9 },
  clearHalf: { flex: 1 },
  privacy: { gap: 7, backgroundColor: palette.cream },
  privacyTitle: { color: palette.forestDark, fontFamily: displayFont, fontSize: 15.5, fontWeight: '700' },
  privacyText: { color: palette.textMuted, fontFamily: font, fontSize: 12, lineHeight: 17.5 },
});
