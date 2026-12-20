import { StyleSheet, Text, View } from 'react-native';

import { Card } from '@/components/app-ui';
import { displayFont, font, palette, radius } from '@/constants/design';
import type { EmergencyPlan, ImmediateCare } from '@/lib/wellness-engine';

/**
 * SWANIRMIT Immediate Comfort & Care.
 *
 * One calm, structured panel for all three levels:
 *   A — mild everyday discomfort
 *   B — evaluation needed, no identified emergency
 *   C — emergency action
 *
 * It never contains a preparation. Food and drink suggestions live in the
 * results screen, separated from this safety guidance. Level C never shows
 * recipe cards at all.
 */

function UrgentSection({ index, title, items, tone = 'default' }: { index: string; title: string; items: string[]; tone?: 'default' | 'danger' | 'calm' }) {
  return (
    <View style={[styles.urgentBlock, tone === 'danger' && styles.urgentBlockDanger, tone === 'calm' && styles.urgentBlockCalm]}>
      <Text style={[styles.urgentBlockTitle, tone === 'danger' && styles.urgentDangerTitle]}>{index} · {title}</Text>
      {items.map((item) => (
        <View key={item} style={styles.bulletRow}>
          <Text style={[styles.urgentBullet, tone === 'danger' && styles.urgentDangerBullet, tone === 'calm' && styles.urgentCalmBullet]}>{tone === 'danger' ? '×' : '•'}</Text>
          <Text style={styles.stepText}>{item}</Text>
        </View>
      ))}
    </View>
  );
}

function UrgentPanel({ care, firstAid }: { care: ImmediateCare; firstAid: EmergencyPlan }) {
  return (
    <View style={[styles.shell, styles.shellUrgent]}>
      <View style={styles.head}>
        <View style={[styles.levelChip, styles.levelChipUrgent]}>
          <Text style={[styles.levelChipText, styles.levelChipTextUrgent]}>LEVEL C · EMERGENCY</Text>
        </View>
        <View style={styles.callCard}>
          <Text style={styles.callEyebrow}>EMERGENCY NUMBER IN INDIA</Text>
          <Text style={styles.callNumber}>112</Text>
          <Text style={styles.callCopy}>Call now. If you are outside India, call your local emergency number. Do not delay.</Text>
        </View>
        <Text style={styles.eyebrowUrgent}>{care.eyebrow}</Text>
        <Text style={[styles.title, styles.titleUrgent]}>{care.title}</Text>
        <Text style={[styles.why, styles.whyUrgent]}>
          <Text style={styles.whyStrong}>Why this level · </Text>{care.why}
        </Text>
      </View>

      <UrgentSection index="1" title="What is happening" items={[firstAid.whatIsHappening]} />
      <UrgentSection index="2" title="What to do immediately" items={firstAid.immediate.length ? firstAid.immediate : firstAid.steps} tone="calm" />
      <UrgentSection index="3" title="What NOT to do" items={firstAid.doNot.length ? firstAid.doNot : care.avoid} tone="danger" />
      <UrgentSection index="4" title="When to call emergency services" items={firstAid.whenToCall.length ? firstAid.whenToCall : care.careArrangement} />

      <View style={styles.reassure}>
        <Text style={styles.reassureIcon}>💚</Text>
        <Text style={styles.reassureText}>{firstAid.reassurance || 'Stay with the person. Speak calmly and reassure them. Help is available. Do not delay emergency care.'}</Text>
      </View>

      <Text style={styles.footnoteUrgent}>
        This is first-aid guidance only, not a recipe or treatment. Follow your emergency dispatcher over anything written here.
      </Text>
    </View>
  );
}

export function ImmediateCarePanel({ care }: { care: ImmediateCare }) {
  if (care.level === 'C' && care.firstAid) return <UrgentPanel care={care} firstAid={care.firstAid} />;

  const clinician = care.level === 'B';
  const levelLabel = clinician ? 'LEVEL B · EVALUATION NEEDED' : 'LEVEL A · MILD DISCOMFORT';

  return (
    <View style={[styles.shell, clinician && styles.shellClinician]}>
      <View style={styles.head}>
        <View style={[styles.levelChip, clinician && styles.levelChipClinician]}>
          <Text style={[styles.levelChipText, clinician && styles.levelChipTextClinician]}>{levelLabel}</Text>
        </View>
        <Text style={[styles.eyebrow, clinician && styles.eyebrowClinician]}>{care.eyebrow}</Text>
        <Text style={styles.title}>{care.title}</Text>
        <Text style={styles.subtitle}>{care.subtitle}</Text>
        <Text style={styles.why}>
          <Text style={styles.whyStrong}>Why this level · </Text>{care.why}
        </Text>
      </View>

      <View style={styles.block}>
        <Text style={styles.blockTitle}>Comfort steps you can take now</Text>
        {care.steps.map((step, index) => (
          <View key={step.title} style={styles.numberRow}>
            <View style={styles.number}>
              <Text style={styles.numberText}>{index + 1}</Text>
            </View>
            <View style={styles.stepCopy}>
              <Text style={styles.stepTitle}>{step.title}</Text>
              <Text style={styles.stepText}>{step.detail}</Text>
            </View>
          </View>
        ))}
      </View>

      {care.avoid.length ? (
        <View style={styles.block}>
          <Text style={styles.blockTitle}>It is better to avoid</Text>
          {care.avoid.map((item) => (
            <View key={item} style={styles.bulletRow}>
              <Text style={styles.bullet}>•</Text>
              <Text style={styles.stepText}>{item}</Text>
            </View>
          ))}
        </View>
      ) : null}

      <View style={[styles.block, styles.arrangeBlock]}>
        <Text style={styles.blockTitle}>How to arrange care</Text>
        {care.careArrangement.map((item) => (
          <View key={item} style={styles.bulletRow}>
            <Text style={styles.bullet}>•</Text>
            <Text style={styles.stepText}>{item}</Text>
          </View>
        ))}
      </View>

      <View style={styles.block}>
        <Text style={styles.blockTitle}>Get help sooner if you notice</Text>
        {care.warningSigns.map((item) => (
          <View key={item} style={styles.bulletRow}>
            <Text style={styles.bulletWarning}>!</Text>
            <Text style={styles.stepText}>{item}</Text>
          </View>
        ))}
      </View>

      <Text style={styles.footnote}>These are interim comfort measures, not a cure. They do not replace assessment or prescribed treatment.</Text>
    </View>
  );
}

/** Compact version for the walkthrough demo and other summaries. */
export function ImmediateCareSummary({ care }: { care: ImmediateCare }) {
  return (
    <Card style={styles.summaryCard}>
      <Text style={styles.eyebrow}>{care.eyebrow}</Text>
      <Text style={styles.summaryTitle}>{care.title}</Text>
      <Text style={styles.subtitle}>{care.subtitle}</Text>
      <Text style={styles.summaryMeta}>
        {care.steps.length} comfort steps · {care.careArrangement.length} care-arrangement steps
        {care.firstAid ? ' · first aid included' : ''}
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  shell: { gap: 18, padding: 20, borderRadius: radius.large, backgroundColor: palette.leafSoft, borderWidth: 1, borderColor: 'rgba(92,139,60,0.22)' },
  shellClinician: { backgroundColor: palette.amberSoft, borderColor: 'rgba(162,102,27,0.24)' },
  shellUrgent: { backgroundColor: palette.redSoft, borderColor: 'rgba(168,58,50,0.32)', gap: 14 },
  head: { gap: 5 },
  levelChip: { alignSelf: 'flex-start', paddingVertical: 3, paddingHorizontal: 9, borderRadius: radius.pill, backgroundColor: 'rgba(255,253,247,0.85)', borderWidth: 1, borderColor: 'rgba(68,107,41,0.28)' },
  levelChipClinician: { borderColor: 'rgba(143,90,22,0.30)' },
  levelChipUrgent: { borderColor: 'rgba(168,58,50,0.34)' },
  levelChipText: { color: palette.leaf, fontFamily: font, fontSize: 9, fontWeight: '800', letterSpacing: 0.8 },
  levelChipTextClinician: { color: palette.amber },
  levelChipTextUrgent: { color: palette.red },
  callCard: { gap: 2, padding: 14, borderRadius: radius.medium, backgroundColor: palette.red, marginBottom: 4 },
  callEyebrow: { color: '#FFE2DD', fontFamily: font, fontSize: 9.5, fontWeight: '800', letterSpacing: 1.1 },
  callNumber: { color: '#FFFDF7', fontFamily: displayFont, fontSize: 44, lineHeight: 48, fontWeight: '800', letterSpacing: 1 },
  callCopy: { color: '#FFE9E5', fontFamily: font, fontSize: 12.5, lineHeight: 18 },
  why: { color: palette.forest, fontFamily: font, fontSize: 12, lineHeight: 17, marginTop: 2 },
  whyStrong: { fontWeight: '800', color: palette.forestDark },
  whyUrgent: { color: '#6B2522' },
  eyebrow: { color: palette.leaf, fontFamily: font, fontSize: 9.5, fontWeight: '800', letterSpacing: 1.2 },
  eyebrowClinician: { color: palette.amber },
  eyebrowUrgent: { color: palette.red, fontFamily: font, fontSize: 9.5, fontWeight: '800', letterSpacing: 1.2 },
  title: { color: palette.forestDark, fontFamily: displayFont, fontSize: 22, lineHeight: 28, fontWeight: '700', letterSpacing: -0.2 },
  titleUrgent: { color: '#6B2522', fontSize: 24, lineHeight: 30 },
  subtitle: { color: palette.forest, fontFamily: font, fontSize: 13.5, lineHeight: 20 },
  block: { gap: 10 },
  arrangeBlock: { paddingTop: 14, borderTopWidth: 1, borderTopColor: 'rgba(31,77,51,0.12)' },
  blockTitle: { color: palette.forestDark, fontFamily: font, fontSize: 12, fontWeight: '800', letterSpacing: 0.6, textTransform: 'uppercase' },
  urgentBlock: { gap: 8, padding: 14, borderRadius: radius.medium, backgroundColor: 'rgba(255,253,247,0.78)', borderWidth: 1, borderColor: 'rgba(168,58,50,0.12)' },
  urgentBlockDanger: { backgroundColor: 'rgba(255,246,244,0.9)', borderColor: 'rgba(168,58,50,0.20)' },
  urgentBlockCalm: { backgroundColor: 'rgba(255,253,247,0.92)' },
  urgentBlockTitle: { color: '#6B2522', fontFamily: font, fontSize: 11.5, fontWeight: '800', letterSpacing: 0.7, textTransform: 'uppercase' },
  urgentDangerTitle: { color: palette.red },
  urgentBullet: { color: '#6B2522', fontFamily: font, fontSize: 16, lineHeight: 20, fontWeight: '800' },
  urgentDangerBullet: { color: palette.red, fontWeight: '900' },
  urgentCalmBullet: { color: palette.forest },
  reassure: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', padding: 14, borderRadius: radius.medium, backgroundColor: '#FFFDF7', borderWidth: 1, borderColor: 'rgba(31,77,51,0.12)' },
  reassureIcon: { fontSize: 18 },
  reassureText: { flex: 1, color: palette.forestDark, fontFamily: font, fontSize: 14, lineHeight: 21, fontWeight: '700' },
  numberRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  number: { width: 25, height: 25, borderRadius: 9, backgroundColor: 'rgba(255,253,247,0.9)', alignItems: 'center', justifyContent: 'center' },
  numberText: { color: palette.forest, fontFamily: font, fontSize: 11.5, fontWeight: '800' },
  stepCopy: { flex: 1, gap: 2 },
  stepTitle: { color: palette.forestDark, fontFamily: font, fontSize: 14, fontWeight: '800', lineHeight: 20 },
  stepText: { flex: 1, color: palette.text, fontFamily: font, fontSize: 13.5, lineHeight: 20 },
  bulletRow: { flexDirection: 'row', gap: 9, alignItems: 'flex-start' },
  bullet: { color: palette.leaf, fontFamily: font, fontSize: 16, lineHeight: 20 },
  bulletWarning: { color: palette.amber, fontFamily: font, fontSize: 13, fontWeight: '900', lineHeight: 20 },
  footnote: { color: palette.forest, fontFamily: font, fontSize: 11.5, lineHeight: 17, fontStyle: 'italic' },
  footnoteUrgent: { color: '#8A4A44', fontFamily: font, fontSize: 11.5, lineHeight: 17, fontStyle: 'italic' },
  summaryCard: { gap: 5, backgroundColor: palette.leafSoft },
  summaryTitle: { color: palette.forestDark, fontFamily: displayFont, fontSize: 18, fontWeight: '700' },
  summaryMeta: { color: palette.forest, fontFamily: font, fontSize: 11.5, lineHeight: 16, marginTop: 3 },
});
