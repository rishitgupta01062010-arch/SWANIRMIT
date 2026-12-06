import { StyleSheet, Text, View } from 'react-native';

import { Card } from '@/components/app-ui';
import { displayFont, font, palette, radius } from '@/constants/design';
import type { ImmediateCare } from '@/lib/wellness-engine';

/**
 * SWANIRMIT Immediate Comfort & Care.
 *
 * One calm, structured panel for all three levels:
 *   A — mild everyday discomfort
 *   B — evaluation needed, no identified emergency
 *   C — emergency action
 *
 * It never contains a preparation. Food and drink suggestions live in the
 * results screen, separated from this safety guidance.
 */
export function ImmediateCarePanel({ care }: { care: ImmediateCare }) {
  const urgent = care.level === 'C';
  const clinician = care.level === 'B';
  const levelLabel = urgent ? 'LEVEL C · EMERGENCY' : clinician ? 'LEVEL B · EVALUATION NEEDED' : 'LEVEL A · MILD DISCOMFORT';

  return (
    <View style={[styles.shell, urgent && styles.shellUrgent, clinician && styles.shellClinician]}>
      <View style={styles.head}>
        <View style={[styles.levelChip, clinician && styles.levelChipClinician, urgent && styles.levelChipUrgent]}>
          <Text style={[styles.levelChipText, clinician && styles.levelChipTextClinician, urgent && styles.levelChipTextUrgent]}>{levelLabel}</Text>
        </View>
        <Text style={[styles.eyebrow, urgent && styles.eyebrowUrgent, clinician && styles.eyebrowClinician]}>
          {care.eyebrow}
        </Text>
        <Text style={[styles.title, urgent && styles.titleUrgent]}>{care.title}</Text>
        <Text style={[styles.subtitle, urgent && styles.subtitleUrgent]}>{care.subtitle}</Text>
        <Text style={[styles.why, urgent && styles.whyUrgent]}>
          <Text style={styles.whyStrong}>Why this level · </Text>{care.why}
        </Text>
      </View>

      {care.firstAid ? (
        <View style={[styles.block, styles.firstAid]}>
          <Text style={styles.blockTitle}>First aid while help is arranged · {care.firstAid.title}</Text>
          {care.firstAid.steps.map((step, index) => (
            <View key={step} style={styles.numberRow}>
              <View style={[styles.number, urgent && styles.numberUrgent]}>
                <Text style={[styles.numberText, urgent && styles.numberTextUrgent]}>{index + 1}</Text>
              </View>
              <Text style={styles.stepText}>{step}</Text>
            </View>
          ))}
        </View>
      ) : null}

      <View style={styles.block}>
        <Text style={styles.blockTitle}>{urgent ? 'Do not do this' : 'Comfort steps you can take now'}</Text>
        {urgent
          ? care.avoid.map((item) => (
              <View key={item} style={styles.bulletRow}>
                <Text style={styles.bulletUrgent}>×</Text>
                <Text style={styles.stepText}>{item}</Text>
              </View>
            ))
          : care.steps.map((step, index) => (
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

      {!urgent && care.avoid.length ? (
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
        <Text style={styles.blockTitle}>{urgent ? 'While help is on the way' : 'How to arrange care'}</Text>
        {care.careArrangement.map((item) => (
          <View key={item} style={styles.bulletRow}>
            <Text style={styles.bullet}>•</Text>
            <Text style={styles.stepText}>{item}</Text>
          </View>
        ))}
      </View>

      {!urgent ? (
        <View style={styles.block}>
          <Text style={styles.blockTitle}>Get help sooner if you notice</Text>
          {care.warningSigns.map((item) => (
            <View key={item} style={styles.bulletRow}>
              <Text style={styles.bulletWarning}>!</Text>
              <Text style={styles.stepText}>{item}</Text>
            </View>
          ))}
        </View>
      ) : null}

      <Text style={[styles.footnote, urgent && styles.footnoteUrgent]}>
        {urgent
          ? 'This is first-aid guidance only. Follow your emergency dispatcher over anything written here.'
          : 'These are interim comfort measures, not a cure. They do not replace assessment or prescribed treatment.'}
      </Text>
    </View>
  );
}

/** Compact version for the judge demo and other summaries. */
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
  shell: {
    gap: 18,
    padding: 20,
    borderRadius: radius.large,
    backgroundColor: palette.leafSoft,
    borderWidth: 1,
    borderColor: 'rgba(92,139,60,0.22)',
  },
  shellClinician: { backgroundColor: palette.amberSoft, borderColor: 'rgba(162,102,27,0.24)' },
  shellUrgent: { backgroundColor: palette.redSoft, borderColor: 'rgba(168,58,50,0.30)' },
  head: { gap: 5 },
  levelChip: { alignSelf: 'flex-start', paddingVertical: 3, paddingHorizontal: 9, borderRadius: radius.pill, backgroundColor: 'rgba(255,253,247,0.85)', borderWidth: 1, borderColor: 'rgba(68,107,41,0.28)' },
  levelChipClinician: { borderColor: 'rgba(143,90,22,0.30)' },
  levelChipUrgent: { borderColor: 'rgba(168,58,50,0.34)' },
  levelChipText: { color: palette.leaf, fontFamily: font, fontSize: 9, fontWeight: '800', letterSpacing: 0.8 },
  levelChipTextClinician: { color: palette.amber },
  levelChipTextUrgent: { color: palette.red },
  why: { color: palette.forest, fontFamily: font, fontSize: 12, lineHeight: 17, marginTop: 2 },
  whyStrong: { fontWeight: '800', color: palette.forestDark },
  whyUrgent: { color: '#6B2522' },
  eyebrow: { color: palette.leaf, fontFamily: font, fontSize: 9.5, fontWeight: '800', letterSpacing: 1.2 },
  eyebrowClinician: { color: palette.amber },
  eyebrowUrgent: { color: palette.red },
  title: { color: palette.forestDark, fontFamily: displayFont, fontSize: 22, lineHeight: 28, fontWeight: '700', letterSpacing: -0.2 },
  titleUrgent: { color: '#6B2522' },
  subtitle: { color: palette.forest, fontFamily: font, fontSize: 13.5, lineHeight: 20 },
  subtitleUrgent: { color: '#6B2522' },
  block: { gap: 10 },
  arrangeBlock: { paddingTop: 14, borderTopWidth: 1, borderTopColor: 'rgba(31,77,51,0.12)' },
  blockTitle: { color: palette.forestDark, fontFamily: font, fontSize: 12, fontWeight: '800', letterSpacing: 0.6, textTransform: 'uppercase' },
  firstAid: { padding: 14, borderRadius: radius.medium, backgroundColor: 'rgba(255,253,247,0.72)' },
  numberRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  number: { width: 25, height: 25, borderRadius: 9, backgroundColor: 'rgba(255,253,247,0.9)', alignItems: 'center', justifyContent: 'center' },
  numberUrgent: { backgroundColor: '#F4CEC8' },
  numberText: { color: palette.forest, fontFamily: font, fontSize: 11.5, fontWeight: '800' },
  numberTextUrgent: { color: palette.red },
  stepCopy: { flex: 1, gap: 2 },
  stepTitle: { color: palette.forestDark, fontFamily: font, fontSize: 14, fontWeight: '800', lineHeight: 20 },
  stepText: { flex: 1, color: palette.text, fontFamily: font, fontSize: 13.5, lineHeight: 20 },
  bulletRow: { flexDirection: 'row', gap: 9, alignItems: 'flex-start' },
  bullet: { color: palette.leaf, fontFamily: font, fontSize: 16, lineHeight: 20 },
  bulletWarning: { color: palette.amber, fontFamily: font, fontSize: 13, fontWeight: '900', lineHeight: 20 },
  bulletUrgent: { color: palette.red, fontFamily: font, fontSize: 17, fontWeight: '900', lineHeight: 20 },
  footnote: { color: palette.forest, fontFamily: font, fontSize: 11.5, lineHeight: 17, fontStyle: 'italic' },
  footnoteUrgent: { color: '#8A4A44' },
  summaryCard: { gap: 5, backgroundColor: palette.leafSoft },
  summaryTitle: { color: palette.forestDark, fontFamily: displayFont, fontSize: 18, fontWeight: '700' },
  summaryMeta: { color: palette.forest, fontFamily: font, fontSize: 11.5, lineHeight: 16, marginTop: 3 },
});
