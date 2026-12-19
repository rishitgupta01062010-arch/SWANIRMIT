import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { AppLogo, BackButton, Card, PrimaryButton, SafetyNote, Screen, TextButton } from '@/components/app-ui';
import { font, palette, radius } from '@/constants/design';
import { useApp } from '@/context/app-context';

type Mode = 'login' | 'signup' | 'forgot' | 'reset';

const subscribeToNothing = () => () => {};

export default function AccountScreen() {
  const params = useLocalSearchParams<{ mode?: string; verify?: string; reset?: string }>();
  const verifyToken = Array.isArray(params.verify) ? params.verify[0] : params.verify;
  const resetToken = Array.isArray(params.reset) ? params.reset[0] : params.reset;
  // Hydration-safe: static HTML is rendered as the login form. URL parameters
  // (signup / verify / reset) apply only after mount, so SSR and the first
  // client render always match.
  const mounted = useSyncExternalStore(subscribeToNothing, () => true, () => false);
  const {
    account,
    accountServerAvailable,
    registerAccount,
    verifyAccountEmail,
    resendVerificationEmail,
    loginAccount,
    logoutAccount,
    requestPasswordReset,
    confirmPasswordReset,
  } = useApp();

  const [chosenMode, setChosenMode] = useState<Mode | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  // A reset link in the URL always shows the reset form until it succeeds
  // (success sets a notice and switches to log in). Derived, not an effect.
  const requestedMode: Mode = params.mode === 'signup' ? 'signup' : resetToken ? 'reset' : 'login';
  const baseMode: Mode = chosenMode ?? (mounted ? requestedMode : 'login');
  const shownMode: Mode = mounted && resetToken && !notice ? 'reset' : baseMode;
  const [awaitingVerification, setAwaitingVerification] = useState(false);
  const verifiedOnce = useRef(false);

  useEffect(() => {
    if (!verifyToken || verifiedOnce.current) return;
    verifiedOnce.current = true;
    const run = async () => {
      setBusy(true);
      const result = await verifyAccountEmail(verifyToken);
      setBusy(false);
      if (result.ok) {
        setChosenMode('login');
        setNotice(result.message ?? 'Your email is verified. You can log in now.');
      } else {
        setError(result.message ?? 'This verification link is invalid or has expired.');
      }
    };
    void run();
  }, [verifyToken, verifyAccountEmail]);

  const clearMessages = () => {
    setError('');
    setNotice('');
  };

  const submit = async () => {
    clearMessages();
    if (busy) return;
    if (shownMode === 'signup') {
      if (!email.trim() || !password) {
        setError('Enter your email and a password.');
        return;
      }
      if (!consent) {
        setError('Please agree to the storage notice before creating an account.');
        return;
      }
      setBusy(true);
      const result = await registerAccount({ email: email.trim(), password, displayName: name.trim(), consent });
      setBusy(false);
      if (result.ok) {
        setAwaitingVerification(true);
        setNotice(result.message ?? 'Check your email for the verification link, then log in.');
        setPassword('');
      } else {
        setError(result.message ?? 'Could not create the account.');
      }
      return;
    }
    if (shownMode === 'login') {
      if (!email.trim() || !password) {
        setError('Enter your email and password.');
        return;
      }
      setBusy(true);
      const result = await loginAccount(email.trim(), password);
      setBusy(false);
      if (result.ok) {
        setPassword('');
        router.replace('/home');
      } else {
        setError(result.message ?? 'Could not log in.');
      }
      return;
    }
    if (shownMode === 'forgot') {
      if (!email.trim()) {
        setError('Enter the email address for your account.');
        return;
      }
      setBusy(true);
      const result = await requestPasswordReset(email.trim());
      setBusy(false);
      if (result.ok) setNotice(result.message ?? 'If that email has an account, a reset link is on its way.');
      else setError(result.message ?? 'Could not send the reset email.');
      return;
    }
    if (shownMode === 'reset') {
      if (!resetToken) {
        setError('Open the reset link from your email to choose a new password.');
        return;
      }
      if (password.length < 10) {
        setError('Use at least 10 characters for your new password.');
        return;
      }
      if (password !== confirm) {
        setError('The two passwords do not match.');
        return;
      }
      setBusy(true);
      const result = await confirmPasswordReset(resetToken, password);
      setBusy(false);
      if (result.ok) {
        setPassword('');
        setConfirm('');
        setChosenMode('login');
        setNotice(result.message ?? 'Your password was changed. Log in with your new password.');
      } else {
        setError(result.message ?? 'Could not change the password.');
      }
    }
  };

  if (account) {
    return (
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.select({ ios: 'padding', default: undefined })}>
        <Screen contentStyle={styles.content}>
          <BackButton onPress={() => router.back()} />
          <AppLogo compact />
          <View style={styles.heading}>
            <Text style={styles.eyebrow}>SWANIRMIT ACCOUNT</Text>
            <Text style={styles.title}>You are signed in.</Text>
            <Text style={styles.copy}>
              Signed in as {account.email}. Your saved checks, kitchen list and display name are kept with your account.
            </Text>
          </View>
          <Card style={styles.form}>
            <PrimaryButton label="Go to my home" onPress={() => router.replace('/home')} />
            <PrimaryButton label="Account and data controls" tone="light" onPress={() => router.replace('/profile')} />
            <PrimaryButton label="Log out" tone="light" onPress={() => void logoutAccount()} />
          </Card>
          <SafetyNote>This app provides general wellness education. It cannot diagnose symptoms, assess emergencies, or replace a qualified clinician.</SafetyNote>
        </Screen>
      </KeyboardAvoidingView>
    );
  }

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.select({ ios: 'padding', default: undefined })}>
      <Screen contentStyle={styles.content} keyboardShouldPersistTaps="handled">
        <BackButton onPress={() => router.back()} />
        <AppLogo compact />
        <View style={styles.heading}>
          <Text style={styles.eyebrow}>OPTIONAL SWANIRMIT ACCOUNT</Text>
          <Text style={styles.title}>{shownMode === 'signup' ? 'Create your account' : shownMode === 'forgot' ? 'Reset your password' : shownMode === 'reset' ? 'Choose a new password' : 'Welcome back'}</Text>
          <Text style={styles.copy}>
            An account is optional. It keeps your saved checks, kitchen list and display name with your email. You can export or delete everything at any time.
          </Text>
        </View>

        {accountServerAvailable === false ? (
          <SafetyNote kind="warning">
            The account server is not available on this address. You can still use every wellness check on this device. Account features work when the site is served with its API.
          </SafetyNote>
        ) : null}

        {awaitingVerification ? (
          <Card style={styles.form}>
            <Text style={styles.cardTitle}>Check your email</Text>
            <Text style={styles.formCopy}>{notice || 'Open the verification link we sent, then log in.'}</Text>
            <PrimaryButton
              label="I have verified — log in"
              onPress={() => { setAwaitingVerification(false); setChosenMode('login'); clearMessages(); }}
            />
            <PrimaryButton
              label="Send the verification email again"
              tone="light"
              disabled={busy || !email.trim()}
              onPress={async () => {
                clearMessages();
                setBusy(true);
                const result = await resendVerificationEmail(email.trim());
                setBusy(false);
                if (result.ok) setNotice(result.message ?? 'Check your email.');
                else setError(result.message ?? 'Could not send the email.');
              }}
            />
            <TextButton label="Use another email address" onPress={() => { setAwaitingVerification(false); clearMessages(); setChosenMode('signup'); }} />
          </Card>
        ) : (
          <Card style={styles.form}>
            {shownMode === 'signup' ? (
              <View style={styles.field}>
                <Text style={styles.label}>Display name (optional)</Text>
                <TextInput
                  value={name}
                  onChangeText={setName}
                  placeholder="e.g. Aarav"
                  placeholderTextColor={palette.textSoft}
                  autoCapitalize="words"
                  autoComplete="name"
                  style={styles.input}
                />
              </View>
            ) : null}

            {shownMode !== 'reset' ? (
              <View style={styles.field}>
                <Text style={styles.label}>Email</Text>
                <TextInput
                  value={email}
                  onChangeText={setEmail}
                  placeholder="you@example.com"
                  placeholderTextColor={palette.textSoft}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="email"
                  textContentType="emailAddress"
                  style={styles.input}
                />
              </View>
            ) : null}

            {shownMode !== 'forgot' ? (
              <View style={styles.field}>
                <Text style={styles.label}>{shownMode === 'reset' ? 'New password' : 'Password'}</Text>
                <TextInput
                  value={password}
                  onChangeText={setPassword}
                  placeholder={shownMode === 'signup' || shownMode === 'reset' ? 'At least 10 characters, with a number' : 'Your password'}
                  placeholderTextColor={palette.textSoft}
                  secureTextEntry
                  autoCapitalize="none"
                  autoComplete={shownMode === 'signup' || shownMode === 'reset' ? 'new-password' : 'current-password'}
                  textContentType={shownMode === 'signup' || shownMode === 'reset' ? 'newPassword' : 'password'}
                  style={styles.input}
                />
              </View>
            ) : null}

            {shownMode === 'reset' ? (
              <View style={styles.field}>
                <Text style={styles.label}>Repeat the new password</Text>
                <TextInput
                  value={confirm}
                  onChangeText={setConfirm}
                  placeholder="Type it again"
                  placeholderTextColor={palette.textSoft}
                  secureTextEntry
                  autoCapitalize="none"
                  autoComplete="new-password"
                  style={styles.input}
                />
              </View>
            ) : null}

            {shownMode === 'signup' ? (
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: consent }}
                accessibilityLabel="Agree to the storage notice"
                onPress={() => setConsent((value) => !value)}
                style={styles.consentRow}
              >
                <View style={[styles.checkbox, consent && styles.checkboxOn]}>{consent ? <Text style={styles.tick}>✓</Text> : null}</View>
                <Text style={styles.consentText}>
                  I understand that my email, display name, kitchen list and short check summaries are stored on the SWANIRMIT server for my account. My answers are not sent to any AI or analytics service. I can export or delete them at any time.
                </Text>
              </Pressable>
            ) : null}

            {error ? <Text accessibilityLiveRegion="polite" style={styles.error}>{error}</Text> : null}
            {notice && !awaitingVerification ? <Text accessibilityLiveRegion="polite" style={styles.notice}>{notice}</Text> : null}

            <PrimaryButton
              label={busy ? 'Please wait…' : shownMode === 'signup' ? 'Create account' : shownMode === 'forgot' ? 'Send reset link' : shownMode === 'reset' ? 'Change password' : 'Log in'}
              disabled={busy || (shownMode === 'signup' && !consent)}
              onPress={() => void submit()}
            />

            <View style={styles.linkRow}>
              {shownMode !== 'login' ? <TextButton label="Log in" onPress={() => { clearMessages(); setChosenMode('login'); }} /> : null}
              {shownMode !== 'signup' ? <TextButton label="Create account" onPress={() => { clearMessages(); setChosenMode('signup'); }} /> : null}
              {shownMode === 'login' ? <TextButton label="Forgot password?" onPress={() => { clearMessages(); setChosenMode('forgot'); }} /> : null}
            </View>
          </Card>
        )}

        <TextButton label="Continue without an account (this device only)" onPress={() => router.replace('/home')} />
        <SafetyNote>This app provides general wellness education. It cannot diagnose symptoms, assess emergencies, or replace a qualified clinician.</SafetyNote>
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: palette.background },
  content: { gap: 22 },
  heading: { gap: 8 },
  eyebrow: { color: palette.leaf, fontFamily: font, fontSize: 9.5, fontWeight: '800', letterSpacing: 1.1 },
  title: { color: palette.forestDark, fontFamily: font, fontWeight: '800', fontSize: 32, letterSpacing: -0.7 },
  copy: { color: palette.textMuted, fontFamily: font, fontSize: 15, lineHeight: 22 },
  form: { gap: 15 },
  cardTitle: { color: palette.forestDark, fontFamily: font, fontWeight: '800', fontSize: 20 },
  formCopy: { color: palette.textMuted, fontSize: 13.5, lineHeight: 20, fontFamily: font },
  field: { gap: 7 },
  label: { color: palette.text, fontSize: 13, fontFamily: font, fontWeight: '700' },
  input: { minHeight: 50, borderWidth: 1, borderColor: palette.line, backgroundColor: '#FCFCFA', borderRadius: 13, paddingHorizontal: 14, color: palette.text, fontFamily: font, fontSize: 16 },
  consentRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', minHeight: 44 },
  checkbox: { width: 22, height: 22, borderRadius: 7, borderWidth: 1.5, borderColor: '#B7C0AC', alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  checkboxOn: { backgroundColor: palette.forest, borderColor: palette.forest },
  tick: { color: '#FFFDF7', fontWeight: '900', fontSize: 12 },
  consentText: { flex: 1, color: palette.textMuted, fontFamily: font, fontSize: 12, lineHeight: 18 },
  error: { color: palette.red, fontFamily: font, fontSize: 13, lineHeight: 19 },
  notice: { color: palette.forest, fontFamily: font, fontSize: 13, lineHeight: 19, backgroundColor: palette.leafSoft, padding: 10, borderRadius: radius.small },
  linkRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, justifyContent: 'space-between' },
});
