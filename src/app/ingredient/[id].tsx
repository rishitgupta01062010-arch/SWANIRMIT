import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { BackButton, Card, Pill, SafetyNote, Screen, TextButton } from '@/components/app-ui';
import { IngredientArt, KnowledgeTag } from '@/components/ingredient-art';
import { displayFont, font, palette, radius } from '@/constants/design';
import { useApp } from '@/context/app-context';
import { getIngredient, INGREDIENTS } from '@/lib/ingredient-library';
import { RECIPES, recipesUsingIngredient } from '@/lib/wellness-engine';

/** Pre-render one page per library ingredient so shared links work directly. */
export function generateStaticParams(): { id: string }[] {
  return INGREDIENTS.map((ingredient) => ({ id: ingredient.id }));
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return <View style={styles.section}><Text style={styles.sectionTitle}>{title}</Text>{children}</View>;
}

function Bullets({ items }: { items: string[] }) {
  return (
    <View style={styles.bullets}>
      {items.map((item) => (
        <View key={item} style={styles.bulletRow}><View style={styles.bulletDot} /><Text style={styles.bulletText}>{item}</Text></View>
      ))}
    </View>
  );
}

export default function IngredientScreen() {
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  const ingredient = getIngredient(id);
  const { inventory, toggleIngredient } = useApp();

  if (!ingredient) {
    return (
      <Screen>
        <BackButton onPress={() => router.back()} />
        <Card>
          <Text style={styles.title}>Ingredient not found</Text>
          <Text style={styles.copy}>Open Explore Your Kitchen to choose an ingredient from the library.</Text>
          <TextButton label="Explore Your Kitchen" onPress={() => router.replace('/ingredients')} />
        </Card>
      </Screen>
    );
  }

  const have = inventory.includes(ingredient.id);
  const usedIn = recipesUsingIngredient(ingredient.id);

  return (
    <Screen>
      <BackButton onPress={() => router.back()} />

      <View style={styles.hero}>
        <IngredientArt icon={ingredient.icon} tone={ingredient.tone} size={104} label={ingredient.label} />
        <View style={styles.heroCopy}>
          <Text style={styles.eyebrow}>{ingredient.category.toUpperCase()}</Text>
          <Text style={styles.title}>{ingredient.label}</Text>
          <Text style={styles.copy}>{ingredient.summary}</Text>
        </View>
      </View>

      <View style={styles.kitchenRow}>
        <Pill label={have ? '✓ In your kitchen' : '+ Add to my kitchen'} selected={have} onPress={() => void toggleIngredient(ingredient.id)} />
        <Text style={styles.kitchenHint}>{have ? 'Tap to remove.' : 'Tap to mark what you have at home.'}</Text>
      </View>

      <Card style={styles.card}>
        <KnowledgeTag kind="traditional" />
        <Section title="Common household uses"><Bullets items={ingredient.householdUses} /></Section>
        <Section title="Traditional Indian context">
          <Text style={styles.body}>{ingredient.traditionalContext}</Text>
        </Section>
        <Section title="How it is commonly prepared in food">
          <Text style={styles.body}>{ingredient.foodPreparation}</Text>
        </Section>
        <Section title="Storage guidance"><Bullets items={ingredient.storage} /></Section>
        <Section title="Known cautions"><Bullets items={ingredient.cautions} /></Section>
      </Card>

      <Card style={styles.safetyCard}>
        <Text style={styles.safetyTitle}>Safety details</Text>
        <Section title="Allergy considerations"><Text style={styles.safetyText}>{ingredient.allergy}</Text></Section>
        <Section title="Age restrictions"><Text style={styles.safetyText}>{ingredient.age}</Text></Section>
        <Section title="Pregnancy & breastfeeding"><Text style={styles.safetyText}>{ingredient.pregnancy}</Text></Section>
        <Section title="Medication precautions"><Text style={styles.safetyText}>{ingredient.medication}</Text></Section>
      </Card>

      <View style={styles.knowledgeWrap}>
        <KnowledgeTag kind="food" />
      </View>

      <Section title={`Preparations in SWANIRMIT that use ${ingredient.label.toLowerCase()}`}>
        {usedIn.length ? (
          <View style={styles.recipeList}>
            {usedIn.map((recipe) => (
              <Card key={recipe.id} style={styles.recipeCard}>
                <View style={styles.recipeTop}>
                  <Text style={styles.recipeIcon}>{recipe.icon}</Text>
                  <View style={styles.recipeCopy}>
                    <Text style={styles.recipeTitle}>{recipe.title}</Text>
                    <Text style={styles.recipeMeta}>{recipe.time} · uses {recipe.ingredients.join(', ')}</Text>
                  </View>
                </View>
                <Text style={styles.recipeNote}>{recipe.mayHelp}</Text>
                <TextButton label="Open preparation guide" onPress={() => router.push({ pathname: '/recipe/[id]', params: { id: recipe.id } })} />
              </Card>
            ))}
          </View>
        ) : (
          <Card style={styles.card}><Text style={styles.copy}>This ingredient is part of the library but is not used by a listed preparation yet.</Text></Card>
        )}
      </Section>

      <SafetyNote>{ingredient.knowledgeNote}</SafetyNote>
      <TextButton label="Back to Explore Your Kitchen" onPress={() => router.replace('/ingredients')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  heroCopy: { flex: 1, gap: 5 },
  eyebrow: { color: palette.leaf, fontFamily: font, fontSize: 9.5, fontWeight: '800', letterSpacing: 1.1 },
  title: { color: palette.forestDark, fontFamily: displayFont, fontSize: 30, lineHeight: 35, fontWeight: '700', letterSpacing: -0.3 },
  copy: { color: palette.textMuted, fontFamily: font, fontSize: 13.5, lineHeight: 20 },
  body: { color: palette.text, fontFamily: font, fontSize: 13.5, lineHeight: 21 },
  kitchenRow: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  kitchenHint: { color: palette.textMuted, fontFamily: font, fontSize: 11.5 },
  card: { gap: 16 },
  section: { gap: 7 },
  sectionTitle: { color: palette.forestDark, fontFamily: displayFont, fontSize: 16, fontWeight: '700' },
  bullets: { gap: 7 },
  bulletRow: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  bulletDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: palette.sageDeep, marginTop: 8 },
  bulletText: { flex: 1, color: palette.text, fontFamily: font, fontSize: 13.5, lineHeight: 21 },
  safetyCard: { gap: 14, backgroundColor: palette.brownSoft, borderColor: 'rgba(122,78,44,0.16)' },
  safetyTitle: { color: palette.brown, fontFamily: displayFont, fontSize: 17, fontWeight: '700' },
  safetyText: { color: '#5C4530', fontFamily: font, fontSize: 13, lineHeight: 20 },
  knowledgeWrap: { marginTop: -4 },
  recipeList: { gap: 10 },
  recipeCard: { gap: 9, padding: 14, borderRadius: radius.medium },
  recipeTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  recipeIcon: { fontSize: 24 },
  recipeCopy: { flex: 1, gap: 2 },
  recipeTitle: { color: palette.forestDark, fontFamily: displayFont, fontSize: 16, fontWeight: '700' },
  recipeMeta: { color: palette.textMuted, fontFamily: font, fontSize: 11.5 },
  recipeNote: { color: palette.textMuted, fontFamily: font, fontSize: 12.5, lineHeight: 18 },
});
