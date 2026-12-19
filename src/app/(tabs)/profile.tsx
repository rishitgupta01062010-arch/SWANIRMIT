import { router } from 'expo-router';
import { useState, useSyncExternalStore } from 'react';
import { Platform, StyleSheet, Text, TextInput, View } from 'react-native';

import { Card, PrimaryButton, SafetyNote, Screen, SwanLogo, TextButton } from '@/components/app-ui';
import { displayFont, font, palette, radius } from '@/constants/design';
import { useApp } from '@/context/app-context';
import { APP_NAME, APP_VERSION, BUILD_DATE, BUILD_ID, BUILD_CHANNEL_LABEL } from '@/constants/build';
import { refreshAppAssets } from '@/lib/refresh-app';

const subscribeToNothing = () => () => {};

export default function ProfileScreen() {
  // Hydration-safe: hostname-dependent rows appear only after mount, so the
  // static HTML and first client render match.
  const mounted = useSyncExternalStore(subscribeToNothing, () => true, () => false);
  const {
    account,
    accountServerAvailable,
    profile,
    signOut,
    logoutAccount,
    updateDisplayName,
    deleteAccount,
    exportAccountData,
  } = useApp();
  const [nameDraft, setNameDraft] = useState(account?.displayName ?? '');
  const [nameMessage, setNameMessage] = useState('');
  const [dataMessage, setDataMessage] = useState('');
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [busy, setBusy] = useState(false);

  const leave = async () => {
    if (account) await logoutAccount();
    else await signOut();
    router.replace('/');
  };

  const saveName = async () => {
    setBusy(true);
    setNameMessage('');
    const result = await updateDisplayName(nameDraft.trim());
    setBusy(false);
    setNameMessage(result.ok ? 'Display name saved.' : result.message ?? 'Could not save the name.');
  };

  const downloadExport = async () => {
    setDataMessage('');
    const result = await exportAccountData();
    if (!result.ok) {
      setDataMessage(result.message);
      return;
    }
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      const blob = new Blob([JSON.stringify(result.data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'swanirmit-data-export.json';
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setDataMessage('Your data export was downloaded as swanirmit-data-export.json.');
    } else {
      setDataMessage('Data export is available in the web version of SWANIRMIT.');
    }
  };

  const confirmDelete = async () => {
    if (!deletePassword) {
      setDataMessage('Enter your password to confirm account deletion.');
      return;
    }
    setBusy(true);
    setDataMessage('');
    const result = await deleteAccount(deletePassword);
    setBusy(false);
    if (result.ok) {
      setDeletePassword('');
      setDeleteOpen(false);
      router.replace('/');
    } else {
      setDataMessage(result.message ?? 'Could not delete the account.');
    }
  };

  const hostname = mounted && Platform.OS === 'web' ? window.location.hostname : '';
  const isLocalHost = !hostname || hostname === 'localhost' || hostname === '127.0.0.1' || /^10\./.test(hostname) || /^192\.168\./.test(hostname) || /^172\.(1[6-9]|2\d|3[01])\./.test(hostname);
  const channel = Platform.OS !== 'web' ? 'Native app build' : isLocalHost ? 'Development build — local server' : 'Published build';
  const buildRows: { label: string; value: string }[] = [
    { label: 'App name', value: APP_NAME },
    { label: 'Version', value: APP_VERSION },
    { label: 'Build', value: BUILD_ID },
    // Fixed locale and timezone so server-rendered HTML and the browser show
    // exactly the same text (avoids a hydration mismatch).
    { label: 'Built', value: new Date(BUILD_DATE).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) },
    { label: 'Channel', value: channel },
    ...(Platform.OS === 'web' && hostname ? [{ label: 'Address', value: hostname }] : []),
  ];

  return (
    <Screen keyboardShouldPersistTaps="handled">
      <View style={styles.brandBlock}>
        <SwanLogo size={116} />
        <Text style={styles.wordmark}>SWANIRMIT</Text>
        <Text style={styles.tagline}>MADE AT HOME, CRAFTED WITH PURPOSE!</Text>
      </View>

      <View style={styles.heading}>
        <Text style={styles.eyebrow}>{account ? 'SIGNED IN' : 'THIS BROWSER'}</Text>
        <Text style={styles.title}>{account ? account.displayName || account.email.split('@')[0] : profile?.name || 'Guest'}</Text>
        <Text style={styles.email}>{account ? account.email : profile?.email || 'Device-only profile (no account)'}</Text>
      </View>

      {account ? (
        <Card style={styles.card}>
          <Text style={styles.cardTitle}>Your account</Text>
          <View style={styles.buildRow}><Text style={styles.buildLabel}>Email</Text><Text style={styles.buildValue}>{account.email}</Text></View>
          <View style={styles.buildRow}><Text style={styles.buildLabel}>Email status</Text><Text style={styles.buildValue}>{account.emailVerified ? 'Verified' : 'Not verified'}</Text></View>
          <View style={styles.buildRow}><Text style={styles.buildLabel}>Member since</Text><Text style={styles.buildValue}>{new Date(account.createdAt).toLocaleDateString()}</Text></View>
          <Text style={styles.fieldLabel}>Display name</Text>
          <View style={styles.nameRow}>
            <TextInput
              value={nameDraft}
              onChangeText={setNameDraft}
              placeholder="Your display name"
              placeholderTextColor={palette.textSoft}
              style={styles.input}
              accessibilityLabel="Display name"
              maxLength={80}
            />
            <PrimaryButton label={busy ? 'Saving…' : 'Save'} disabled={busy} onPress={() => void saveName()} />
          </View>
          {nameMessage ? <Text style={styles.smallNote}>{nameMessage}</Text> : null}
          <TextButton label="Log out" onPress={() => void leave()} />
        </Card>
      ) : (
        <Card style={styles.card}>
          <Text style={styles.cardTitle}>Optional account</Text>
          <Text style={styles.cardCopy}>
            You are using SWANIRMIT on this device only. Create an optional account to keep your saved checks, kitchen list and display name with your email, on any device you sign in from.
          </Text>
          {accountServerAvailable === false ? (
            <Text style={styles.smallNote}>The account server is not available on this address. Device-only use still works.</Text>
          ) : null}
          <PrimaryButton label="Create an account or log in" tone="light" onPress={() => router.push('/auth?mode=login')} />
        </Card>
      )}

      {account ? (
        <Card style={styles.card}>
          <Text style={styles.cardTitle}>Your data controls</Text>
          <Text style={styles.cardCopy}>
            You can download a copy of everything saved with your account, or delete the account and all its data. Deletion is permanent and removes your email, display name, kitchen list and saved check summaries.
          </Text>
          <PrimaryButton label="Export my data (JSON)" tone="light" onPress={() => void downloadExport()} />
          {!deleteOpen ? (
            <TextButton label="Delete my account and all data" onPress={() => { setDataMessage(''); setDeleteOpen(true); }} />
          ) : (
            <View style={styles.deleteBlock}>
              <Text style={styles.deleteTitle}>Delete your account permanently?</Text>
              <Text style={styles.smallNote}>This cannot be undone. Enter your password to confirm.</Text>
              <TextInput
                value={deletePassword}
                onChangeText={setDeletePassword}
                placeholder="Your password"
                placeholderTextColor={palette.textSoft}
                secureTextEntry
                autoCapitalize="none"
                style={styles.input}
                accessibilityLabel="Password to confirm account deletion"
              />
              <View style={styles.deleteButtons}>
                <View style={styles.half}><PrimaryButton label="Cancel" tone="light" onPress={() => { setDeleteOpen(false); setDeletePassword(''); }} /></View>
                <View style={styles.half}><PrimaryButton label={busy ? 'Deleting…' : 'Delete account'} tone="danger" disabled={busy} onPress={() => void confirmDelete()} /></View>
              </View>
            </View>
          )}
          {dataMessage ? <Text accessibilityLiveRegion="polite" style={styles.smallNote}>{dataMessage}</Text> : null}
        </Card>
      ) : null}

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
        {account ? (
          <>
            <Text style={styles.cardCopy}>Your email, display name, kitchen list and short check summaries (symptom names, care level and preparation titles) are stored with your account on the SWANIRMIT server, protected by your password and isolated from every other account.</Text>
            <Text style={styles.cardCopy}>Unfinished answers stay in this browser only. Your answers are never sent to third-party AI or analytics services. You can export or delete all of it above.</Text>
          </>
        ) : (
          <>
            <Text style={styles.cardCopy}>Your profile, kitchen inventory, unfinished answers and check history are stored only in this browser or device. You are not signed in, so nothing is uploaded.</Text>
            <Text style={styles.cardCopy}>If several people use this browser, they can see the same saved checks. Clear them from the welcome screen (“Shared device? Clear saved checks”) or from History before handing the device on.</Text>
          </>
        )}
        <Text style={styles.cardCopy}>The site is served by Cloudflare, which may keep standard request logs and its own performance measurements (IP address, browser and time). That is hosting infrastructure, not app data.</Text>
      </Card>

      <Card style={styles.card}>
        <Text style={styles.cardTitle}>Technology</Text>
        <Text style={styles.cardCopy}>Wellness matching and Ask SWANIRMIT answers come from local, hand-written rules and guides. No AI model is used. Accounts use email and password login with secure sessions.</Text>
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
      {account || profile ? <PrimaryButton label={account ? 'Log out' : 'Clear device profile'} tone="light" onPress={() => void leave()} /> : null}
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
  fieldLabel: { color: palette.text, fontFamily: font, fontSize: 13, fontWeight: '700', marginTop: 4 },
  nameRow: { flexDirection: 'row', gap: 8, alignItems: 'center', flexWrap: 'wrap' },
  input: { flex: 1, minWidth: 170, minHeight: 48, borderWidth: 1, borderColor: palette.line, borderRadius: 13, paddingHorizontal: 12, color: palette.text, fontFamily: font, fontSize: 15, backgroundColor: '#FCFCFA' },
  smallNote: { color: palette.textMuted, fontFamily: font, fontSize: 12, lineHeight: 17 },
  deleteBlock: { gap: 8, padding: 12, borderRadius: radius.medium, backgroundColor: palette.redSoft, borderWidth: 1, borderColor: 'rgba(168,58,50,0.2)' },
  deleteTitle: { color: '#6B2522', fontFamily: font, fontSize: 13.5, fontWeight: '800' },
  deleteButtons: { flexDirection: 'row', gap: 9 },
  half: { flex: 1 },
  buildRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, paddingVertical: 3 },
  buildLabel: { color: palette.textMuted, fontFamily: font, fontSize: 12.5 },
  buildValue: { flex: 1, textAlign: 'right', color: palette.forestDark, fontFamily: font, fontSize: 12.5, fontWeight: '700', flexShrink: 1 },
  buildHint: { color: palette.textSoft, fontFamily: font, fontSize: 11, lineHeight: 16 },
  languageRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 3 },
  languageChip: { paddingVertical: 6, paddingHorizontal: 11, borderRadius: radius.pill, backgroundColor: palette.leafSoft, borderWidth: 1, borderColor: 'rgba(92,139,60,0.22)' },
  languageChipText: { color: palette.forest, fontFamily: font, fontSize: 11, fontWeight: '700' },
  languageChipMuted: { paddingVertical: 6, paddingHorizontal: 11, borderRadius: radius.pill, backgroundColor: palette.cream, borderWidth: 1, borderColor: palette.line },
  languageChipMutedText: { color: palette.textMuted, fontFamily: font, fontSize: 11, fontWeight: '600' },
});
