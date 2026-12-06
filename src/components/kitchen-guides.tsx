import { StyleSheet, Text, View } from 'react-native';

import { font, palette, radius } from '@/constants/design';
import {
  getMeasurement,
  INGREDIENT_PREP,
  MEASUREMENTS,
  quantitiesForIngredient,
  type GuideRef,
  type MeasurementId,
  type PrepShape,
} from '@/lib/kitchen-guides';
import type { Recipe } from '@/lib/wellness-engine';

export type { GuideRef };

/** Four slots, each one quarter teaspoon, filled to show relative size. */
function MeasurePreview({ id }: { id: MeasurementId }) {
  if (id === 'pinch') {
    return (
      <View style={styles.pinchRow}>
        {[4, 7, 5, 8, 4].map((size, index) => (
          <View key={index} style={[styles.speck, { width: size, height: size, borderRadius: size / 2 }]} />
        ))}
      </View>
    );
  }
  if (id === 'cup') {
    return (
      <View style={styles.cup}>
        <View style={styles.cupFill} />
      </View>
    );
  }
  const lanes = id === 'tablespoon' ? 3 : 1;
  const filled = id === 'quarter-teaspoon' ? 1 : id === 'half-teaspoon' ? 2 : 4;
  return (
    <View style={styles.lanes}>
      {Array.from({ length: lanes }, (_, lane) => (
        <View key={lane} style={styles.lane}>
          {[0, 1, 2, 3].map((slot) => (
            <View key={slot} style={[styles.slot, slot < filled && styles.slotFilled]} />
          ))}
        </View>
      ))}
    </View>
  );
}

function ShapeIcon({ shape }: { shape: PrepShape }) {
  return <View style={styles.shapeTile}>{renderShape(shape)}</View>;
}

function renderShape(shape: PrepShape) {
  if (shape === 'root-whole') {
    return (
      <View style={styles.wholeRoot}>
        <View style={styles.rootNub} />
      </View>
    );
  }
  if (shape === 'root-sliced') {
    return (
      <View style={styles.shapeRow}>
        {[0, 1, 2, 3].map((index) => (
          <View key={index} style={styles.slice} />
        ))}
      </View>
    );
  }
  if (shape === 'root-crushed') {
    return (
      <View style={styles.crumbGrid}>
        {[0, 1, 2, 3, 4, 5].map((index) => (
          <View key={index} style={styles.crumb} />
        ))}
      </View>
    );
  }
  if (shape === 'citrus-wedge') {
    return (
      <View style={styles.wedge}>
        <View style={styles.pip} />
      </View>
    );
  }
  if (shape === 'leaves') {
    return (
      <View style={styles.shapeRow}>
        {[-18, 0, 18].map((angle) => (
          <View key={angle} style={[styles.leaf, { transform: [{ rotate: `${angle}deg` }] }]} />
        ))}
      </View>
    );
  }
  if (shape === 'seeds') {
    return (
      <View style={styles.seedGrid}>
        {[0, 1, 2, 3, 4, 5].map((index) => (
          <View key={index} style={styles.seed} />
        ))}
      </View>
    );
  }
  if (shape === 'pinch') {
    return (
      <View style={styles.pinchRow}>
        {[3, 5, 4].map((size, index) => (
          <View key={index} style={[styles.speck, { width: size, height: size, borderRadius: size / 2 }]} />
        ))}
      </View>
    );
  }
  if (shape === 'spoon') {
    return (
      <View style={styles.spoon}>
        <View style={styles.spoonBowl}>
          <View style={styles.spoonFill} />
        </View>
        <View style={styles.spoonHandle} />
      </View>
    );
  }
  if (shape === 'ground') {
    return (
      <View style={styles.groundGrid}>
        {[0, 1, 2, 3, 4, 5, 6, 7].map((index) => (
          <View key={index} style={styles.groundSpeck} />
        ))}
      </View>
    );
  }
  return (
    <View style={styles.miniCup}>
      <View style={styles.miniCupFill} />
    </View>
  );
}

function MeasurementCard({ id, highlight }: { id: MeasurementId; highlight: boolean }) {
  const measurement = getMeasurement(id);
  if (!measurement) return null;
  return (
    <View style={[styles.measureCard, highlight && styles.measureHighlight]}>
      <Text style={styles.measureLabel}>{measurement.label}</Text>
      <Text style={styles.measureAmount}>{measurement.amount}</Text>
      <MeasurePreview id={measurement.id} />
      <Text style={styles.measureTip}>{measurement.tip}</Text>
    </View>
  );
}

export function MeasurementGuide({ highlight }: { highlight?: MeasurementId }) {
  return (
    <View style={styles.grid}>
      {MEASUREMENTS.map((measurement) => (
        <MeasurementCard key={measurement.id} id={measurement.id} highlight={measurement.id === highlight} />
      ))}
    </View>
  );
}

function IngredientCard({ ingredient, recipe }: { ingredient: string; recipe: Recipe }) {
  const prep = INGREDIENT_PREP[ingredient];
  if (!prep) return null;
  const amounts = quantitiesForIngredient(recipe, ingredient);
  return (
    <View style={styles.prepCard}>
      <Text style={styles.prepTitle}>{prep.title}</Text>
      {amounts.length ? <Text style={styles.prepAmount}>In this recipe · {amounts.join(' + ')}</Text> : null}
      <View style={styles.forms}>
        {prep.forms.map((form) => (
          <View key={`${form.shape}-${form.label}`} style={styles.formRow}>
            <ShapeIcon shape={form.shape} />
            <View style={styles.formCopy}>
              <Text style={styles.formLabel}>{form.label}</Text>
              <Text style={styles.formDetail}>{form.detail}</Text>
            </View>
          </View>
        ))}
      </View>
      <View style={styles.steps}>
        {prep.steps.map((step, index) => (
          <View key={step} style={styles.stepRow}>
            <Text style={styles.stepNumber}>{index + 1}</Text>
            <Text style={styles.stepText}>{step}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

export function IngredientGuide({ recipe }: { recipe: Recipe }) {
  return (
    <View style={styles.prepList}>
      {recipe.ingredients.map((ingredient) => (
        <IngredientCard key={ingredient} ingredient={ingredient} recipe={recipe} />
      ))}
    </View>
  );
}

/** Compact visual shown inside an assistant reply. */
export function GuidePreview({ guide }: { guide: GuideRef }) {
  if (guide.kind === 'measurement') {
    const measurement = getMeasurement(guide.id);
    if (!measurement) return null;
    return (
      <View style={styles.preview}>
        <View style={styles.previewVisual}>
          <MeasurePreview id={measurement.id} />
        </View>
        <View style={styles.previewCopy}>
          <Text style={styles.previewTitle}>
            {measurement.label} · {measurement.amount}
          </Text>
          <Text style={styles.previewText}>{measurement.tip}</Text>
        </View>
      </View>
    );
  }
  const prep = INGREDIENT_PREP[guide.id];
  if (!prep) return null;
  return (
    <View style={styles.preview}>
      <View style={styles.previewForms}>
        {prep.forms.map((form) => (
          <View key={`${form.shape}-${form.label}`} style={styles.previewForm}>
            <ShapeIcon shape={form.shape} />
            <Text style={styles.previewFormLabel}>{form.label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  measureCard: {
    flexGrow: 1,
    flexBasis: '46%',
    gap: 6,
    padding: 12,
    borderRadius: radius.medium,
    backgroundColor: '#FBFCF8',
    borderWidth: 1,
    borderColor: palette.line,
  },
  measureHighlight: { borderColor: palette.forest, backgroundColor: palette.surfaceMuted },
  measureLabel: { color: palette.forestDark, fontFamily: font, fontSize: 14, fontWeight: '800' },
  measureAmount: { color: palette.textMuted, fontFamily: font, fontSize: 11 },
  measureTip: { color: palette.textMuted, fontFamily: font, fontSize: 11, lineHeight: 15 },
  lanes: { gap: 3, paddingVertical: 4 },
  lane: { flexDirection: 'row', gap: 3 },
  slot: { flex: 1, height: 8, borderRadius: 4, backgroundColor: '#E8EDE3' },
  slotFilled: { backgroundColor: palette.sageDeep },
  pinchRow: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 24 },
  speck: { backgroundColor: palette.sageDeep },
  cup: {
    width: 40,
    height: 46,
    borderWidth: 2,
    borderColor: palette.sageDeep,
    borderBottomLeftRadius: 10,
    borderBottomRightRadius: 10,
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
    padding: 3,
    justifyContent: 'flex-end',
  },
  cupFill: { height: '74%', borderRadius: 4, backgroundColor: palette.forest, opacity: 0.85 },
  prepList: { gap: 10 },
  prepCard: { gap: 10, padding: 13, borderRadius: radius.medium, backgroundColor: '#FBFCF8', borderWidth: 1, borderColor: palette.line },
  prepTitle: { color: palette.forestDark, fontFamily: font, fontSize: 14, fontWeight: '800' },
  prepAmount: { color: palette.forest, fontFamily: font, fontSize: 11, fontWeight: '700' },
  forms: { gap: 8 },
  formRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  formCopy: { flex: 1, gap: 1 },
  formLabel: { color: palette.text, fontFamily: font, fontSize: 12.5, fontWeight: '700' },
  formDetail: { color: palette.textMuted, fontFamily: font, fontSize: 11.5, lineHeight: 16 },
  shapeTile: { width: 46, height: 30, borderRadius: 9, backgroundColor: palette.surfaceMuted, alignItems: 'center', justifyContent: 'center' },
  shapeRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  wholeRoot: { width: 34, height: 11, borderRadius: 6, backgroundColor: '#B9926A', alignItems: 'flex-end' },
  rootNub: { width: 5, height: 5, borderRadius: 3, backgroundColor: '#8F6B47', marginRight: 2 },
  slice: { width: 3.5, height: 16, borderRadius: 2, backgroundColor: '#C9A47C' },
  crumbGrid: { flexDirection: 'row', flexWrap: 'wrap', width: 26, gap: 3 },
  crumb: { width: 6, height: 6, borderRadius: 2, backgroundColor: '#C9A47C' },
  wedge: {
    width: 26,
    height: 13,
    borderTopLeftRadius: 13,
    borderTopRightRadius: 13,
    backgroundColor: '#EFC94C',
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 2,
  },
  pip: { width: 3, height: 4, borderRadius: 2, backgroundColor: '#D8AE2E' },
  leaf: { width: 9, height: 15, borderRadius: 9, backgroundColor: '#7FA97A' },
  seedGrid: { flexDirection: 'row', flexWrap: 'wrap', width: 24, gap: 4 },
  seed: { width: 5, height: 8, borderRadius: 3, backgroundColor: '#B08B57' },
  spoon: { flexDirection: 'row', alignItems: 'center', gap: 1 },
  spoonBowl: { width: 16, height: 12, borderRadius: 8, borderWidth: 1.5, borderColor: '#C7A063', justifyContent: 'flex-end', overflow: 'hidden' },
  spoonFill: { height: 6, backgroundColor: '#D9A227' },
  spoonHandle: { width: 12, height: 2.5, borderRadius: 2, backgroundColor: '#C7A063' },
  groundGrid: { flexDirection: 'row', flexWrap: 'wrap', width: 24, gap: 3 },
  groundSpeck: { width: 3, height: 3, borderRadius: 1.5, backgroundColor: '#6B5A45' },
  miniCup: {
    width: 22,
    height: 26,
    borderWidth: 2,
    borderColor: palette.sageDeep,
    borderBottomLeftRadius: 6,
    borderBottomRightRadius: 6,
    padding: 2,
    justifyContent: 'flex-end',
  },
  miniCupFill: { height: '70%', borderRadius: 2, backgroundColor: palette.forest, opacity: 0.85 },
  steps: { gap: 6 },
  stepRow: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  stepNumber: { color: palette.forest, fontFamily: font, fontSize: 11, fontWeight: '800', lineHeight: 17 },
  stepText: { flex: 1, color: palette.textMuted, fontFamily: font, fontSize: 12.5, lineHeight: 18 },
  preview: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: radius.small, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: palette.line },
  previewVisual: { minWidth: 52 },
  previewCopy: { flex: 1, gap: 2 },
  previewForms: { flexDirection: 'row', gap: 6 },
  previewForm: { alignItems: 'center', gap: 2, width: 52 },
  previewFormLabel: { color: palette.textMuted, fontFamily: font, fontSize: 9, textAlign: 'center' },
  previewTitle: { color: palette.forestDark, fontFamily: font, fontSize: 12, fontWeight: '800' },
  previewText: { flex: 1, color: palette.textMuted, fontFamily: font, fontSize: 11, lineHeight: 15 },
});
