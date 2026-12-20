import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Card, PrimaryButton, SafetyNote, Screen, TextButton } from '@/components/app-ui';
import { displayFont, font, palette, radius } from '@/constants/design';
import { canReopenCheck, describeCheck, formatCheckDateTime, levelLabel, useApp } from '@/context/app-context';
import type { CheckRecord } from '@/lib/history';

function RecordCard({ record, onDelete }: { record: CheckRecord; onDelete: () => void }) {
  const { reopenCheck } = useApp();
  const [confirm, setConfirm] = useState(false);
  const summary = describeCheck(record);
  const reopenable = canReopenCheck(record);

  const reopen = () => {
    if (reopenCheck(record)) router.push('/results');
  };

  return (
    <Card style={styles.record}>
      <View style={styles.recordTop}>
        <View style={[styles.status, summary.tone === 'urgent' && styles.statusUrgent, summary.tone === 'clinician' && styles.statusClinician, summary.tone === 'empty' && styles.statusEmpty]}>
          <Text style={styles.statusText}>{summary.mark}</Text>
        </View>
        <View style={styles.body}>
          <Text style={styles.date}>{formatCheckDateTime(record.createdAt)}</Text>
          <Text style={styles.recordTitle}>{summary.status}</Text>
          <Text style={styles.recordDetail}>{summary.detail}</Text>
          <View style={styles.metaRow}>
            <View style={[styles.levelChip, record.level === 'C' && styles.levelChipUrgent, record.level === 'B' && styles.levelChipClinician]}>
              <Text style={[styles.levelChipText, record.level === 'C' && styles.levelChipTextUrgent, record.level === 'B' && styles.levelChipTextClinician]}>{levelLabel(record.level)}</Text>
            </View>
          </View>
          {record.guidance ? <Text style={styles.guidance}>{record.guidance}</Text> : null}
        </View>
      </View>

      {confirm ? (
        <View style={styles.confirmBlock}>
          <Text style={styles.confirmText}>Delete this saved check from this device?</Text>
          <View style={styles.confirmRow}>
            <View style={styles.half}><PrimaryButton label="Cancel" tone="light" onPress={() => setConfirm(false)} /></View>
            <View style={styles.half}><PrimaryButton label="Delete record" tone="danger" onPress={onDelete} /></View>
          </View>
        </View>
      ) : (
        <View style={styles.recordActions}>
          {reopenable ? (
            <Pressable accessibilityRole="button" accessibilityLabel={`Reopen result: ${summary.status}`} onPress={reopen} style={({ pressed }) => [styles.actionButton, pressed && styles.pressed]}>
              <Text style={styles.actionPrimary}>Reopen result</Text>
            </Pressable>
          ) : (
            <Text style={styles.legacyNote}>Saved before answers were kept. Start a new check to see this guidance again.</Text>
          )}
          <Pressable accessibilityRole="button" accessibilityLabel={`Delete saved check: ${summary.status}`} onPress={() => setConfirm(true)} style={({ pressed }) => [styles.actionButton, pressed && styles.pressed]}>
            <Text style={styles.actionDelete}>Delete</Text>
          </Pressable>
        </View>
      )}
    </Card>
  );
}

export default function HistoryScreen() {
  const { history, deleteHistoryRecord, clearHistory, startFreshCheck, ready } = useApp();
  const [confirming, setConfirming] = useState(false);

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
        <Text style={styles.eyebrow}>SAVED ON THIS DEVICE ONLY</Text>
        <Text style={styles.title}>Your recent checks</Text>
        <Text style={styles.copy}>
          The last 50 checks are kept only in this browser. No account is needed, and nothing is shared with other visitors.
        </Text>
      </View>

      {history.length ? (
        <View style={styles.list}>
          {history.map((record) => (
            <RecordCard key={record.id} record={record} onDelete={() => void deleteHistoryRecord(record.id)} />
          ))}
        </View>
      ) : (
        <Card style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>Nothing saved yet</Text>
          <Text style={styles.emptyCopy}>
            When you finish a wellness check, it appears here — the date and time, symptoms, care level, suggested preparations and guidance.
          </Text>
          <PrimaryButton label="Start Wellness Check" tone="light" onPress={() => { startFreshCheck(); router.push('/questionnaire'); }} />
        </Card>
      )}

      {history.length ? (
        <Card style={styles.clearCard}>
          <Text style={styles.clearTitle}>Clear this history</Text>
          <Text style={styles.clearCopy}>
            Removes all saved checks from this browser. Your kitchen list and favourites stay as they are.
          </Text>
          {confirming ? (
            <View style={styles.confirmBlock}>
              <Text style={styles.confirmText}>Clear all {history.length} saved checks?</Text>
              <View style={styles.confirmRow}>
                <View style={styles.half}><PrimaryButton label="Cancel" tone="light" onPress={() => setConfirming(false)} /></View>
                <View style={styles.half}><PrimaryButton label="Yes, clear all" tone="danger" onPress={() => { void clearHistory(); setConfirming(false); }} /></View>
              </View>
            </View>
          ) : (
            <TextButton label="Clear all history" onPress={() => setConfirming(true)} />
          )}
        </Card>
      ) : null}

      <Card style={styles.privacyCard}>
        <Text style={styles.privacyTitle}>Privacy notice</Text>
        <Text style={styles.privacyText}>
          Saved checks stay in this browser only. They are not sent to SWANIRMIT or any analytics service, and your answers are never put in the web address. Anyone using this device can open this page — clear history before sharing the device.
        </Text>
      </Card>

      <SafetyNote>These records are not a medical record and should not be used to make treatment decisions.</SafetyNote>
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { gap: 7 },
  eyebrow: { color: palette.leaf, fontFamily: font, fontSize: 10, letterSpacing: 1.1, fontWeight: '800' },
  title: { color: palette.forestDark, fontFamily: displayFont, fontSize: 30, lineHeight: 36, fontWeight: '700', letterSpacing: -0.5 },
  copy: { color: palette.textMuted, fontFamily: font, fontSize: 14, lineHeight: 21 },
  list: { gap: 11 },
  record: { gap: 11, padding: 15 },
  recordTop: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  status: { width: 33, height: 33, borderRadius: 12, backgroundColor: palette.sage, justifyContent: 'center', alignItems: 'center' },
  statusUrgent: { backgroundColor: palette.redSoft },
  statusClinician: { backgroundColor: palette.amberSoft },
  statusEmpty: { backgroundColor: palette.surfaceMuted },
  statusText: { color: palette.forest, fontSize: 15, fontWeight: '900' },
  body: { flex: 1, gap: 4 },
  date: { color: palette.textSoft, fontFamily: font, fontSize: 11.5, fontWeight: '700', letterSpacing: 0.2 },
  recordTitle: { color: palette.forestDark, fontFamily: font, fontSize: 15, fontWeight: '800', lineHeight: 20 },
  recordDetail: { color: palette.textMuted, fontFamily: font, fontSize: 13, lineHeight: 18 },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 3 },
  levelChip: { paddingVertical: 4, paddingHorizontal: 9, borderRadius: radius.pill, backgroundColor: palette.leafSoft, borderWidth: 1, borderColor: 'rgba(92,139,60,0.20)' },
  levelChipClinician: { backgroundColor: palette.amberSoft, borderColor: 'rgba(162,102,27,0.22)' },
  levelChipUrgent: { backgroundColor: palette.redSoft, borderColor: 'rgba(168,58,50,0.24)' },
  levelChipText: { color: palette.forest, fontFamily: font, fontSize: 10, fontWeight: '800', letterSpacing: 0.3 },
  levelChipTextClinician: { color: palette.amber },
  levelChipTextUrgent: { color: palette.red },
  guidance: { color: palette.text, fontFamily: font, fontSize: 12.5, lineHeight: 18, marginTop: 2 },
  recordActions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, borderTopWidth: 1, borderTopColor: palette.line, paddingTop: 9 },
  actionButton: { minHeight: 40, justifyContent: 'center', paddingVertical: 8, paddingHorizontal: 12, borderRadius: radius.small, backgroundColor: palette.cream, borderWidth: 1, borderColor: palette.line },
  actionPrimary: { color: palette.forest, fontFamily: font, fontSize: 12.5, fontWeight: '800' },
  actionDelete: { color: palette.red, fontFamily: font, fontSize: 12.5, fontWeight: '800' },
  legacyNote: { flex: 1, minWidth: 160, color: palette.textMuted, fontFamily: font, fontSize: 11.5, lineHeight: 16 },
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
  privacyCard: { gap: 6, backgroundColor: palette.surfaceMuted },
  privacyTitle: { color: palette.forestDark, fontFamily: displayFont, fontSize: 15, fontWeight: '700' },
  privacyText: { color: palette.textMuted, fontFamily: font, fontSize: 12.5, lineHeight: 18 },
  pressed: { opacity: 0.72 },
});
