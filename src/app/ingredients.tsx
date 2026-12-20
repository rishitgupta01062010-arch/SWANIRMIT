import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { BackButton, Card, Pill, Screen, SectionTitle, TextButton } from '@/components/app-ui';
import { IngredientArt, KnowledgeLegend } from '@/components/ingredient-art';
import { displayFont, font, palette, radius } from '@/constants/design';
import { useApp } from '@/context/app-context';
import { INGREDIENT_CATEGORIES, INGREDIENTS, searchIngredients, type IngredientCategory } from '@/lib/ingredient-library';
import { recipesUsingIngredient } from '@/lib/wellness-engine';

export default function ExploreKitchenScreen() {
  const { inventory } = useApp();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<IngredientCategory | 'All'>('All');

  const results = useMemo(() => {
    const searched = searchIngredients(query);
    return category === 'All' ? searched : searched.filter((item) => item.category === category);
  }, [query, category]);

  const inKitchen = INGREDIENTS.filter((item) => inventory.includes(item.id)).length;

  return (
    <Screen keyboardShouldPersistTaps="handled">
      <BackButton onPress={() => router.back()} />

      <View style={styles.heading}>
        <Text style={styles.eyebrow}>EXPLORE YOUR KITCHEN</Text>
        <Text style={styles.title}>Everyday ingredients, explained honestly.</Text>
        <Text style={styles.copy}>
          Household uses, traditional context, ordinary food preparation, storage and the cautions that matter — for the
          ingredients already in Indian kitchens.
        </Text>
        <TextButton label="Browse all preparations" onPress={() => router.push('/preparations')} />
      </View>

      <Card style={styles.statsCard}>
        <View>
          <Text style={styles.statNumber}>{inKitchen}<Text style={styles.statSlash}>/{INGREDIENTS.length}</Text></Text>
          <Text style={styles.statLabel}>ingredients marked in your kitchen</Text>
        </View>
        <Pressable accessibilityRole="button" onPress={() => router.push('/inventory')} style={({ pressed }) => [styles.statLink, pressed && styles.pressed]}>
          <Text style={styles.statLinkText}>Update kitchen</Text>
          <Text style={styles.statArrow}>›</Text>
        </Pressable>
      </Card>

      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder="Search ingredients, e.g. tulsi, honey, storage"
        placeholderTextColor={palette.textSoft}
        accessibilityLabel="Search the ingredient library"
        style={styles.search}
      />

      <View style={styles.filters}>
        <Pill label="All" selected={category === 'All'} onPress={() => setCategory('All')} />
        {INGREDIENT_CATEGORIES.map((item) => (
          <Pill key={item} label={item} selected={category === item} onPress={() => setCategory(item)} />
        ))}
      </View>

      {results.length ? (
        <View style={styles.grid}>
          {results.map((ingredient) => {
            const usedIn = recipesUsingIngredient(ingredient.id).length;
            const have = inventory.includes(ingredient.id);
            return (
              <Pressable
                key={ingredient.id}
                accessibilityRole="button"
                accessibilityLabel={`${ingredient.label}. ${have ? 'In your kitchen.' : 'Not marked in your kitchen.'} Open ingredient page.`}
                onPress={() => router.push({ pathname: '/ingredient/[id]', params: { id: ingredient.id } })}
                style={({ pressed }) => [styles.card, pressed && styles.pressed]}
              >
                <View style={styles.cardTop}>
                  <IngredientArt icon={ingredient.icon} tone={ingredient.tone} size={58} label={ingredient.label} />
                  {have ? <View style={styles.haveChip}><Text style={styles.haveChipText}>In kitchen</Text></View> : null}
                </View>
                <Text style={styles.cardTitle}>{ingredient.label}</Text>
                <Text style={styles.cardCategory}>{ingredient.category}</Text>
                <Text style={styles.cardSummary} numberOfLines={3}>{ingredient.summary}</Text>
                <Text style={styles.cardMeta}>{usedIn} preparation{usedIn === 1 ? '' : 's'} in SWANIRMIT</Text>
              </Pressable>
            );
          })}
        </View>
      ) : (
        <Card style={styles.empty}>
          <Text style={styles.emptyTitle}>No ingredient matches that search</Text>
          <Text style={styles.emptyCopy}>Try a shorter word, or choose a category above.</Text>
        </Card>
      )}

      <SectionTitle title="Responsible knowledge" />
      <Card style={styles.legendCard}>
        <KnowledgeLegend />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { gap: 7 },
  eyebrow: { color: palette.leaf, fontFamily: font, fontSize: 9.5, letterSpacing: 1.2, fontWeight: '800' },
  title: { color: palette.forestDark, fontFamily: displayFont, fontSize: 30, lineHeight: 36, fontWeight: '700', letterSpacing: -0.4 },
  copy: { color: palette.textMuted, fontFamily: font, fontSize: 14, lineHeight: 21 },
  statsCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingVertical: 15 },
  statNumber: { color: palette.forest, fontFamily: displayFont, fontSize: 28, fontWeight: '700' },
  statSlash: { color: palette.textMuted, fontSize: 16, fontWeight: '400' },
  statLabel: { color: palette.textMuted, fontFamily: font, fontSize: 11.5, lineHeight: 16 },
  statLink: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44 },
  statLinkText: { color: palette.leaf, fontFamily: font, fontSize: 13, fontWeight: '800' },
  statArrow: { color: palette.leaf, fontSize: 22, lineHeight: 22 },
  pressed: { opacity: 0.72 },
  search: { minHeight: 50, borderWidth: 1, borderColor: palette.line, borderRadius: 14, paddingHorizontal: 14, color: palette.text, fontFamily: font, fontSize: 15, backgroundColor: palette.surface },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 11 },
  card: { flexGrow: 1, flexBasis: '46%', minWidth: 150, gap: 5, padding: 13, borderRadius: radius.large, backgroundColor: palette.surface, borderWidth: 1, borderColor: 'rgba(31,77,51,0.08)', shadowColor: palette.shadow, shadowOpacity: 1, shadowRadius: 14, shadowOffset: { width: 0, height: 5 }, elevation: 1 },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 6, marginBottom: 3 },
  haveChip: { backgroundColor: palette.leafSoft, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 3 },
  haveChipText: { color: palette.forest, fontFamily: font, fontSize: 9, fontWeight: '800', letterSpacing: 0.3 },
  cardTitle: { color: palette.forestDark, fontFamily: displayFont, fontSize: 17, fontWeight: '700' },
  cardCategory: { color: palette.leaf, fontFamily: font, fontSize: 9.5, fontWeight: '800', letterSpacing: 0.7, textTransform: 'uppercase' },
  cardSummary: { color: palette.textMuted, fontFamily: font, fontSize: 12, lineHeight: 17 },
  cardMeta: { color: palette.brown, fontFamily: font, fontSize: 10.5, fontWeight: '700', marginTop: 3 },
  empty: { gap: 6 },
  emptyTitle: { color: palette.forestDark, fontFamily: displayFont, fontSize: 17, fontWeight: '700' },
  emptyCopy: { color: palette.textMuted, fontFamily: font, fontSize: 13.5, lineHeight: 20 },
  legendCard: { gap: 8 },
});
