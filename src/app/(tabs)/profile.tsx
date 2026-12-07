import { router } from 'expo-router';
import { Platform, StyleSheet, Text, View } from 'react-native';

import { Card, PrimaryButton, SafetyNote, Screen, SwanLogo } from '@/components/app-ui';
import { displayFont, font, palette, radius } from '@/constants/design';
import { useApp } from '@/context/app-context';
import { APP_NAME, APP_VERSION, BUILD_DATE, BUILD_ID, BUILD_CHANNEL_LABEL } from '@/constants/build';
import { refreshAppAssets } from '@/lib/refresh-app';
import { AI_BACKEND_STATUS } from '@/services/ai-backend';

export default function ProfileScreen() {
  const { profile, signOut } = useApp();
  const leave = async () => { await signOut(); router.replace('/'); };
  const hostname = Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.hostname : '';
  const isLocalHost = !hostname || hostname === 'localhost' || hostname === '127.0.0.1' || /^10\./.test(hostname) || /^192\.168\./.test(hostname) || /^172\.(1[6-9]|2\d|3[01])\./.test(hostname);
  const channel = Platform.OS !== 'web' ? 'Native app build' : isLocalHost ? 'Development build — local server' : 'Published build';
  const buildRows: { label: string; value: string }[] = [
    { label: 'App name', value: APP_NAME },
    { label: 'Version', value: APP_VERSION },
    { label: 'Build', value: BUILD_ID },
    { label: 'Built', value: new Date(BUILD_DATE).toLocaleString() },
    { label: 'Channel', value: channel },
    ...(Platform.OS === 'web' && hostname ? [{ label: 'Address', value: hostname }] : []),
  ];
  return (
    <Screen>
      <View style={styles.brandBlock}>
        <SwanLogo size={116} />
        <Text style={styles.wordmark}>SWANIRMIT</Text>
        <Text style={styles.tagline}>MADE AT HOME, CRAFTED WITH PURPOSE!</Text>
      </View>

      <View style={styles.heading}>
        <Text style={styles.eyebrow}>{profile ? 'DEMO PROFILE' : 'THIS BROWSER'}</Text>
        <Text style={styles.title}>{profile?.name || 'Guest'}</Text>
        <Text style={styles.email}>{profile?.email || 'Local device profile'}</Text>
      </View>

      <Card style={styles.card}>
        <Text style={styles.cardTitle}>About SWANIRMIT</Text>
        <Text style={styles.cardCopy}>
          SWANIRMIT is an entrepreneurship initiative inspired by the idea that useful wellness knowledge can begin in our own kitchens. It brings together traditional household ingredients, practical preparation guides and responsible wellness information to help people make informed choices at home.
        </Text>
        <Text style={styles.signature}>Made at Home, Crafted with Purpose!</Text>
      </Card>

      <Card style={styles.card}>
        <Text style={styles.cardTitle}>What SWANIRMIT is not</Text>
        <Text style={styles.cardCopy}>
          SWANIRMIT is not a doctor, a diagnostic tool or a replacement for medical care. It does not claim that a home preparation cures a disease, boosts immunity, detoxifies the body or replaces medicine, and it does not prescribe medicines or doses.
        </Text>
      </Card>

      <Card style={styles.card}>
        <Text style={styles.cardTitle}>How we label knowledge</Text>
        <Text style={styles.cardCopy}>
          Every claim is kept in one of three lanes: traditional household use, everyday food and comfort practice, or general wellness information. Traditional use is described as traditional use — it is not the same as proven medical evidence, and a preparation is never presented as a treatment.
        </Text>
        <Text style={styles.cardCopy}>
          Safety rules are deliberately conservative: emergency warning signs, headache red flags, severe or prolonged symptoms, allergies and infant honey risk all take priority over showing a preparation.
        </Text>
      </Card>

      <Card style={styles.card}>
        <Text style={styles.cardTitle}>Judge demonstration mode</Text>
        <Text style={styles.cardCopy}>A three-minute guided walkthrough of the product, including a live demonstration of the app withholding preparations in an emergency. It can be reset without touching your saved profile.</Text>
        <PrimaryButton label="Open demonstration mode" tone="light" onPress={() => router.push('/demo')} />
      </Card>

      <Card style={styles.card}>
        <Text style={styles.cardTitle}>Language readiness</Text>
        <Text style={styles.cardCopy}>
          English is available today. Hindi is planned, with one rule: safety-critical text (warning signs, allergy, age, pregnancy and medicine notes) will be published only after a fluent reviewer checks it. Machine translation is not used for safety instructions.
        </Text>
        <View style={styles.languageRow}>
          <View style={styles.languageChip}><Text style={styles.languageChipText}>English · available</Text></View>
          <View style={styles.languageChipMuted}><Text style={styles.languageChipMutedText}>हिन्दी · in review</Text></View>
          <View style={styles.languageChipMuted}><Text style={styles.languageChipMutedText}>More Indian languages · planned</Text></View>
        </View>
      </Card>

      <Card style={styles.card}>
        <Text style={styles.cardTitle}>Your data</Text>
        <Text style={styles.cardCopy}>Your profile, kitchen inventory, unfinished answers and check history are stored only in this browser or device. There is no production account, no password, no central database and no cloud copy. The app adds no analytics or advertising tracker.</Text>
        <Text style={styles.cardCopy}>If several people use this browser, they can see the same saved checks. Clear them from the welcome screen (“Shared device? Clear saved checks”) or from History before handing the device on.</Text>
        <Text style={styles.cardCopy}>The site is served by Cloudflare, which may keep standard request logs and its own performance measurements (IP address, browser and time). That is hosting infrastructure, not app data.</Text>
      </Card>

      <Card style={styles.card}>
        <Text style={styles.cardTitle}>Technology</Text>
        <Text style={styles.cardCopy}>{AI_BACKEND_STATUS} All matching and assistant answers are generated locally from a small, hand-written guide.</Text>
      </Card>

      <Card style={styles.card}>
        <Text style={styles.cardTitle}>App &amp; build</Text>
        {buildRows.map((row) => (
          <View key={row.label} style={styles.buildRow}>
            <Text style={styles.buildLabel}>{row.label}</Text>
            <Text style={styles.buildValue}>{row.value}</Text>
          </View>
        ))}
        <Text style={styles.cardCopy}>{BUILD_CHANNEL_LABEL}. Before a demo, check that both phones show the same Build value — if they differ, one is on an older release.</Text>
        {Platform.OS === 'web' ? <PrimaryButton label="Refresh app assets" tone="light" onPress={() => void refreshAppAssets()} /> : null}
        <Text style={styles.buildHint}>Clears cached app files and reloads. Your profile, kitchen list and check history are kept.</Text>
      </Card>

      <SafetyNote kind="warning">General wellness information — not diagnosis, emergency assessment or treatment.</SafetyNote>
      {profile ? <PrimaryButton label="Sign out of demo" tone="light" onPress={() => void leave()} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  brandBlock: { alignItems: 'center', gap: 8, paddingTop: 6 },
  wordmark: { color: palette.forestDark, fontFamily: displayFont, fontSize: 26, letterSpacing: 2.2, fontWeight: '700' },
  tagline: { color: palette.brown, fontFamily: font, fontSize: 9, letterSpacing: 1.4, fontWeight: '800' },
  heading: { gap: 5, alignItems: 'center' },
  eyebrow: { color: palette.leaf, fontFamily: font, fontSize: 9.5, fontWeight: '800', letterSpacing: 1.2 },
  title: { color: palette.forestDark, fontFamily: displayFont, fontSize: 28, fontWeight: '700', letterSpacing: -0.3 },
  email: { color: palette.textMuted, fontFamily: font, fontSize: 13 },
  card: { gap: 8, borderRadius: radius.large },
  cardTitle: { color: palette.forestDark, fontSize: 16, fontWeight: '700', fontFamily: displayFont },
  cardCopy: { color: palette.textMuted, fontFamily: font, fontSize: 14, lineHeight: 21 },
  signature: { color: palette.brown, fontFamily: displayFont, fontSize: 14, fontStyle: 'italic', marginTop: 4 },
  buildRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, paddingVertical: 3 },
  buildLabel: { color: palette.textMuted, fontFamily: font, fontSize: 12.5 },
  buildValue: { flex: 1, textAlign: 'right', color: palette.forestDark, fontFamily: font, fontSize: 12.5, fontWeight: '700' },
  buildHint: { color: palette.textSoft, fontFamily: font, fontSize: 11, lineHeight: 16 },
  languageRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 3 },
  languageChip: { paddingVertical: 6, paddingHorizontal: 11, borderRadius: radius.pill, backgroundColor: palette.leafSoft, borderWidth: 1, borderColor: 'rgba(92,139,60,0.22)' },
  languageChipText: { color: palette.forest, fontFamily: font, fontSize: 11, fontWeight: '700' },
  languageChipMuted: { paddingVertical: 6, paddingHorizontal: 11, borderRadius: radius.pill, backgroundColor: palette.cream, borderWidth: 1, borderColor: palette.line },
  languageChipMutedText: { color: palette.textMuted, fontFamily: font, fontSize: 11, fontWeight: '600' },
});
