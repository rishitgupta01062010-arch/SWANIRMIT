import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BackButton, Card, PrimaryButton, SafetyNote, Screen, SectionTitle, TextButton } from '@/components/app-ui';
import { ImmediateCarePanel } from '@/components/immediate-care';
import { displayFont, font, palette, radius } from '@/constants/design';
import { useApp } from '@/context/app-context';
import { evaluateWellness, ingredientLabel, type Suggestion } from '@/lib/wellness-engine';
import { KITCHEN_INGREDIENTS } from '@/lib/kitchen';
import { categoryForRecipe } from '@/lib/preparation-library';

const labelFor = (ingredient: string) => KITCHEN_INGREDIENTS.find((item) => item.name === ingredient)?.label ?? ingredientLabel(ingredient);

function Bullet({ children, tone = 'default' }: { children: string; tone?: 'default' | 'warning' }) {
  return (
    <View style={styles.bulletRow}>
      <Text style={[styles.bullet, tone === 'warning' && styles.bulletWarning]}>•</Text>
      <Text style={styles.bulletText}>{children}</Text>
    </View>
  );
}

function Detail({ title, children }: { title: string; children: string }) {
  return <View style={styles.detail}><Text style={styles.detailTitle}>{title}</Text><Text style={styles.detailText}>{children}</Text></View>;
}

function PreparationCard({ suggestion }: { suggestion: Suggestion }) {
  const { favourites, toggleFavourite } = useApp();
  const [showCautions, setShowCautions] = useState(false);
  const ready = suggestion.missing.length === 0;
  const saved = favourites.includes(suggestion.id);

  return (
    <Card style={styles.suggestion}>
      <View style={styles.suggestionTop}>
        <View style={styles.recipeIcon}><Text style={styles.recipeEmoji}>{suggestion.icon}</Text></View>
        <View style={styles.suggestionTitleWrap}>
          <Text style={styles.suggestionCategory}>{categoryForRecipe(suggestion).toUpperCase()}</Text>
          <Text style={styles.suggestionTitle}>{suggestion.title}</Text>
          <Text style={styles.time}>
            ◷ {suggestion.time} · {suggestion.kind === 'practice' ? 'household practice' : 'traditional home preparation'}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={saved ? `Remove ${suggestion.title} from favourites` : `Save ${suggestion.title} to favourites`}
          accessibilityState={{ selected: saved }}
          hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
          onPress={() => void toggleFavourite(suggestion.id)}
          style={({ pressed }) => [styles.favButton, saved && styles.favButtonOn, pressed && styles.pressed]}
        >
          <Text style={[styles.favGlyph, saved && styles.favGlyphOn]}>{saved ? '♥' : '♡'}</Text>
        </Pressable>
      </View>

      <View style={styles.reasonBlock}>
        <Text style={styles.reasonLabel}>WHY THIS WAS SUGGESTED</Text>
        <Text style={styles.reasonText}>{suggestion.reason}</Text>
      </View>

      <Text style={styles.traditional}>{suggestion.traditional}</Text>

      <View style={styles.ingredientsBlock}>
        <Text style={styles.miniLabel}>KITCHEN INGREDIENTS</Text>
        <View style={styles.pillRow}>
          {suggestion.have.map((item) => (
            <View key={item} style={styles.haveChip}>
              <Text style={styles.haveChipText}>✓ {labelFor(item)}</Text>
            </View>
          ))}
          {suggestion.missing.map((item) => (
            <View key={item} style={styles.missingChip}>
              <Text style={styles.missingChipText}>{labelFor(item)} · not in your kitchen</Text>
            </View>
          ))}
        </View>
        <Text style={styles.missingNote}>
          {ready
            ? suggestion.ingredients.every((item) => item === 'water' || item === 'salt')
              ? 'This needs nothing beyond water and salt, which every kitchen has.'
              : 'Everything for this preparation is already in your kitchen.'
            : 'Add the missing item to your kitchen list, or choose a preparation where you already have everything.'}
        </Text>
      </View>

      <Detail title={suggestion.kind === 'practice' ? 'What it may offer' : 'What it may help with'}>{suggestion.mayHelp}</Detail>

      <View style={styles.measurements}>
        <Text style={styles.miniLabel}>YOU WILL NEED</Text>
        {suggestion.quantities.map((item) => (
          <View key={item} style={styles.measurementRow}>
            <View style={styles.dot} />
            <Text style={styles.measurementText}>{item}</Text>
          </View>
        ))}
      </View>

      <View style={styles.steps}>
        <Text style={styles.miniLabel}>HOW TO PREPARE</Text>
        {suggestion.steps.map((step, index) => (
          <View key={step} style={styles.stepRow}>
            <View style={styles.number}><Text style={styles.numberText}>{index + 1}</Text></View>
            <Text style={styles.stepText}>{step}</Text>
          </View>
        ))}
      </View>

      <Detail title={suggestion.kind === 'practice' ? 'How to use it' : 'How to serve it'}>{suggestion.serve}</Detail>

      <View style={styles.evidenceBlock}>
        <Text style={styles.evidenceLabel}>EVIDENCE & LIMITS</Text>
        <Text style={styles.evidenceText}>{suggestion.evidence}</Text>
        <Text style={styles.evidenceText}><Text style={styles.evidenceStrong}>Still unproven · </Text>{suggestion.unproven}</Text>
        <Text style={styles.evidenceText}><Text style={styles.evidenceStrong}>Limitations · </Text>{suggestion.limitations}</Text>
        <Text style={styles.sourceText}>Source: {suggestion.source} · reviewed {suggestion.reviewedOn}</Text>
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: showCautions }}
        onPress={() => setShowCautions((value) => !value)}
        style={({ pressed }) => [styles.cautionToggle, pressed && styles.pressed]}
      >
        <Text style={styles.cautionToggleText}>{showCautions ? 'Hide cautions' : 'Show cautions, allergies and who should avoid it'}</Text>
        <Text style={styles.cautionChevron}>{showCautions ? '−' : '+'}</Text>
      </Pressable>

      {showCautions ? (
        <View style={styles.cautionBlock}>
          <Text style={styles.cautionText}>{suggestion.safety}</Text>
          <Text style={styles.cautionText}><Text style={styles.cautionStrong}>Who should avoid it · </Text>{suggestion.avoid}</Text>
          <Text style={styles.cautionText}><Text style={styles.cautionStrong}>Allergy note · </Text>{suggestion.allergyNote}</Text>
          <Text style={styles.cautionText}><Text style={styles.cautionStrong}>Age · </Text>{suggestion.ageNote}</Text>
          <Text style={styles.cautionText}><Text style={styles.cautionStrong}>Pregnancy & breastfeeding · </Text>{suggestion.pregnancyNote}</Text>
          <Text style={styles.cautionText}><Text style={styles.cautionStrong}>Medicines · </Text>{suggestion.interactions}</Text>
        </View>
      ) : null}

      {suggestion.caution ? <SafetyNote kind="warning">{suggestion.caution}</SafetyNote> : null}

      <View style={styles.actions}>
        <PrimaryButton label="How to prepare" onPress={() => router.push({ pathname: '/recipe/[id]', params: { id: suggestion.id } })} />
        <PrimaryButton
          label="Ask SWANIRMIT"
          tone="light"
          onPress={() => router.push({ pathname: '/recipe/[id]', params: { id: suggestion.id, ask: '1' } })}
        />
      </View>
    </Card>
  );
}

export default function ResultsScreen() {
  const { draft, inventory, saveCheck, clearDraft, draftSavedAt, beginEditAnswers, startFreshCheck } = useApp();
  const saved = useRef(false);
  const result = draft ? evaluateWellness(draft, inventory) : null;

  useEffect(() => {
    if (!draft || !result || saved.current) return;
    saved.current = true;
    const status = result.urgent
      ? 'urgent_care'
      : result.withholdPreparations
        ? 'clinician_evaluation'
        : result.suggestions.length
          ? 'suggestions_available'
          : 'comfort_guidance';
    const withholdReason = result.urgent ? result.urgentReason : result.withholdPreparations ? result.withholdReason : undefined;
    const guidance = result.urgent ? result.care.subtitle : result.withholdPreparations ? result.withholdReason : result.summary;
    void saveCheck({
      symptoms: draft.symptoms,
      suggestions: result.suggestions.map((item) => item.title),
      urgent: result.urgent,
      status,
      level: result.level,
      answers: draft,
      ...(guidance ? { guidance } : {}),
      ...(withholdReason ? { withholdReason } : {}),
      ...(draftSavedAt ? { draftSavedAt } : {}),
    });
  }, [draft, result, saveCheck, draftSavedAt]);

  if (!draft || !result) {
    return (
      <Screen>
        <BackButton onPress={() => router.back()} />
        <Card style={styles.noneCard}>
          <Text style={styles.emptyTitle}>No check in progress</Text>
          <Text style={styles.noneCopy}>Start a short wellness check to see kitchen options and comfort guidance.</Text>
          <PrimaryButton label="Start Wellness Check" onPress={() => { startFreshCheck(); router.replace('/questionnaire'); }} />
        </Card>
      </Screen>
    );
  }

  const urgent = result.level === 'C';

  /**
   * Browser Back from a result must not strand the user on a blank questionnaire:
   * returning re-opens the answers that produced this result, so they stay visible
   * and editable instead of silently deciding nothing.
   */
  const goBack = () => {
    beginEditAnswers();
    router.replace('/questionnaire');
  };

  const startAnother = () => {
    startFreshCheck();
    router.replace('/questionnaire');
  };

  return (
    <Screen>
      <BackButton onPress={goBack} />

      <View style={styles.heading}>
        <Text style={[styles.eyebrow, urgent && styles.eyebrowUrgent]}>
          {urgent ? 'SWANIRMIT · URGENT SAFETY GUIDANCE' : 'SWANIRMIT · YOUR KITCHEN WELLNESS GUIDE'}
        </Text>
        <Text style={[styles.title, urgent && styles.titleUrgent]}>
          {urgent ? 'Please get emergency help now.' : 'Your SWANIRMIT Kitchen Wellness Guide'}
        </Text>
        <Text style={styles.copy}>{urgent ? result.urgentReason : result.summary}</Text>
      </View>

      {urgent ? (
        <View style={styles.emergencyBanner}>
          <Text style={styles.emergencyBannerIcon}>🚨</Text>
          <View style={styles.emergencyBannerCopy}>
            <Text style={styles.emergencyBannerTitle}>Emergency — call 112 in India now</Text>
            <Text style={styles.emergencyBannerText}>Do not wait. No food, drink, herbal preparation or home remedy is shown for this result.</Text>
          </View>
        </View>
      ) : null}

      {urgent ? <ImmediateCarePanel care={result.care} /> : null}

      <Card style={styles.answersCard}>
        <Text style={styles.miniLabel}>WHAT YOU TOLD US</Text>
        <View style={styles.pillRow}>
          {draft.symptoms.map((symptom) => (
            <View key={symptom} style={styles.answerChip}><Text style={styles.answerChipText}>{symptom}</Text></View>
          ))}
        </View>
        <Text style={styles.answerMeta}>
          {[draft.severity && `${draft.severity} intensity`, draft.duration && `started ${draft.duration.toLowerCase()}`, draft.ageRange].filter(Boolean).join(' · ')}
        </Text>
        {draft.allergies.trim() ? <Text style={styles.answerMeta}>Allergies noted: {draft.allergies.trim()}</Text> : null}
        {draft.warningSigns.length ? (
          <View style={styles.flagBlock}>
            <Text style={styles.flagLabel}>EMERGENCY SIGNS YOU SELECTED</Text>
            <View style={styles.pillRow}>
              {draft.warningSigns.map((sign) => (
                <View key={sign} style={styles.flagChip}><Text style={styles.flagChipText}>{sign}</Text></View>
              ))}
            </View>
          </View>
        ) : null}
        {draft.headacheWarningSigns.length ? (
          <View style={styles.flagBlock}>
            <Text style={styles.flagLabel}>HEADACHE RED FLAGS YOU SELECTED</Text>
            <View style={styles.pillRow}>
              {draft.headacheWarningSigns.map((sign) => (
                <View key={sign} style={styles.flagChip}><Text style={styles.flagChipText}>{sign}</Text></View>
              ))}
            </View>
          </View>
        ) : null}
        {draftSavedAt ? <Text style={styles.answerMeta}>Answers recorded {new Date(draftSavedAt).toLocaleString()}</Text> : null}
        <Text style={styles.savedNote}>Saved in this device&apos;s History.</Text>
        <TextButton label="Change my answers" onPress={() => { beginEditAnswers(); router.push('/questionnaire'); }} />
      </Card>

      {!urgent && result.withholdReason ? (
        <SafetyNote kind="warning">{result.withholdReason}</SafetyNote>
      ) : null}

      {!urgent ? <ImmediateCarePanel care={result.care} /> : null}

      {urgent ? (
        <>
          <Card style={styles.rulesCard}>
            <Text style={styles.cardTitle}>Why you are seeing this</Text>
            {result.rules.map((rule) => <Text key={rule} style={styles.ruleText}>• {rule}</Text>)}
          </Card>
          <PrimaryButton label="Start another check" onPress={startAnother} />
          <PrimaryButton label="Return home" tone="light" onPress={() => { startFreshCheck(); router.replace('/home'); }} />
        </>
      ) : (
        <>
          {result.suggestions.length ? (
            <>
              <SectionTitle title={`Kitchen options for you (${result.suggestions.length})`} />
              <Text style={styles.sectionIntro}>
                Chosen for what you described and what is actually in your kitchen. Missing ingredients are labelled, never assumed.
              </Text>
              {result.suggestions.map((suggestion) => <PreparationCard key={suggestion.id} suggestion={suggestion} />)}
            </>
          ) : (
            <Card style={styles.noneCard}>
              <Text style={styles.cardTitle}>No preparation is the right choice here</Text>
              <Text style={styles.noneCopy}>
                SWANIRMIT will not invent a preparation just to fill this space. The comfort steps above, and the everyday options below, are the honest answer for what you described.
              </Text>
            </Card>
          )}

          <Card style={styles.alternativesCard}>
            <Text style={styles.cardTitle}>Everyday options alongside this</Text>
            <Text style={styles.alternativesCopy}>
              These are not preparations and they are not treatments. They are ordinary things that help many people feel more comfortable.
            </Text>
            {result.alternatives.map((item) => <Bullet key={item}>{item}</Bullet>)}
          </Card>

          {result.comfortTips.length ? (
            <Card style={styles.comfortCard}>
              <Text style={styles.cardTitle}>Comfort measures for your symptoms</Text>
              {result.comfortTips.slice(0, 5).map((tip) => <Bullet key={tip}>{tip}</Bullet>)}
            </Card>
          ) : null}

          {result.ingredientIds.length ? (
            <Card style={styles.exploreCard}>
              <Text style={styles.cardTitle}>Learn about these ingredients</Text>
              <Text style={styles.exploreCopy}>
                Household uses, traditional context, storage, cautions and preparation notes — with traditional use labelled as traditional use.
              </Text>
              <View style={styles.pillRow}>
                {result.ingredientIds.map((id) => (
                  <Pressable
                    key={id}
                    accessibilityRole="button"
                    onPress={() => router.push({ pathname: '/ingredient/[id]', params: { id } })}
                    style={({ pressed }) => [styles.ingredientChip, pressed && styles.pressed]}
                  >
                    <Text style={styles.ingredientChipText}>{labelFor(id)} ›</Text>
                  </Pressable>
                ))}
              </View>
              <TextButton label="Explore your kitchen" onPress={() => router.push('/ingredients')} />
              <TextButton label="Browse all preparations" onPress={() => router.push('/preparations')} />
            </Card>
          ) : null}

          <Card style={styles.guidance}>
            <Text style={styles.cardTitle}>General next steps</Text>
            {result.generalGuidance.map((item) => <Bullet key={item}>{item}</Bullet>)}
          </Card>

          {result.care.warningSigns.length ? (
            <Card style={styles.whenToSeekCard}>
              <Text style={styles.cardTitle}>When and how to seek professional help</Text>
              <Text style={styles.whenToSeekIntro}>
                {result.level === 'B'
                  ? 'A kitchen preparation is not the right next step here. Arrange a clinical assessment as described above, and get help sooner if you notice any of these.'
                  : 'Most mild discomfort settles with rest and comfort. Get help sooner if you notice any of these, or if you are worried.'}
              </Text>
              <View style={styles.whenToSeekRow}>
                <View style={styles.whenBlock}>
                  <Text style={styles.miniLabel}>GET HELP SOONER IF YOU NOTICE</Text>
                  {result.care.warningSigns.map((item) => (
                    <View key={item} style={styles.whenBullet}><Text style={styles.whenBulletText}>• {item}</Text></View>
                  ))}
                </View>
                <View style={styles.whenBlock}>
                  <Text style={styles.miniLabel}>HOW TO ARRANGE CARE</Text>
                  {result.care.careArrangement.slice(0, 3).map((item) => (
                    <View key={item} style={styles.whenBullet}><Text style={styles.whenBulletText}>• {item}</Text></View>
                  ))}
                </View>
              </View>
              {result.level === 'B' ? (
                <Text style={styles.whenToSeekNote}>
                  If you cannot tell whether it is urgent, contact a clinician or pharmacist advice line now and describe what you feel — do not wait to see which list it belongs to.
                </Text>
              ) : null}
            </Card>
          ) : null}

          <Card style={styles.rulesCard}>
            <Text style={styles.cardTitle}>How this match was made</Text>
            {result.rules.map((rule) => <Text key={rule} style={styles.ruleText}>• {rule}</Text>)}
          </Card>

          <Text style={styles.footnote}>
            Traditional use is described as traditional use. It is not the same as proven medical evidence, and nothing here is a diagnosis or a prescription.
          </Text>

          <PrimaryButton label="Start another check" onPress={startAnother} />
          <PrimaryButton label="Finish and view history" tone="light" onPress={() => { router.replace('/history'); void clearDraft(); }} />
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { gap: 7 },
  eyebrow: { color: palette.leaf, fontFamily: font, fontSize: 9.5, letterSpacing: 1.1, fontWeight: '800' },
  eyebrowUrgent: { color: palette.red },
  title: { color: palette.forestDark, fontFamily: displayFont, fontSize: 27, lineHeight: 33, fontWeight: '700', letterSpacing: -0.3 },
  titleUrgent: { color: '#6B2522' },
  copy: { color: palette.textMuted, fontFamily: font, fontSize: 14, lineHeight: 21 },
  emergencyBanner: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', padding: 15, borderRadius: radius.large, backgroundColor: palette.red },
  emergencyBannerIcon: { fontSize: 24 },
  emergencyBannerCopy: { flex: 1, gap: 3 },
  emergencyBannerTitle: { color: '#FFFDF7', fontFamily: font, fontSize: 15, fontWeight: '800', lineHeight: 20 },
  emergencyBannerText: { color: '#FFE9E5', fontFamily: font, fontSize: 12.5, lineHeight: 18 },
  answersCard: { gap: 8, backgroundColor: palette.cream },
  answerChip: { paddingVertical: 5, paddingHorizontal: 10, borderRadius: radius.pill, backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.line },
  answerChipText: { color: palette.forestDark, fontFamily: font, fontSize: 12, fontWeight: '700' },
  answerMeta: { color: palette.textMuted, fontFamily: font, fontSize: 12, lineHeight: 17 },
  savedNote: { color: palette.leaf, fontFamily: font, fontSize: 11.5, fontWeight: '700' },
  flagBlock: { gap: 5, paddingTop: 2 },
  flagLabel: { color: palette.red, fontFamily: font, fontSize: 9.5, fontWeight: '800', letterSpacing: 1 },
  flagChip: { paddingVertical: 5, paddingHorizontal: 10, borderRadius: radius.pill, backgroundColor: palette.redSoft, borderWidth: 1, borderColor: 'rgba(168,58,50,0.24)' },
  flagChipText: { color: '#6B2522', fontFamily: font, fontSize: 12, fontWeight: '700' },
  cardTitle: { color: palette.forestDark, fontFamily: displayFont, fontSize: 17, fontWeight: '700' },
  sectionIntro: { color: palette.textMuted, fontFamily: font, fontSize: 13, lineHeight: 19 },
  bulletRow: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  bullet: { color: palette.leaf, fontFamily: font, fontSize: 17, lineHeight: 20 },
  bulletWarning: { color: palette.amber },
  bulletText: { flex: 1, color: palette.textMuted, fontFamily: font, fontSize: 14, lineHeight: 20 },
  rulesCard: { gap: 7, backgroundColor: palette.cream },
  ruleText: { color: palette.textMuted, fontFamily: font, fontSize: 12.5, lineHeight: 18 },
  suggestion: { gap: 15, padding: 19 },
  suggestionTop: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  recipeIcon: { width: 50, height: 50, backgroundColor: palette.leafSoft, borderRadius: radius.medium, alignItems: 'center', justifyContent: 'center' },
  recipeEmoji: { fontSize: 25 },
  suggestionTitleWrap: { flex: 1, gap: 3 },
  suggestionCategory: { color: palette.leaf, fontFamily: font, fontSize: 8.5, fontWeight: '800', letterSpacing: 0.8 },
  suggestionTitle: { color: palette.forestDark, fontFamily: displayFont, fontSize: 20, lineHeight: 25, fontWeight: '700' },
  time: { color: palette.textMuted, fontFamily: font, fontSize: 11.5 },
  favButton: { width: 44, height: 44, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.cream, borderWidth: 1, borderColor: palette.line },
  favButtonOn: { backgroundColor: palette.lotusSoft, borderColor: 'rgba(217,140,150,0.4)' },
  favGlyph: { color: palette.textMuted, fontSize: 21, lineHeight: 23 },
  favGlyphOn: { color: '#A8454F' },
  reasonBlock: { gap: 3, padding: 11, borderRadius: radius.small, backgroundColor: palette.leafSoft },
  reasonLabel: { color: palette.leaf, fontFamily: font, fontSize: 9, fontWeight: '800', letterSpacing: 1 },
  reasonText: { color: palette.forest, fontFamily: font, fontSize: 12.5, lineHeight: 18, fontWeight: '600' },
  traditional: { color: palette.brown, fontFamily: displayFont, fontSize: 14, lineHeight: 21, fontStyle: 'italic' },
  ingredientsBlock: { gap: 8 },
  miniLabel: { color: palette.leaf, fontFamily: font, fontSize: 9.5, fontWeight: '800', letterSpacing: 1 },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  haveChip: { paddingVertical: 6, paddingHorizontal: 11, borderRadius: radius.pill, backgroundColor: palette.leafSoft, borderWidth: 1, borderColor: 'rgba(92,139,60,0.22)' },
  haveChipText: { color: palette.forest, fontFamily: font, fontSize: 12, fontWeight: '700' },
  missingChip: { paddingVertical: 6, paddingHorizontal: 11, borderRadius: radius.pill, backgroundColor: palette.lotusSoft, borderWidth: 1, borderColor: 'rgba(217,140,150,0.35)' },
  missingChipText: { color: '#9C4F59', fontFamily: font, fontSize: 12, fontWeight: '700' },
  missingNote: { color: palette.textMuted, fontFamily: font, fontSize: 11.5, lineHeight: 16 },
  detail: { gap: 4, padding: 13, borderRadius: radius.medium, backgroundColor: palette.surfaceMuted },
  detailTitle: { color: palette.forestDark, fontFamily: font, fontSize: 12.5, fontWeight: '800' },
  detailText: { color: palette.text, fontFamily: font, fontSize: 13.5, lineHeight: 20 },
  measurements: { gap: 8 },
  measurementRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 9 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: palette.sageDeep, marginTop: 7 },
  measurementText: { flex: 1, color: palette.text, fontFamily: font, fontSize: 14, lineHeight: 20 },
  steps: { gap: 11 },
  stepRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  number: { width: 24, height: 24, borderRadius: 9, backgroundColor: palette.leafSoft, alignItems: 'center', justifyContent: 'center' },
  numberText: { color: palette.forest, fontFamily: font, fontSize: 11.5, fontWeight: '800' },
  stepText: { flex: 1, color: palette.textMuted, fontFamily: font, fontSize: 13.5, lineHeight: 20 },
  evidenceBlock: { gap: 5, padding: 13, borderRadius: radius.medium, backgroundColor: palette.surfaceMuted, borderWidth: 1, borderColor: palette.line },
  evidenceLabel: { color: palette.leaf, fontFamily: font, fontSize: 9, fontWeight: '800', letterSpacing: 1 },
  evidenceText: { color: palette.textMuted, fontFamily: font, fontSize: 12, lineHeight: 18 },
  evidenceStrong: { fontWeight: '800', color: palette.text },
  sourceText: { color: palette.textSoft, fontFamily: font, fontSize: 10.5, lineHeight: 15, marginTop: 2 },
  cautionToggle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, minHeight: 44, paddingVertical: 8, paddingHorizontal: 12, borderRadius: radius.small, backgroundColor: palette.brownSoft },
  cautionToggleText: { flex: 1, color: palette.brown, fontFamily: font, fontSize: 12.5, fontWeight: '700' },
  cautionChevron: { color: palette.brown, fontFamily: font, fontSize: 16, fontWeight: '800' },
  cautionBlock: { gap: 6, padding: 13, borderRadius: radius.medium, backgroundColor: palette.brownSoft, borderWidth: 1, borderColor: 'rgba(122,78,44,0.14)' },
  cautionText: { color: '#5C4530', fontFamily: font, fontSize: 12.5, lineHeight: 18 },
  cautionStrong: { fontWeight: '800', color: palette.brown },
  actions: { gap: 9 },
  noneCard: { gap: 9 },
  noneCopy: { color: palette.textMuted, fontFamily: font, fontSize: 14, lineHeight: 21 },
  alternativesCard: { gap: 9, backgroundColor: palette.surfaceMuted },
  alternativesCopy: { color: palette.textMuted, fontFamily: font, fontSize: 12.5, lineHeight: 18 },
  comfortCard: { gap: 10, backgroundColor: palette.leafSoft, borderColor: 'rgba(92,139,60,0.18)' },
  exploreCard: { gap: 9 },
  exploreCopy: { color: palette.textMuted, fontFamily: font, fontSize: 12.5, lineHeight: 18 },
  ingredientChip: { minHeight: 38, justifyContent: 'center', paddingVertical: 7, paddingHorizontal: 13, borderRadius: radius.pill, backgroundColor: palette.cream, borderWidth: 1, borderColor: palette.line },
  ingredientChipText: { color: palette.forestDark, fontFamily: font, fontSize: 13, fontWeight: '700' },
  guidance: { gap: 12, backgroundColor: palette.surfaceMuted },
  whenToSeekCard: { gap: 11, backgroundColor: palette.amberSoft, borderColor: 'rgba(143,90,22,0.28)' },
  whenToSeekIntro: { color: palette.text, fontFamily: font, fontSize: 13.5, lineHeight: 20, marginBottom: 4 },
  whenToSeekRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  whenBlock: { flex: 1, minWidth: 200, gap: 6 },
  whenBullet: { paddingVertical: 3, paddingHorizontal: 4 },
  whenBulletText: { color: palette.text, fontFamily: font, fontSize: 12.5, lineHeight: 18 },
  whenToSeekNote: { color: palette.amber, fontFamily: font, fontSize: 11.5, lineHeight: 16, fontStyle: 'italic', marginTop: 2 },
  emptyTitle: { color: palette.text, fontSize: 18, fontFamily: displayFont, fontWeight: '700' },
  footnote: { color: palette.textMuted, fontFamily: font, fontSize: 11.5, lineHeight: 17, fontStyle: 'italic' },
  pressed: { opacity: 0.72 },
});
