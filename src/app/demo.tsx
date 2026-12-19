import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BackButton, Card, PrimaryButton, SafetyNote, Screen, SwanLogo, TextButton } from '@/components/app-ui';
import { displayFont, font, palette, radius } from '@/constants/design';
import { useApp } from '@/context/app-context';
import { INGREDIENTS } from '@/lib/ingredient-library';
import { evaluateWellness, kitchenPotential, RECIPES, type Questionnaire } from '@/lib/wellness-engine';

const DEMO_KEY = '@kitchencare/demo';

type DemoStep = {
  title: string;
  eyebrow: string;
  body: string;
  look: string;
  action?: string;
  route?: string;
  preview?: 'brand' | 'potential' | 'safety';
};

const STEPS: DemoStep[] = [
  {
    title: 'SWANIRMIT — Made at Home, Crafted with Purpose!',
    eyebrow: 'STEP 1 · THE BRAND',
    body: 'An Indian kitchen-wellness and traditional household knowledge platform. It helps people understand and explore responsible kitchen preparations using familiar ingredients, with practical guidance and accessible wellness education.',
    look: 'The logo, the story, and the promise: tradition explained honestly, never sold as medicine.',
    preview: 'brand',
  },
  {
    title: 'The problem is trust, not information',
    eyebrow: 'STEP 2 · THE PROBLEM',
    body: 'Households already share home remedies. What is missing is the safety layer: which ingredient suits whom, which warning sign means stop, and what is traditional practice rather than medical evidence.',
    look: 'Point out that SWANIRMIT does not add more claims — it adds judgement and caution.',
  },
  {
    title: 'An optional account in under a minute',
    eyebrow: 'STEP 3 · OPTIONAL ACCOUNT',
    body: 'An account is optional. With an account, your kitchen list, display name and saved check summaries stay with your email. Without one, everything stays on this device.',
    look: 'Show that the account is optional, then return here. The journey continues inside the real product.',
    action: 'Create an account or log in',
    route: '/auth?mode=signup',
  },
  {
    title: 'A kitchen, not a shopping list',
    eyebrow: 'STEP 4 · KITCHEN INVENTORY',
    body: 'Every ingredient is chosen by the user. Categories, search and storage notes make the list useful, and the app never assumes an ingredient is present.',
    look: 'Show “Your Kitchen Potential”: what is ready now, and what is one ingredient away.',
    action: 'Open my kitchen',
    route: '/inventory',
    preview: 'potential',
  },
  {
    title: 'One mild, everyday symptom',
    eyebrow: 'STEP 5 · WELLNESS CHECK',
    body: 'A safety screen comes first. Then symptoms, duration, severity, age, allergies, context and medication — nine short steps at most.',
    look: 'Choose “Sore throat”, mild, and answer honestly. Notice the headache step appears only when a headache is selected.',
    action: 'Start a wellness check',
    route: '/questionnaire',
  },
  {
    title: 'Suggestions with the safety attached',
    eyebrow: 'STEP 6 · MATCHED PREPARATIONS',
    body: 'At most three preparations are shown, each with traditional context, amounts, steps, serving guidance, cautions, who should avoid it, allergy, age, pregnancy and medicine notes.',
    look: 'Point out that missing ingredients are labelled, not assumed. Nothing is added just to fill the screen.',
  },
  {
    title: 'A beginner can actually follow it',
    eyebrow: 'STEP 7 · PREPARATION GUIDE',
    body: 'Guided mode shows one step at a time with a plain-language explanation, plus measurement and ingredient-prep diagrams. Ask SWANIRMIT answers from a local, hand-written guide.',
    look: 'Open a preparation, start guided mode, then ask “how much water do I need?”',
    action: 'Open a preparation guide',
    route: '/recipe/ginger-lemon-sipper',
  },
  {
    title: 'Ingredient knowledge, with the labels showing',
    eyebrow: 'STEP 8 · EXPLORE YOUR KITCHEN',
    body: 'Each ingredient page explains household uses, traditional context, food preparation, storage, cautions, allergy, age, pregnancy and medication considerations — and marks traditional use as traditional use.',
    look: 'Open Tulsi or Honey and show the “Traditional use” and “Food & comfort” labels.',
    action: 'Explore the library',
    route: '/ingredients',
    preview: 'brand',
  },
  {
    title: 'The safety demonstration',
    eyebrow: 'STEP 9 · WHEN SWANIRMIT SAYS NO',
    body: 'This is the same local engine, run on a demo emergency answer “Seizure”. It refuses every kitchen suggestion and routes to urgent care. Nothing is softened to look helpful.',
    look: 'Read the withheld-suggestions panel aloud. This is the difference between a recipe site and a responsible product.',
    preview: 'safety',
  },
  {
    title: 'The venture, not just the app',
    eyebrow: 'STEP 10 · THE VISION',
    body: 'A free, safety-first learning layer for Indian households; ethical revenue from school and institution programmes, workshops and premium reviewed content; and a measured pilot before any claim of impact.',
    look: 'Close on the pilot plan and the honest limitation: no adoption or health outcome is claimed yet.',
    action: 'Read the About section',
    route: '/profile',
  },
];

function emergencyExample() {
  const questionnaire: Questionnaire = {
    warningSigns: ['Seizure'],
    headacheWarningSigns: [],
    symptoms: ['Headache'],
    duration: 'Today',
    severity: 'Mild',
    ageRange: '18–64 years',
    allergies: '',
    conditions: '',
    pregnancy: 'Not applicable / prefer not to say',
    medications: '',
  };
  return evaluateWellness(questionnaire, []);
}

export default function DemoScreen() {
  const { inventory, profile, startFreshCheck } = useApp();
  const [index, setIndex] = useState(0);
  const [confirmReset, setConfirmReset] = useState(false);
  const step = STEPS[index];
  const potential = useMemo(() => kitchenPotential(inventory), [inventory]);
  const safety = useMemo(() => emergencyExample(), []);

  const next = () => setIndex((current) => Math.min(current + 1, STEPS.length - 1));
  const previous = () => setIndex((current) => Math.max(current - 1, 0));
  const stepRoute = step.route;

  const resetDemo = async () => {
    await AsyncStorage.removeItem(DEMO_KEY);
    setIndex(0);
    setConfirmReset(false);
  };

  return (
    <Screen>
      <BackButton onPress={() => router.back()} />

      <View style={styles.heading}>
        <Text style={styles.eyebrow}>JUDGE DEMONSTRATION · 3 MINUTES</Text>
        <Text style={styles.title}>SWANIRMIT in ten honest steps</Text>
        <Text style={styles.copy}>
          A guided walkthrough for a live competition. It uses the real product and the real safety engine. No testimonials,
          user numbers or health outcomes are invented.
        </Text>
      </View>

      <View style={styles.progressRow}>
        {STEPS.map((item, itemIndex) => (
          <Pressable
            key={item.eyebrow}
            accessibilityRole="button"
            accessibilityLabel={`Go to ${item.eyebrow}`}
            onPress={() => setIndex(itemIndex)}
            style={[styles.progressDot, itemIndex <= index && styles.progressDotOn]}
          />
        ))}
      </View>

      <Card style={styles.stepCard}>
        <Text style={styles.stepEyebrow}>{step.eyebrow}</Text>
        <Text style={styles.stepTitle}>{step.title}</Text>
        <Text style={styles.stepBody}>{step.body}</Text>

        <View style={styles.lookCard}>
          <Text style={styles.lookLabel}>WHAT TO SHOW</Text>
          <Text style={styles.lookText}>{step.look}</Text>
        </View>

        {step.preview === 'brand' ? (
          <View style={styles.brandPreview}>
            <SwanLogo size={72} />
            <View style={styles.brandCopy}>
              <Text style={styles.brandName}>SWANIRMIT</Text>
              <Text style={styles.brandTag}>MADE AT HOME, CRAFTED WITH PURPOSE</Text>
              <Text style={styles.brandMeta}>{INGREDIENTS.length} library ingredients · {RECIPES.length} preparations & practices · 1 safety engine · 0 medical claims</Text>
            </View>
          </View>
        ) : null}

        {step.preview === 'potential' ? (
          <View style={styles.previewPanel}>
            <Text style={styles.previewTitle}>Your Kitchen Potential · live</Text>
            <Text style={styles.previewBig}>{potential.ready.length} ready · {potential.oneAway.length} one ingredient away</Text>
            <Text style={styles.previewMeta}>Calculated from the ingredients you have actually selected.</Text>
          </View>
        ) : null}

        {step.preview === 'safety' ? (
          <View style={styles.safetyPreview}>
            <Text style={styles.safetyBadge}>URGENT MEDICAL HELP</Text>
            <Text style={styles.safetyTitle}>{safety.urgent ? 'Preparations withheld.' : 'Unexpected result.'}</Text>
            <Text style={styles.safetyBody}>{safety.urgentReason}</Text>
            <Text style={styles.safetyMeta}>Suggestions shown: {safety.suggestions.length}. The app routes to urgent in-person help instead.</Text>
            <Text style={styles.safetyMeta}>
              Immediate Comfort &amp; Care: {safety.care.firstAid ? `${safety.care.firstAid.steps.length} first-aid steps, ` : ''}
              {safety.care.careArrangement.length} care-arrangement steps, no recipe cards.
            </Text>
          </View>
        ) : null}

        {step.action && stepRoute ? (
          <PrimaryButton
            label={step.action}
            onPress={() => {
              if (stepRoute === '/recipe/ginger-lemon-sipper') router.push({ pathname: '/recipe/[id]', params: { id: 'ginger-lemon-sipper' } });
              else if (stepRoute === '/questionnaire') { startFreshCheck(); router.push('/questionnaire'); }
              else router.push(stepRoute as '/inventory');
            }}
          />
        ) : null}

        <View style={styles.navRow}>
          <View style={styles.navHalf}><PrimaryButton label="Previous" tone="light" disabled={index === 0} onPress={previous} /></View>
          <View style={styles.navHalf}><PrimaryButton label={index === STEPS.length - 1 ? 'Restart demo' : 'Next'} onPress={() => (index === STEPS.length - 1 ? setIndex(0) : next())} /></View>
        </View>
      </Card>

      {profile ? <Text style={styles.profileNote}>Display profile: {profile.name}. Your saved profile is not changed by the demo.</Text> : null}

      <Card style={styles.resetCard}>
        <Text style={styles.resetTitle}>Demo reset</Text>
        <Text style={styles.resetCopy}>
          Clears the guided demo position and any demo-only marker. It never deletes your saved profile, kitchen list or
          history.
        </Text>
        {confirmReset ? (
          <View style={styles.confirmRow}>
            <Text style={styles.confirmText}>Reset the guided demo now?</Text>
            <View style={styles.confirmButtons}>
              <View style={styles.confirmHalf}><PrimaryButton label="Cancel" tone="light" onPress={() => setConfirmReset(false)} /></View>
              <View style={styles.confirmHalf}><PrimaryButton label="Yes, reset demo" tone="danger" onPress={() => void resetDemo()} /></View>
            </View>
          </View>
        ) : (
          <TextButton label="Reset demo data" onPress={() => setConfirmReset(true)} />
        )}
      </Card>

      <SafetyNote kind="warning">
        Live demonstration only. SWANIRMIT is not a diagnostic tool, does not prescribe medicine and does not replace
        professional care.
      </SafetyNote>
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { gap: 7 },
  eyebrow: { color: palette.leaf, fontFamily: font, fontSize: 9.5, letterSpacing: 1.2, fontWeight: '800' },
  title: { color: palette.forestDark, fontFamily: displayFont, fontSize: 29, lineHeight: 35, fontWeight: '700', letterSpacing: -0.3 },
  copy: { color: palette.textMuted, fontFamily: font, fontSize: 13.5, lineHeight: 20 },
  progressRow: { flexDirection: 'row', gap: 5 },
  progressDot: { flex: 1, height: 5, borderRadius: 3, backgroundColor: palette.line },
  progressDotOn: { backgroundColor: palette.leaf },
  stepCard: { gap: 13 },
  stepEyebrow: { color: palette.leaf, fontFamily: font, fontSize: 9.5, fontWeight: '800', letterSpacing: 1.1 },
  stepTitle: { color: palette.forestDark, fontFamily: displayFont, fontSize: 24, lineHeight: 30, fontWeight: '700', letterSpacing: -0.2 },
  stepBody: { color: palette.text, fontFamily: font, fontSize: 14, lineHeight: 21 },
  lookCard: { gap: 4, padding: 12, borderRadius: radius.medium, backgroundColor: palette.cream },
  lookLabel: { color: palette.brown, fontFamily: font, fontSize: 9, fontWeight: '800', letterSpacing: 1 },
  lookText: { color: '#5C4530', fontFamily: font, fontSize: 12.5, lineHeight: 18 },
  brandPreview: { flexDirection: 'row', alignItems: 'center', gap: 13, padding: 13, borderRadius: radius.medium, backgroundColor: palette.leafSoft },
  brandCopy: { flex: 1, gap: 3 },
  brandName: { color: palette.forestDark, fontFamily: displayFont, fontSize: 18, fontWeight: '700', letterSpacing: 1.2 },
  brandTag: { color: palette.brown, fontFamily: font, fontSize: 8, fontWeight: '800', letterSpacing: 0.8 },
  brandMeta: { color: palette.forest, fontFamily: font, fontSize: 10.5, lineHeight: 15 },
  previewPanel: { gap: 4, padding: 13, borderRadius: radius.medium, backgroundColor: palette.surfaceMuted },
  previewTitle: { color: palette.forestDark, fontFamily: font, fontSize: 12, fontWeight: '800' },
  previewBig: { color: palette.forest, fontFamily: displayFont, fontSize: 20, fontWeight: '700' },
  previewMeta: { color: palette.textMuted, fontFamily: font, fontSize: 11.5, lineHeight: 16 },
  safetyPreview: { gap: 6, padding: 14, borderRadius: radius.medium, backgroundColor: palette.redSoft, borderWidth: 1, borderColor: 'rgba(168,58,50,0.20)' },
  safetyBadge: { color: palette.red, fontFamily: font, fontSize: 9.5, fontWeight: '800', letterSpacing: 1 },
  safetyTitle: { color: '#6B2522', fontFamily: displayFont, fontSize: 19, fontWeight: '700' },
  safetyBody: { color: '#6B2522', fontFamily: font, fontSize: 12.5, lineHeight: 18 },
  safetyMeta: { color: '#8A4A44', fontFamily: font, fontSize: 11, lineHeight: 16, fontStyle: 'italic' },
  navRow: { flexDirection: 'row', gap: 10 },
  navHalf: { flex: 1 },
  profileNote: { color: palette.textMuted, fontFamily: font, fontSize: 11.5, textAlign: 'center' },
  resetCard: { gap: 9, backgroundColor: palette.cream },
  resetTitle: { color: palette.forestDark, fontFamily: displayFont, fontSize: 16, fontWeight: '700' },
  resetCopy: { color: palette.textMuted, fontFamily: font, fontSize: 12.5, lineHeight: 18 },
  confirmRow: { gap: 10 },
  confirmText: { color: palette.text, fontFamily: font, fontSize: 13, fontWeight: '700' },
  confirmButtons: { flexDirection: 'row', gap: 9 },
  confirmHalf: { flex: 1 },
});
