import { useState, useSyncExternalStore } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Card, PrimaryButton, SafetyNote, Screen, SwanLogo, TextButton } from '@/components/app-ui';
import { displayFont, font, palette, radius } from '@/constants/design';
import { useApp } from '@/context/app-context';
import { APP_NAME, APP_VERSION, BUILD_DATE, BUILD_ID, BUILD_CHANNEL_LABEL } from '@/constants/build';

const subscribeToNothing = () => () => {};

function Row({ label, children }: { label: string; children: string }) {
  return <View style={styles.row}><Text style={styles.rowLabel}>{label}</Text><Text style={styles.rowText}>{children}</Text></View>;
}

export default function AboutScreen() {
  // Hydration-safe: hostname-dependent rows appear only after mount, so the
  // static HTML and first client render match.
  const mounted = useSyncExternalStore(subscribeToNothing, () => true, () => false);
  const { history, favourites, clearLocalData } = useApp();
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState('');

  const clearAll = async () => {
    await clearLocalData();
    setConfirming(false);
    setMessage('Saved checks, favourites, the unfinished draft and old profile data were removed from this browser. Your kitchen list is kept.');
    void clearAll;
  };

  return (
    <Screen>
      <View style={styles.hero}>
        <SwanLogo size={92} />
        <Text style={styles.eyebrow}>ABOUT SWANIRMIT</Text>
        <Text style={styles.title}>Made at Home, Crafted with Purpose!</Text>
        <Text style={styles.copy}>
          SWANIRMIT is a free, account-free kitchen wellness guide. It helps Indian households explore traditional, food-based comfort preparations with honest evidence labels, clear cautions and safety-first routing.
        </Text>
      </View>

      <Card style={styles.card}>
        <Text style={styles.cardTitle}>How SWANIRMIT works</Text>
        <Row label="1 · Safety first">Warning signs always stop home suggestions and point to urgent medical help (112 in India).</Row>
        <Row label="2 · Your kitchen">You mark the ingredients you really have. SWANIRMIT never assumes an ingredient is at home.</Row>
        <Row label="3 · Honest answers">Mild discomfort may show up to three gentle preparations. Severe or unclear symptoms get care guidance, not recipes.</Row>
        <Row label="4 · Local history">Completed checks are saved only in this browser so you can reopen them later.</Row>
      </Card>

      <Card style={styles.card}>
        <Text style={styles.cardTitle}>Privacy and local data</Text>
        <Text style={styles.body}>
          SWANIRMIT has no accounts, no email sign-up and no password. Your answers, saved checks ({history.length}), favourites ({favourites.length}) and kitchen list stay in this browser or device using local storage.
        </Text>
        <Text style={styles.body}>
          Health answers are never sent to SWANIRMIT servers, never put in the web address, and never sent to analytics or advertising services. Each visitor has its own separate history.
        </Text>
        <Text style={styles.body}>
          Anyone using this same device can open its History tab. On a shared device, clear local data here when you finish.
        </Text>
        {message ? <Text style={styles.success}>{message}</Text> : null}
        {confirming ? (
          <View style={styles.confirmBlock}>
            <Text style={styles.confirmText}>Clear saved checks, favourites and the unfinished draft from this browser? Your kitchen list stays.</Text>
            <View style={styles.confirmRow}>
              <View style={styles.half}><PrimaryButton label="Cancel" tone="light" onPress={() => setConfirming(false)} /></View>
              <View style={styles.half}><PrimaryButton label="Yes, clear my data" tone="danger" onPress={() => void clearAll()} /></View>
            </View>
          </View>
        ) : (
          <TextButton label="Clear my local data on this device" onPress={() => { setMessage(''); setConfirming(true); }} />
        )}
      </Card>

      <Card style={styles.card}>
        <Text style={styles.cardTitle}>Install or open anywhere</Text>
        <Text style={styles.body}>
          SWANIRMIT is a website. Open it in any modern browser on a phone, tablet or computer — nothing needs to be installed. If your browser supports it, you can also add SWANIRMIT to your home screen for quick access.
        </Text>
      </Card>

      <Card style={styles.versionCard}>
        <Text style={styles.cardTitle}>Version</Text>
        <Row label="App">{`${APP_NAME} · v${APP_VERSION}`}</Row>
        <Row label="Build">{BUILD_ID}</Row>
        <Row label="Channel">{BUILD_CHANNEL_LABEL}</Row>
        {mounted ? <Row label="Built">{new Date(BUILD_DATE).toLocaleString()}</Row> : null}
      </Card>

      <SafetyNote kind="warning">
        SWANIRMIT offers general wellness information about traditional home preparations. It is not a doctor, does not diagnose, does not prescribe medicine and does not replace medical care. In an emergency in India, call 112.
      </SafetyNote>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { gap: 8, alignItems: 'flex-start' },
  eyebrow: { color: palette.leaf, fontFamily: font, fontSize: 9.5, letterSpacing: 1.2, fontWeight: '800', marginTop: 2 },
  title: { color: palette.forestDark, fontFamily: displayFont, fontSize: 28, lineHeight: 34, fontWeight: '700', letterSpacing: -0.3 },
  copy: { color: palette.textMuted, fontFamily: font, fontSize: 14, lineHeight: 21 },
  card: { gap: 10 },
  cardTitle: { color: palette.forestDark, fontFamily: displayFont, fontSize: 17, fontWeight: '700' },
  body: { color: palette.textMuted, fontFamily: font, fontSize: 13, lineHeight: 19.5 },
  row: { gap: 2, paddingTop: 2 },
  rowLabel: { color: palette.forestDark, fontFamily: font, fontSize: 12.5, fontWeight: '800' },
  rowText: { color: palette.textMuted, fontFamily: font, fontSize: 12.5, lineHeight: 18.5 },
  success: { color: palette.forest, fontFamily: font, fontSize: 12.5, lineHeight: 18, fontWeight: '700' },
  confirmBlock: { gap: 9, padding: 12, borderRadius: radius.medium, backgroundColor: palette.cream, borderWidth: 1, borderColor: palette.line },
  confirmText: { color: palette.text, fontFamily: font, fontSize: 12.5, lineHeight: 18 },
  confirmRow: { flexDirection: 'row', gap: 9 },
  half: { flex: 1 },
  versionCard: { gap: 6, backgroundColor: palette.cream },
});
