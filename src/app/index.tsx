import { router } from 'expo-router';
import { useSyncExternalStore, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Card, PrimaryButton, SafetyNote, Screen, SwanLogo, TextButton } from '@/components/app-ui';
import { displayFont, font, palette, radius } from '@/constants/design';
import { useApp } from '@/context/app-context';

/** Stable no-op subscription for the hydration flag below. */
const subscribeToNothing = () => () => {};

function Promise_({ icon, title, copy }: { icon: string; title: string; copy: string }) {
  return (
    <View style={styles.promiseRow}>
      <View style={styles.promiseIconWrap}><Text style={styles.promiseIcon}>{icon}</Text></View>
      <View style={styles.promiseCopy}>
        <Text style={styles.promiseTitle}>{title}</Text>
        <Text style={styles.promiseText}>{copy}</Text>
      </View>
    </View>
  );
}

export default function WelcomeScreen() {
  const { ready, startFreshCheck, history, clearLocalData } = useApp();
  const [confirmClear, setConfirmClear] = useState(false);
  const [cleared, setCleared] = useState(false);

  // The static export contains the loading screen. "mounted" is false while the
  // HTML hydrates and true in the browser afterwards, so the first client render
  // matches the exported markup instead of causing a hydration mismatch.
  const mounted = useSyncExternalStore(subscribeToNothing, () => true, () => false);

  // Local storage is read first, so a returning visitor never sees a wrong
  // state for a moment on this screen.
  if (!mounted || !ready) {
    return (
      <Screen contentStyle={styles.loading}>
        <SwanLogo size={132} />
        <Text style={styles.loadingText}>Opening SWANIRMIT…</Text>
      </Screen>
    );
  }

  const start = () => {
    startFreshCheck();
    router.push('/questionnaire');
  };

  const clearEverything = async () => {
    await clearLocalData();
    setConfirmClear(false);
    setCleared(true);
  };

  return (
    <Screen contentStyle={styles.content}>
      <View style={styles.hero}>
        <View style={styles.logoWrap}>
          <SwanLogo size={176} style={styles.heroLogo} />
        </View>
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

      <View style={styles.actions}>
        <PrimaryButton label="Start Wellness Check" onPress={start} />
        <PrimaryButton label="Browse preparations" tone="light" onPress={() => router.push('/preparations')} />
        <Text style={styles.noAccount}>No account. No email. No sign-up. Start straight away — your check is saved only in this browser.</Text>
      </View>

      <Card style={styles.promise}>
        <Text style={styles.promiseHeading}>What we promise</Text>
        <Promise_ icon="🛡️" title="Safety comes first" copy="Warning signs stop home suggestions and point you to urgent help." />
        <Promise_ icon="🌿" title="Ordinary ingredients" copy="Everyday kitchen items in ordinary household amounts." />
        <Promise_ icon="🔒" title="Private by default" copy="Answers and saved checks stay on this device. Nothing is sent to analytics." />
        <Promise_ icon="📖" title="Honest limits" copy="No diagnosis, no medicine, no dosage advice — traditional use is labelled as traditional use." />
      </Card>

      {cleared ? (
        <Card style={styles.privacy}>
          <Text style={styles.privacyTitle}>Saved checks cleared</Text>
          <Text style={styles.privacyText}>History, favourites, the unfinished draft and any old profile data were removed from this browser.</Text>
        </Card>
      ) : null}

      {confirmClear ? (
        <View style={styles.clearBlock}>
          <Text style={styles.clearText}>Remove every saved check, favourite and unfinished answer from this browser or device? Your kitchen list stays.</Text>
          <View style={styles.clearRow}>
            <View style={styles.clearHalf}><PrimaryButton label="Cancel" tone="light" onPress={() => setConfirmClear(false)} /></View>
            <View style={styles.clearHalf}>
              <PrimaryButton label="Clear saved checks" tone="danger" onPress={() => void clearEverything()} />
            </View>
          </View>
        </View>
      ) : (
        <TextButton
          label={history.length ? `Shared device? Clear ${history.length} saved check${history.length === 1 ? '' : 's'}` : 'Shared device? Clear saved checks'}
          onPress={() => { setCleared(false); setConfirmClear(true); }}
        />
      )}

      <Card style={styles.privacy}>
        <Text style={styles.privacyTitle}>Privacy, in short</Text>
        <Text style={styles.privacyText}>
          SWANIRMIT has no accounts. Your answers, saved checks, favourites and kitchen list stay only in this browser or device. Health answers are never put in the web address.
        </Text>
        <Text style={styles.privacyText}>
          Anyone using this same browser can see its saved checks — clear them here before handing the device on. The site is served by Cloudflare, which may keep standard request logs (IP address, browser, time). The app adds no analytics, advertising or tracking code.
        </Text>
      </Card>

      <SafetyNote kind="warning">
        SWANIRMIT offers general wellness information about traditional home preparations. It is not a doctor, does not diagnose, and does not replace medical care.
      </SafetyNote>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Open the walkthrough"
        onPress={() => router.push('/demo')}
        style={({ pressed }) => [styles.demoRow, pressed && styles.pressed]}
      >
        <View style={styles.demoIcon}><Text style={styles.demoGlyph}>▶</Text></View>
        <View style={styles.demoCopy}>
          <Text style={styles.demoTitle}>See how SWANIRMIT works</Text>
          <Text style={styles.demoMeta}>A short guided walkthrough with a live safety demonstration.</Text>
        </View>
        <Text style={styles.demoArrow}>›</Text>
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  loading: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 16 },
  loadingText: { color: palette.textMuted, fontFamily: font, fontSize: 14, letterSpacing: 0.3 },
  content: { justifyContent: 'space-between', flexGrow: 1, paddingBottom: 28, gap: 16 },
  hero: { gap: 12, alignItems: 'center' },
  logoWrap: { padding: 6, borderRadius: 40, backgroundColor: palette.leafSoft, borderWidth: 1, borderColor: 'rgba(31,77,51,0.08)' },
  heroLogo: { backgroundColor: palette.background },
  tagline: { color: palette.brown, fontFamily: font, letterSpacing: 1.6, fontSize: 10, fontWeight: '800', textAlign: 'center' },
  title: { color: palette.forestDark, fontFamily: displayFont, fontSize: 36, lineHeight: 42, letterSpacing: -0.6, fontWeight: '700', textAlign: 'center' },
  copy: { color: palette.textMuted, fontSize: 15, lineHeight: 23, fontFamily: font, maxWidth: 480, textAlign: 'center' },
  leafRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 2 },
  rule: { width: 46, height: 1, backgroundColor: palette.sageDeep },
  leafMark: { fontSize: 14, color: palette.leaf },
  actions: { gap: 10, borderRadius: radius.medium },
  noAccount: { color: palette.textMuted, fontFamily: font, fontSize: 12, lineHeight: 17, textAlign: 'center' },
  promise: { gap: 13, paddingVertical: 18, backgroundColor: palette.surface },
  promiseHeading: { color: palette.forestDark, fontSize: 16, fontFamily: displayFont, fontWeight: '700', marginBottom: 1 },
  promiseRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 11 },
  promiseIconWrap: { width: 32, height: 32, borderRadius: 11, backgroundColor: palette.leafSoft, alignItems: 'center', justifyContent: 'center' },
  promiseIcon: { fontSize: 15 },
  promiseCopy: { flex: 1, gap: 1 },
  promiseTitle: { color: palette.forestDark, fontFamily: font, fontSize: 13.5, fontWeight: '800' },
  promiseText: { color: palette.textMuted, fontFamily: font, fontSize: 12.5, lineHeight: 18 },
  clearBlock: { gap: 9, padding: 13, borderRadius: radius.medium, backgroundColor: palette.cream, borderWidth: 1, borderColor: palette.line },
  clearText: { color: palette.text, fontFamily: font, fontSize: 13, lineHeight: 19 },
  clearRow: { flexDirection: 'row', gap: 9 },
  clearHalf: { flex: 1 },
  privacy: { gap: 7, backgroundColor: palette.cream },
  privacyTitle: { color: palette.forestDark, fontFamily: displayFont, fontSize: 15.5, fontWeight: '700' },
  privacyText: { color: palette.textMuted, fontFamily: font, fontSize: 12, lineHeight: 17.5 },
  demoRow: { flexDirection: 'row', alignItems: 'center', gap: 11, padding: 13, borderRadius: radius.large, backgroundColor: palette.cream, borderWidth: 1, borderColor: palette.line },
  demoIcon: { width: 36, height: 36, borderRadius: 13, backgroundColor: palette.forest, alignItems: 'center', justifyContent: 'center' },
  demoGlyph: { color: '#FFFDF7', fontSize: 13, marginLeft: 2 },
  demoCopy: { flex: 1, gap: 2 },
  demoTitle: { color: palette.forestDark, fontFamily: font, fontSize: 13.5, fontWeight: '800' },
  demoMeta: { color: palette.textMuted, fontFamily: font, fontSize: 11, lineHeight: 15 },
  demoArrow: { color: palette.leaf, fontSize: 24, fontWeight: '300' },
  pressed: { opacity: 0.72 },
});
