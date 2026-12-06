import { StyleSheet, Text, View } from 'react-native';

import { displayFont, font, palette, radius } from '@/constants/design';

/**
 * A small, consistent illustration tile for an ingredient.
 *
 * There is no stock photography in the app, so each ingredient gets a crafted
 * tile built from the brand palette plus its everyday kitchen symbol. It stays
 * crisp, works offline and never pretends to be a photograph of the ingredient.
 */
export function IngredientArt({
  icon,
  tone,
  size = 64,
  label,
}: {
  icon: string;
  tone: { background: string; accent: string };
  size?: number;
  label?: string;
}) {
  return (
    <View
      accessible={false}
      style={[artStyles.tile, { width: size, height: size, borderRadius: size * 0.32, backgroundColor: tone.background }]}
    >
      <View
        style={[
          artStyles.blob,
          { width: size * 0.74, height: size * 0.74, borderRadius: size * 0.37, backgroundColor: tone.accent, opacity: 0.16 },
        ]}
      />
      <Text accessibilityLabel={label} style={{ fontSize: size * 0.46, lineHeight: size * 0.58 }}>{icon}</Text>
      <View style={[artStyles.accentLine, { backgroundColor: tone.accent, width: size * 0.28 }]} />
    </View>
  );
}

const artStyles = StyleSheet.create({
  tile: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  blob: { position: 'absolute', top: '12%', left: '13%' },
  accentLine: { position: 'absolute', bottom: 8, height: 2.5, borderRadius: 2, opacity: 0.55 },
});

export type KnowledgeKind = 'traditional' | 'food' | 'general' | 'safety';

const KNOWLEDGE_COPY: Record<Exclude<KnowledgeKind, 'safety'>, { label: string; detail: string }> = {
  traditional: {
    label: 'Traditional use',
    detail: 'Describes what households have commonly done. It is not proof of a medical effect.',
  },
  food: {
    label: 'Food & comfort',
    detail: 'An ordinary kitchen preparation or comfort practice, not a treatment.',
  },
  general: {
    label: 'General wellness',
    detail: 'Everyday, low-risk guidance such as rest, water and regular meals.',
  },
};

/** Distinguishes traditional knowledge from everyday food and general guidance. */
export function KnowledgeTag({ kind }: { kind: Exclude<KnowledgeKind, 'safety'> }) {
  const copy = KNOWLEDGE_COPY[kind];
  return (
    <View style={[styles.tag, kind === 'traditional' && styles.tagTraditional, kind === 'general' && styles.tagGeneral]}>
      <View style={[styles.dot, kind === 'traditional' && styles.dotTraditional, kind === 'general' && styles.dotGeneral]} />
      <View style={styles.tagCopy}>
        <Text style={styles.tagLabel}>{copy.label}</Text>
        <Text style={styles.tagDetail}>{copy.detail}</Text>
      </View>
    </View>
  );
}

/** How SWANIRMIT labels knowledge, shown once on the Explore screen and About. */
export function KnowledgeLegend() {
  return (
    <View style={styles.legend}>
      <Text style={styles.legendTitle}>How to read the knowledge here</Text>
      <View style={styles.legendRow}>
        <View style={[styles.dot, styles.dotTraditional]} />
        <Text style={styles.legendText}><Text style={styles.legendStrong}>Traditional use</Text> — common household practice, not medical evidence.</Text>
      </View>
      <View style={styles.legendRow}>
        <View style={styles.dot} />
        <Text style={styles.legendText}><Text style={styles.legendStrong}>Food & comfort</Text> — an ordinary preparation, not a treatment.</Text>
      </View>
      <View style={styles.legendRow}>
        <View style={[styles.dot, styles.dotGeneral]} />
        <Text style={styles.legendText}><Text style={styles.legendStrong}>General wellness</Text> — low-risk everyday guidance such as rest and water.</Text>
      </View>
      <Text style={styles.legendFoot}>SWANIRMIT does not claim that any preparation cures a disease, boosts immunity or replaces medicine.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tag: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, padding: 10, borderRadius: radius.medium, backgroundColor: palette.surfaceMuted, borderWidth: 1, borderColor: palette.line },
  tagTraditional: { backgroundColor: palette.brownSoft, borderColor: 'rgba(122,78,44,0.16)' },
  tagGeneral: { backgroundColor: palette.leafSoft, borderColor: 'rgba(92,139,60,0.18)' },
  tagCopy: { flex: 1, gap: 1 },
  tagLabel: { color: palette.forestDark, fontFamily: font, fontSize: 11, fontWeight: '800', letterSpacing: 0.4 },
  tagDetail: { color: palette.textMuted, fontFamily: font, fontSize: 11.5, lineHeight: 16 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: palette.leaf, marginTop: 4 },
  dotTraditional: { backgroundColor: palette.brown },
  dotGeneral: { backgroundColor: palette.sageDeep },
  legend: { gap: 9 },
  legendTitle: { color: palette.forestDark, fontFamily: displayFont, fontSize: 16, fontWeight: '700' },
  legendRow: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  legendText: { flex: 1, color: palette.textMuted, fontFamily: font, fontSize: 12.5, lineHeight: 18 },
  legendStrong: { color: palette.forestDark, fontWeight: '800' },
  legendFoot: { color: palette.textMuted, fontFamily: font, fontSize: 11.5, lineHeight: 17, fontStyle: 'italic' },
});
