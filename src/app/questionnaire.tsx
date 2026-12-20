import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { BackButton, Card, PrimaryButton, SafetyNote, Screen } from '@/components/app-ui';
import { FadeIn, ProgressBar } from '@/components/motion';
import { displayFont, font, palette, radius } from '@/constants/design';
import { useApp } from '@/context/app-context';
import { seedAssessment, toggleSymptom } from '@/lib/questionnaire-state';
import { AgeRange, HEADACHE_WARNING_SIGNS, Questionnaire, SYMPTOMS, WARNING_SIGNS } from '@/lib/wellness-engine';

type StepKey = 'safety' | 'symptoms' | 'headache' | 'timeline' | 'severity' | 'age' | 'allergies' | 'context' | 'medication';
const STEP_TITLES: Record<StepKey, string> = {
  safety: 'Safety',
  symptoms: 'Symptoms',
  headache: 'Headache',
  timeline: 'Timeline',
  severity: 'Severity',
  age: 'Age',
  allergies: 'Allergies',
  context: 'Context',
  medication: 'Medication',
};

const ages: AgeRange[] = ['Under 3 months', '3–11 months', '1–5 years', '6–17 years', '18–64 years', '65+ years'];

function Option({ label, selected, onPress, detail }: { label: string; selected: boolean; onPress: () => void; detail?: string }) {
  return <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: selected }} onPress={onPress} style={({ pressed }) => [styles.option, selected && styles.optionSelected, pressed && styles.pressed]}><View style={[styles.checkbox, selected && styles.checkboxSelected]}>{selected ? <Text style={styles.tick}>✓</Text> : null}</View><View style={styles.optionCopy}><Text style={[styles.optionTitle, selected && styles.optionTitleSelected]}>{label}</Text>{detail ? <Text style={styles.optionDetail}>{detail}</Text> : null}</View></Pressable>;
}

export default function QuestionnaireScreen() {
  const { setDraft, draft, editing } = useApp();
  const [step, setStep] = useState(0);
  // A fresh check always starts blank. Ordinary answers are only pre-filled when
  // the user chose "Change my answers" from a result. Emergency selections are
  // never carried over: they must be made again for this check, so a tick left on
  // an earlier assessment can never decide a new result.
  const [seed] = useState(() => seedAssessment(editing ? draft : null));
  const [data, setData] = useState<Questionnaire>(seed.answers);

  const hasHeadache = data.symptoms.includes('Headache') || data.symptoms.includes('Mild tension-type headache');
  const steps = useMemo<StepKey[]>(
    () => ['safety', 'symptoms', ...(hasHeadache ? (['headache'] as StepKey[]) : []), 'timeline', 'severity', 'age', 'allergies', 'context', 'medication'],
    [hasHeadache],
  );
  const index = Math.min(step, steps.length - 1);
  const current = steps[index];

  const toggleList = (key: 'warningSigns' | 'headacheWarningSigns' | 'symptoms', value: string) =>
    setData((prev) =>
      key === 'symptoms'
        ? toggleSymptom(prev, value)
        : { ...prev, [key]: prev[key].includes(value) ? prev[key].filter((item) => item !== value) : [...prev[key], value] },
    );

  const canAdvance = current !== 'symptoms' || data.symptoms.length > 0;
  const continueCheck = () => {
    if (!canAdvance) return;
    if (index === steps.length - 1) {
      setDraft(data);
      router.push('/results');
    } else setStep(index + 1);
  };
  const goBack = () => (index === 0 ? router.back() : setStep(index - 1));

  return (
    <Screen>
      <BackButton onPress={goBack} />
      <View style={styles.progressBlock}>
        <View style={styles.progressLabels}>
          <Text style={styles.stepName}>{STEP_TITLES[current]}</Text>
          <Text style={styles.stepCount}>{index + 1} of {steps.length}</Text>
        </View>
        <ProgressBar percent={(index + 1) / steps.length} label={`Step ${index + 1} of ${steps.length}: ${STEP_TITLES[current]}`} />
      </View>
      <FadeIn trigger={current} style={styles.stepBody}>

      {current === 'safety' ? (
        <View style={styles.block}>
          <Text style={styles.title}>First, a quick safety check.</Text>
          <Text style={styles.copy}>Select anything happening now. If you are unsure, it is safest to get urgent medical guidance.</Text>
          {seed.carriedEmergencySigns.length ? (
            <SafetyNote kind="warning">
              Emergency signs are asked again for every check. Your last check recorded: {seed.carriedEmergencySigns.join(', ')}. Please select anything happening now.
            </SafetyNote>
          ) : null}
          <Card style={styles.options}>{WARNING_SIGNS.map((item) => <Option key={item} label={item} selected={data.warningSigns.includes(item)} onPress={() => toggleList('warningSigns', item)} />)}</Card>
          <SafetyNote kind="urgent">If any warning sign is present, SWANIRMIT stops home suggestions and points you to urgent in-person help.</SafetyNote>
        </View>
      ) : null}

      {current === 'symptoms' ? (
        <View style={styles.block}>
          <Text style={styles.title}>What are you noticing?</Text>
          <Text style={styles.copy}>Choose all that apply. This is not a diagnosis, and everyday complaints are welcome here.</Text>
          <Card style={styles.options}>{SYMPTOMS.map((item) => <Option key={item} label={item} selected={data.symptoms.includes(item)} onPress={() => toggleList('symptoms', item)} />)}</Card>
          {!canAdvance ? <Text accessibilityLiveRegion="polite" style={styles.validation}>Please choose at least one symptom to continue.</Text> : null}
        </View>
      ) : null}

      {current === 'headache' ? (
        <View style={styles.block}>
          <Text style={styles.title}>A closer look at the headache.</Text>
          <Text style={styles.copy}>Most headaches are ordinary. A few patterns need medical assessment rather than a home preparation — please check any that apply.</Text>
          <Card style={styles.options}>{HEADACHE_WARNING_SIGNS.map((item) => <Option key={item} label={item} selected={data.headacheWarningSigns.includes(item)} onPress={() => toggleList('headacheWarningSigns', item)} />)}</Card>
          <SafetyNote kind="warning">If any of these apply, SWANIRMIT will not show a home preparation and will guide you to medical care instead. If none apply, you will see general comfort measures.</SafetyNote>
        </View>
      ) : null}

      {current === 'timeline' ? <ChoiceStep title="How long has this been going on?" copy="A longer or worsening pattern deserves professional evaluation." values={['Today', '1–3 days', '4–7 days', 'More than a week', 'Not sure']} value={data.duration} onSelect={(duration) => setData({ ...data, duration })} /> : null}
      {current === 'severity' ? <ChoiceStep title="How intense does it feel?" copy="Severe symptoms should be assessed by a qualified clinician." values={['Mild', 'Moderate', 'Severe']} value={data.severity} onSelect={(severity) => setData({ ...data, severity: severity as Questionnaire['severity'] })} /> : null}
      {current === 'age' ? <ChoiceStep title="What age range is relevant?" copy="Age changes what can be safe. Fever in babies under 3 months needs urgent medical evaluation, and honey is never given under 12 months." values={ages} value={data.ageRange} onSelect={(ageRange) => setData({ ...data, ageRange: ageRange as AgeRange })} /> : null}
      {current === 'allergies' ? <TextStep title="Any food or ingredient allergies?" copy="Tell us about food, spice, or herb allergies. We will avoid a preparation that names that ingredient." value={data.allergies} placeholder="e.g. milk, ginger, pollen — or leave blank" onChange={(allergies) => setData({ ...data, allergies })} /> : null}
      {current === 'context' ? (
        <View style={styles.block}>
          <Text style={styles.title}>A little more context.</Text>
          <Text style={styles.copy}>This helps us add a careful prompt to check with a clinician or pharmacist when appropriate.</Text>
          <Card style={styles.textCard}>
            <Text style={styles.fieldLabel}>Existing conditions (optional)</Text>
            <TextInput value={data.conditions} onChangeText={(conditions) => setData({ ...data, conditions })} placeholder="e.g. asthma, diabetes, digestive condition" placeholderTextColor={palette.textSoft} accessibilityLabel="Existing conditions, optional" multiline style={[styles.input, styles.multiline]} />
            <Text style={styles.fieldLabel}>Is pregnancy relevant? (optional)</Text>
            <View accessibilityRole="radiogroup" style={styles.choicePills}>
              {['Yes', 'No', 'Not applicable / prefer not to say'].map((item) => (
                <Pressable
                  key={item}
                  accessibilityRole="radio"
                  accessibilityLabel={`Pregnancy: ${item}`}
                  accessibilityState={{ checked: data.pregnancy === item }}
                  onPress={() => setData({ ...data, pregnancy: item as Questionnaire['pregnancy'] })}
                  style={[styles.choicePill, data.pregnancy === item && styles.choicePillSelected]}
                >
                  <Text style={[styles.choicePillText, data.pregnancy === item && styles.choicePillTextSelected]}>{item}</Text>
                </Pressable>
              ))}
            </View>
          </Card>
        </View>
      ) : null}
      {current === 'medication' ? <TextStep title="Any medication already taken?" copy="Include medicines, supplements, or herbal products if you would like a pharmacist-check reminder. Do not stop or change medication because of this app." value={data.medications} placeholder="e.g. cough syrup, prescribed medicine — or leave blank" onChange={(medications) => setData({ ...data, medications })} /> : null}

      </FadeIn>
      <PrimaryButton label={index === steps.length - 1 ? 'See my kitchen ideas' : 'Continue'} disabled={!canAdvance} onPress={continueCheck} />
    </Screen>
  );
}

function ChoiceStep({ title, copy, values, value, onSelect }: { title: string; copy: string; values: readonly string[]; value: string; onSelect: (value: string) => void }) {
  return <View style={styles.block}><Text style={styles.title}>{title}</Text><Text style={styles.copy}>{copy}</Text><Card style={styles.options}>{values.map((item) => <Option key={item} label={item} selected={value === item} onPress={() => onSelect(item)} />)}</Card></View>;
}

function TextStep({ title, copy, value, placeholder, onChange }: { title: string; copy: string; value: string; placeholder: string; onChange: (value: string) => void }) {
  return <View style={styles.block}><Text style={styles.title}>{title}</Text><Text style={styles.copy}>{copy}</Text><Card style={styles.textCard}><TextInput value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={palette.textSoft} accessibilityLabel={title} multiline style={[styles.input, styles.multiline]} /></Card><Text style={styles.optional}>Optional — you can continue without adding details.</Text></View>;
}

const styles = StyleSheet.create({
  stepBody: { gap: 18 },
  progressBlock: { gap: 8 },
  progressLabels: { flexDirection: 'row', justifyContent: 'space-between' },
  stepName: { color: palette.leaf, fontFamily: font, fontSize: 12, fontWeight: '800', letterSpacing: 0.6 },
  stepCount: { color: palette.textMuted, fontFamily: font, fontSize: 12 },
  track: { height: 6, borderRadius: 99, backgroundColor: palette.sage, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 99, backgroundColor: palette.leaf },
  block: { gap: 11 },
  title: { color: palette.forestDark, fontFamily: displayFont, fontSize: 29, lineHeight: 35, fontWeight: '700', letterSpacing: -0.3 },
  copy: { color: palette.textMuted, fontFamily: font, fontSize: 14, lineHeight: 21 },
  options: { padding: 7, gap: 3, borderRadius: radius.large },
  option: { minHeight: 57, flexDirection: 'row', alignItems: 'center', gap: 11, padding: 11, borderRadius: radius.medium },
  optionSelected: { backgroundColor: palette.leafSoft },
  checkbox: { width: 21, height: 21, borderRadius: 7, borderWidth: 1.5, borderColor: '#B7C0AC', alignItems: 'center', justifyContent: 'center' },
  checkboxSelected: { backgroundColor: palette.forest, borderColor: palette.forest },
  tick: { color: '#FFFDF7', fontWeight: '900', fontSize: 12 },
  optionCopy: { flex: 1, gap: 2 },
  optionTitle: { color: palette.text, fontFamily: font, fontSize: 15, fontWeight: '700', lineHeight: 20 },
  optionTitleSelected: { color: palette.forestDark },
  optionDetail: { color: palette.textMuted, fontFamily: font, fontSize: 12 },
  validation: { color: palette.red, fontFamily: font, fontSize: 13 },
  textCard: { gap: 12 },
  fieldLabel: { color: palette.text, fontFamily: font, fontSize: 13, fontWeight: '800' },
  input: { color: palette.text, fontFamily: font, fontSize: 15, lineHeight: 21 },
  multiline: { minHeight: 100, textAlignVertical: 'top', borderWidth: 1, borderColor: palette.line, borderRadius: 13, padding: 12, backgroundColor: '#FFFDF8' },
  optional: { color: palette.textMuted, fontFamily: font, fontSize: 12, fontStyle: 'italic' },
  choicePills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choicePill: { paddingVertical: 8, paddingHorizontal: 12, borderRadius: radius.pill, backgroundColor: palette.cream, borderWidth: 1, borderColor: palette.line },
  choicePillSelected: { backgroundColor: palette.forest, borderColor: palette.forest },
  choicePillText: { color: palette.textMuted, fontFamily: font, fontSize: 12, fontWeight: '600' },
  choicePillTextSelected: { color: '#FFFDF7' },
  pressed: { opacity: 0.75 },
});
