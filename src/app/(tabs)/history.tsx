import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Card, PrimaryButton, SafetyNote, Screen, TextButton } from '@/components/app-ui';
import { displayFont, font, palette } from '@/constants/design';
import { describeCheck, useApp } from '@/context/app-context';

export default function HistoryScreen() {
  const { history, clearHistory, startFreshCheck, account, ready } = useApp();
  const [confirming, setConfirming] = useState(false);

  // Wait for local data and the account session to load before showing the
  // list, so a signed-in visitor never sees an empty history for a moment.
  if (!ready) {
    return (
      <Screen>
        <View style={styles.heading}>
          <Text style={styles.eyebrow}>YOUR CHECKS</Text>
          <Text style={styles.title}>Opening your saved checks…</Text>
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <View style={styles.heading}>
        <Text style={styles.eyebrow}>{account ? 'YOUR ACCOUNT HISTORY' : 'SAVED ON THIS DEVICE'}</Text>
        <Text style={styles.title}>Your recent checks</Text>
        <Text style={styles.copy}>{account ? 'Your saved checks are kept with your account.' : 'The last 12 checks are kept locally in this browser or device.'}</Text>
      </View>

      {history.length ? (
        <View style={styles.list}>
          {history.map((record) => {
            const summary = describeCheck(record);
            return (
              <Card key={record.id} style={styles.record}>
                <View style={[styles.status, summary.tone === 'urgent' && styles.statusUrgent, summary.tone === 'clinician' && styles.statusClinician, summary.tone === 'empty' && styles.statusEmpty]}>
                  <Text style={styles.statusText}>{summary.mark}</Text>
                </View>
                <View style={styles.body}>
                  <Text style={styles.recordTitle}>{summary.status}</Text>
                  <Text style={styles.recordDetail}>{summary.detail}</Text>
                  <Text style={styles.date}>{record.createdAt}</Text>
                </View>
              </Card>
            );
          })}
        </View>
      ) : (
        <Card style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>Nothing saved yet</Text>
          <Text style={styles.emptyCopy}>
            When you finish a wellness check, a short summary appears here — the symptoms you chose, the care level and the
            preparations that were suggested or withheld.
          </Text>
          <PrimaryButton label="Start a wellness check" tone="light" onPress={() => { startFreshCheck(); router.push('/questionnaire'); }} />
        </Card>
      )}

      {history.length ? (
        <Card style={styles.clearCard}>
          <Text style={styles.clearTitle}>Clear this history</Text>
          <Text style={styles.clearCopy}>
            Removes the saved check summaries {account ? 'from your account' : 'from this device'}. Your profile and kitchen list stay as they are.
          </Text>
          {confirming ? (
            <View style={styles.confirmBlock}>
              <Text style={styles.confirmText}>Clear all {history.length} saved checks?</Text>
              <View style={styles.confirmRow}>
                <View style={styles.half}><PrimaryButton label="Cancel" tone="light" onPress={() => setConfirming(false)} /></View>
                <View style={styles.half}><PrimaryButton label="Yes, clear" tone="danger" onPress={() => { void clearHistory(); setConfirming(false); }} /></View>
              </View>
            </View>
          ) : (
            <TextButton label="Clear history" onPress={() => setConfirming(true)} />
          )}
        </Card>
      ) : null}

      <SafetyNote>These records are not a medical record and should not be used to make treatment decisions.</SafetyNote>
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { gap: 7 },
  eyebrow: { color: palette.leaf, fontFamily: font, fontSize: 10, letterSpacing: 1.1, fontWeight: '800' },
  title: { color: palette.forestDark, fontFamily: displayFont, fontSize: 30, lineHeight: 36, fontWeight: '700', letterSpacing: -0.5 },
  copy: { color: palette.textMuted, fontFamily: font, fontSize: 14, lineHeight: 21 },
  list: { gap: 10 },
  record: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', padding: 15 },
  status: { width: 31, height: 31, borderRadius: 11, backgroundColor: palette.sage, justifyContent: 'center', alignItems: 'center' },
  statusUrgent: { backgroundColor: palette.redSoft },
  statusClinician: { backgroundColor: palette.amberSoft },
  statusEmpty: { backgroundColor: palette.surfaceMuted },
  statusText: { color: palette.forest, fontSize: 15, fontWeight: '900' },
  body: { flex: 1, gap: 4 },
  recordTitle: { color: palette.text, fontFamily: font, fontSize: 15, fontWeight: '800' },
  recordDetail: { color: palette.textMuted, fontFamily: font, fontSize: 13, lineHeight: 18 },
  date: { color: palette.textSoft, fontFamily: font, fontSize: 12, marginTop: 2 },
  emptyCard: { gap: 11 },
  emptyTitle: { color: palette.forestDark, fontFamily: displayFont, fontSize: 18, fontWeight: '700' },
  emptyCopy: { color: palette.textMuted, fontFamily: font, fontSize: 13.5, lineHeight: 20 },
  clearCard: { gap: 8, backgroundColor: palette.cream },
  clearTitle: { color: palette.forestDark, fontFamily: displayFont, fontSize: 16, fontWeight: '700' },
  clearCopy: { color: palette.textMuted, fontFamily: font, fontSize: 12.5, lineHeight: 18 },
  confirmBlock: { gap: 9 },
  confirmText: { color: palette.text, fontFamily: font, fontSize: 13, fontWeight: '700' },
  confirmRow: { flexDirection: 'row', gap: 9 },
  half: { flex: 1 },
});
