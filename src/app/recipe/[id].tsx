import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BackButton, Card, Pill, PrimaryButton, SafetyNote, Screen, TextButton } from '@/components/app-ui';
import { IngredientGuide, MeasurementGuide } from '@/components/kitchen-guides';
import { KitchenAssistant } from '@/components/kitchen-assistant';
import { displayFont, font, palette, radius } from '@/constants/design';
import { useApp } from '@/context/app-context';
import { categoryForRecipe } from '@/lib/preparation-library';
import { getRecipeGuide } from '@/lib/recipe-guides';
import { getRecipe, RECIPES } from '@/lib/wellness-engine';

/** Pre-render one page per preparation so shared links work directly. */
export function generateStaticParams(): { id: string }[] {
  return RECIPES.map((recipe) => ({ id: recipe.id }));
}

const capitalize = (value: string) => `${value.charAt(0).toUpperCase()}${value.slice(1)}`;

function Caution({ title, children }: { title: string; children: string }) {
  return <View style={styles.cautionRow}><Text style={styles.cautionLabel}>{title}</Text><Text style={styles.cautionText}>{children}</Text></View>;
}

export default function RecipeDetailScreen() {
  const params = useLocalSearchParams<{ id?: string | string[]; ask?: string | string[] }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  const askParam = Array.isArray(params.ask) ? params.ask[0] : params.ask;
  const recipe = getRecipe(id);
  const guide = getRecipeGuide(recipe?.id);
  const { favourites, toggleFavourite } = useApp();
  const saved = recipe ? favourites.includes(recipe.id) : false;
  const [guided, setGuided] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [guideTab, setGuideTab] = useState<'measurements' | 'prep'>('measurements');

  if (!recipe) {
    return (
      <Screen>
        <BackButton onPress={() => router.back()} />
        <Card>
          <Text style={styles.title}>Preparation unavailable</Text>
          <Text style={styles.copy}>Please return to your results and choose a listed preparation.</Text>
        </Card>
      </Screen>
    );
  }

  const total = recipe.steps.length;
  const current = Math.min(stepIndex, total - 1);
  const isLast = current === total - 1;
  const terms = guide?.stepTerms[current] ?? [];
  const goToStep = (index: number) => {
    setStepIndex(Math.max(0, Math.min(index, total - 1)));
    setGuided(true);
  };

  return (
    <Screen keyboardShouldPersistTaps="handled">
      <BackButton onPress={() => router.back()} />

      <View style={styles.hero}>
        <View style={styles.icon}><Text style={styles.emoji}>{recipe.icon}</Text></View>
        <Text style={styles.eyebrow}>TRADITIONAL KITCHEN PREPARATION · {recipe.time.toUpperCase()}</Text>
        <Text style={styles.title}>{recipe.title}</Text>
        <Text style={styles.copy}>{guide?.summary ?? recipe.mayHelp}</Text>
        <View style={styles.heroMeta}>
          <View style={styles.categoryChip}><Text style={styles.categoryText}>{categoryForRecipe(recipe).toUpperCase()}</Text></View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={saved ? `Remove ${recipe.title} from favourites` : `Save ${recipe.title} to favourites`}
            accessibilityState={{ selected: saved }}
            onPress={() => void toggleFavourite(recipe.id)}
            style={({ pressed }) => [styles.favButton, saved && styles.favButtonOn, pressed && styles.pressed]}
          >
            <Text style={[styles.favGlyph, saved && styles.favGlyphOn]}>{saved ? '♥' : '♡'}</Text>
            <Text style={[styles.favLabel, saved && styles.favGlyphOn]}>{saved ? 'Saved in favourites' : 'Save to favourites'}</Text>
          </Pressable>
        </View>
      </View>

      <Card style={styles.traditionalCard}>
        <Text style={styles.traditionalLabel}>TRADITIONAL CONTEXT</Text>
        <Text style={styles.traditionalText}>{recipe.traditional}</Text>
      </Card>

      <SafetyNote kind="warning">{recipe.limitations}</SafetyNote>

      {guided ? (
        <Card style={styles.card}>
          <View style={styles.guidedTop}>
            <Text style={styles.stepCount}>STEP {current + 1} OF {total}</Text>
            <Text style={styles.stepPercent}>{Math.round(((current + 1) / total) * 100)}%</Text>
          </View>
          <View style={styles.track} accessibilityLabel={`Step ${current + 1} of ${total}`}>
            <View style={[styles.fill, { flex: current + 1 }]} />
            <View style={{ flex: total - current - 1 }} />
          </View>

          <Text style={styles.guidedStep}>{recipe.steps[current]}</Text>

          {guide?.stepExplanations[current] ? (
            <View style={styles.meaning}>
              <Text style={styles.meaningLabel}>WHAT THIS MEANS</Text>
              <Text style={styles.meaningText}>{guide.stepExplanations[current]}</Text>
            </View>
          ) : null}

          {terms.length ? (
            <View style={styles.termBlock}>
              <Text style={styles.termBlockTitle}>Words in this step</Text>
              {terms.map((term) => (
                <View key={term} style={styles.termRow}>
                  <Text style={styles.termName}>{capitalize(term)}</Text>
                  <Text style={styles.termMeaning}>{guide?.glossary[term]}</Text>
                </View>
              ))}
            </View>
          ) : null}

          <View style={styles.guidedButtons}>
            <View style={styles.buttonHalf}><PrimaryButton label="Previous" tone="light" disabled={current === 0} onPress={() => setStepIndex(current - 1)} /></View>
            <View style={styles.buttonHalf}><PrimaryButton label={isLast ? 'Finish' : 'Next'} onPress={() => (isLast ? setGuided(false) : setStepIndex(current + 1))} /></View>
          </View>
          <TextButton label="Return to full recipe" onPress={() => setGuided(false)} />
        </Card>
      ) : (
        <>
          <Card style={styles.card}>
            <Text style={styles.cardTitle}>You’ll need</Text>
            <View style={styles.measurements}>
              {recipe.quantities.map((item) => (
                <View key={item} style={styles.measurementRow}><View style={styles.dot} /><Text style={styles.measurementText}>{item}</Text></View>
              ))}
            </View>
            <Text style={styles.metaLine}>Preparation time · {recipe.time}</Text>
          </Card>

          <Card style={styles.card}>
            <Text style={styles.cardTitle}>Preparation</Text>
            <View style={styles.steps}>
              {recipe.steps.map((step, index) => (
                <Pressable
                  key={step}
                  accessibilityRole="button"
                  accessibilityLabel={`Open guided step ${index + 1}`}
                  onPress={() => goToStep(index)}
                  style={({ pressed }) => [styles.step, pressed && styles.pressed]}
                >
                  <View style={styles.number}><Text style={styles.numberText}>{index + 1}</Text></View>
                  <Text style={styles.stepText}>{step}</Text>
                </Pressable>
              ))}
            </View>
            <PrimaryButton label="Start guided preparation" onPress={() => goToStep(0)} />
            <Text style={styles.hint}>Guided mode shows one step at a time, with simple explanations.</Text>
          </Card>

          <Card style={styles.serveCard}>
            <Text style={styles.cardTitle}>{recipe.kind === 'practice' ? 'How to use it' : 'How to serve it'}</Text>
            <Text style={styles.serveText}>{recipe.serve}</Text>
          </Card>

          <Card style={styles.card}>
            <Text style={styles.cardTitle}>Beginner guides</Text>
            <Text style={styles.guideCopy}>A reference for the units used in this preparation, and what each ingredient should look like before you start. The amounts for this drink are the ones listed above.</Text>
            <View style={styles.guideTabs}>
              <Pill label="Measurements" selected={guideTab === 'measurements'} onPress={() => setGuideTab('measurements')} />
              <Pill label="Ingredient prep" selected={guideTab === 'prep'} onPress={() => setGuideTab('prep')} />
            </View>
            {guideTab === 'measurements' ? <MeasurementGuide /> : <IngredientGuide recipe={recipe} />}
          </Card>
        </>
      )}

      <Card style={styles.cautionCard}>
        <Text style={styles.cardTitle}>Cautions & who should avoid it</Text>
        <Caution title="General safety">{recipe.safety}</Caution>
        <Caution title="Avoid if">{recipe.avoid}</Caution>
        <Caution title="Allergies">{recipe.allergyNote}</Caution>
        <Caution title="Age">{recipe.ageNote}</Caution>
        <Caution title="Pregnancy & breastfeeding">{recipe.pregnancyNote}</Caution>
        <Caution title="Medicines">{recipe.interactions}</Caution>
      </Card>

      {!guided ? (
        <Card style={styles.ruleCard}>
          <Text style={styles.ruleTitle}>Why this was shown</Text>
          <Text style={styles.ruleText}>{recipe.rule}</Text>
        </Card>
      ) : null}

      {guide ? <KitchenAssistant recipe={recipe} guide={guide} focus={askParam === '1'} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { gap: 8 },
  icon: { width: 70, height: 70, borderRadius: 25, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.leafSoft },
  emoji: { fontSize: 36 },
  eyebrow: { color: palette.leaf, fontFamily: font, fontSize: 9.5, fontWeight: '800', letterSpacing: 1, marginTop: 2 },
  title: { color: palette.forestDark, fontFamily: displayFont, fontSize: 30, lineHeight: 36, fontWeight: '700', letterSpacing: -0.3 },
  copy: { color: palette.textMuted, fontFamily: font, fontSize: 15, lineHeight: 22 },
  heroMeta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginTop: 4 },
  categoryChip: { paddingVertical: 6, paddingHorizontal: 11, borderRadius: radius.pill, backgroundColor: palette.leafSoft, borderWidth: 1, borderColor: 'rgba(92,139,60,0.20)' },
  categoryText: { color: palette.forest, fontFamily: font, fontSize: 9.5, fontWeight: '800', letterSpacing: 0.7 },
  favButton: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingVertical: 6, paddingHorizontal: 12, borderRadius: radius.pill, backgroundColor: palette.cream, borderWidth: 1, borderColor: palette.line },
  favButtonOn: { backgroundColor: palette.lotusSoft, borderColor: 'rgba(217,140,150,0.4)' },
  favGlyph: { color: palette.textMuted, fontSize: 17, lineHeight: 19 },
  favLabel: { color: palette.forestDark, fontFamily: font, fontSize: 12, fontWeight: '700' },
  favGlyphOn: { color: '#A8454F' },
  traditionalCard: { gap: 6, backgroundColor: palette.brownSoft, borderColor: 'rgba(122,78,44,0.14)' },
  traditionalLabel: { color: palette.brown, fontFamily: font, fontSize: 9.5, fontWeight: '800', letterSpacing: 1.1 },
  traditionalText: { color: '#5C4530', fontFamily: displayFont, fontSize: 14.5, lineHeight: 22, fontStyle: 'italic' },
  card: { gap: 14 },
  cardTitle: { color: palette.forestDark, fontFamily: displayFont, fontSize: 18, fontWeight: '700' },
  measurements: { gap: 9 },
  measurementRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: palette.sageDeep, marginTop: 7 },
  measurementText: { flex: 1, color: palette.text, fontFamily: font, fontSize: 14, lineHeight: 20 },
  metaLine: { color: palette.textMuted, fontFamily: font, fontSize: 12 },
  steps: { gap: 15 },
  step: { flexDirection: 'row', gap: 11, alignItems: 'flex-start', borderRadius: radius.small },
  pressed: { opacity: 0.7 },
  number: { width: 25, height: 25, borderRadius: 9, backgroundColor: palette.leafSoft, alignItems: 'center', justifyContent: 'center' },
  numberText: { color: palette.forest, fontFamily: font, fontSize: 12, fontWeight: '800' },
  stepText: { flex: 1, color: palette.textMuted, fontFamily: font, fontSize: 14, lineHeight: 21 },
  hint: { color: palette.textMuted, fontFamily: font, fontSize: 12, fontStyle: 'italic' },
  serveCard: { gap: 8, backgroundColor: palette.surfaceMuted },
  serveText: { color: palette.text, fontFamily: font, fontSize: 14, lineHeight: 21 },
  guideCopy: { color: palette.textMuted, fontFamily: font, fontSize: 12.5, lineHeight: 18 },
  guideTabs: { flexDirection: 'row', gap: 8 },
  guidedTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  stepCount: { color: palette.leaf, fontFamily: font, fontSize: 10.5, fontWeight: '800', letterSpacing: 1 },
  stepPercent: { color: palette.textMuted, fontFamily: font, fontSize: 12 },
  track: { height: 6, borderRadius: 99, backgroundColor: palette.sage, flexDirection: 'row', overflow: 'hidden' },
  fill: { height: 6, borderRadius: 99, backgroundColor: palette.leaf },
  guidedStep: { color: palette.forestDark, fontFamily: displayFont, fontSize: 22, lineHeight: 29, fontWeight: '700', letterSpacing: -0.2 },
  meaning: { gap: 4, padding: 13, borderRadius: radius.medium, backgroundColor: palette.surfaceMuted },
  meaningLabel: { color: palette.leaf, fontFamily: font, fontSize: 9.5, fontWeight: '800', letterSpacing: 1 },
  meaningText: { color: palette.text, fontFamily: font, fontSize: 14, lineHeight: 21 },
  termBlock: { gap: 9 },
  termBlockTitle: { color: palette.text, fontFamily: font, fontSize: 13, fontWeight: '800' },
  termRow: { gap: 2 },
  termName: { color: palette.forestDark, fontFamily: font, fontSize: 13, fontWeight: '700' },
  termMeaning: { color: palette.textMuted, fontFamily: font, fontSize: 13, lineHeight: 19 },
  guidedButtons: { flexDirection: 'row', gap: 10 },
  buttonHalf: { flex: 1 },
  cautionCard: { gap: 12, backgroundColor: palette.brownSoft, borderColor: 'rgba(122,78,44,0.14)' },
  cautionRow: { gap: 3 },
  cautionLabel: { color: palette.brown, fontFamily: font, fontSize: 11, fontWeight: '800', letterSpacing: 0.6, textTransform: 'uppercase' },
  cautionText: { color: '#5C4530', fontFamily: font, fontSize: 13, lineHeight: 19 },
  ruleCard: { gap: 5, backgroundColor: palette.cream },
  ruleTitle: { color: palette.text, fontFamily: font, fontSize: 14, fontWeight: '800' },
  ruleText: { color: palette.textMuted, fontFamily: font, fontSize: 13, lineHeight: 19 },
});
