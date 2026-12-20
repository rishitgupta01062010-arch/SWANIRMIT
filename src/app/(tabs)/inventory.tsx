import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Card, Pill, PrimaryButton, SafetyNote, Screen, SectionTitle, TextButton } from '@/components/app-ui';
import { IngredientArt } from '@/components/ingredient-art';
import { displayFont, font, palette, radius } from '@/constants/design';
import { useApp } from '@/context/app-context';
import { INGREDIENT_CATEGORIES, INGREDIENTS, ingredientByName } from '@/lib/ingredient-library';
import { kitchenPotential } from '@/lib/wellness-engine';

export default function InventoryScreen() {
  const { inventory, toggleIngredient, addIngredient } = useApp();
  const [custom, setCustom] = useState('');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<string>('All');

  const potential = useMemo(() => kitchenPotential(inventory), [inventory]);
  const selected = INGREDIENTS.filter((item) => inventory.includes(item.id));
  const customItems = inventory.filter((item) => !ingredientByName(item));
  const visible = INGREDIENTS.filter((item) => {
    const matchesFilter = filter === 'All' || item.category === filter;
    const matchesQuery = !query.trim() || `${item.label} ${item.summary}`.toLowerCase().includes(query.trim().toLowerCase());
    return matchesFilter && matchesQuery;
  });

  const add = async () => {
    await addIngredient(custom);
    setCustom('');
  };

  return (
    <Screen keyboardShouldPersistTaps="handled">
      <View style={styles.heading}>
        <Text style={styles.eyebrow}>YOUR KITCHEN</Text>
        <Text style={styles.title}>What do you have at home?</Text>
        <Text style={styles.copy}>
          Mark only what is actually in your kitchen. SWANIRMIT uses this to show preparations you can explore — and it
          never assumes an ingredient is there.
        </Text>
      </View>

      <Card style={styles.summaryCard}>
        <View style={styles.summaryTop}>
          <View>
            <Text style={styles.summaryNumber}>{selected.length}<Text style={styles.summarySlash}>/{INGREDIENTS.length}</Text></Text>
            <Text style={styles.summaryLabel}>library ingredients in your kitchen</Text>
          </View>
          <View style={styles.summaryRight}>
            <Text style={styles.summaryNumber}>{potential.ready.length}</Text>
            <Text style={styles.summaryLabel}>preparations ready</Text>
          </View>
        </View>
        <PrimaryButton label="Explore Your Kitchen" tone="light" onPress={() => router.push('/ingredients')} />
        <PrimaryButton label="Browse all preparations" tone="light" onPress={() => router.push('/preparations')} />
      </Card>

      <SectionTitle title="Your Kitchen Potential" />
      <Card style={styles.potentialCard}>
        {potential.ready.length ? (
          <View style={styles.potentialBlock}>
            <Text style={styles.potentialLabel}>READY WITH WHAT YOU HAVE</Text>
            {potential.ready.map((recipe) => (
              <Pressable
                key={recipe.id}
                accessibilityRole="button"
                accessibilityLabel={`${recipe.title}. Open preparation guide.`}
                onPress={() => router.push({ pathname: '/recipe/[id]', params: { id: recipe.id } })}
                style={({ pressed }) => [styles.potentialRow, pressed && styles.pressed]}
              >
                <Text style={styles.potentialIcon}>{recipe.icon}</Text>
                <View style={styles.potentialCopy}>
                  <Text style={styles.potentialTitle}>{recipe.title}</Text>
                  <Text style={styles.potentialMeta}>{recipe.ingredients.join(' · ')} · {recipe.time}</Text>
                </View>
                <Text style={styles.potentialArrow}>›</Text>
              </Pressable>
            ))}
          </View>
        ) : (
          <View style={styles.potentialBlock}>
            <Text style={styles.potentialLabel}>NOTHING COMPLETE YET</Text>
            <Text style={styles.potentialEmpty}>Add the ingredients a preparation needs to unlock it. Nothing is assumed to be at home.</Text>
          </View>
        )}

        {potential.oneAway.length ? (
          <View style={styles.oneAwayBlock}>
            <Text style={styles.potentialLabel}>ONE INGREDIENT AWAY</Text>
            {potential.oneAway.slice(0, 4).map(({ recipe, missing }) => {
              const ingredient = ingredientByName(missing);
              return (
                <View key={recipe.id} style={styles.oneAwayRow}>
                  <Text style={styles.oneAwayIcon}>{recipe.icon}</Text>
                  <View style={styles.potentialCopy}>
                    <Text style={styles.oneAwayTitle}>{recipe.title}</Text>
                    <Text style={styles.oneAwayMeta}>Needs {ingredient?.label ?? missing}</Text>
                  </View>
                  <Pill label="Add" muted onPress={() => void toggleIngredient(missing)} />
                </View>
              );
            })}
          </View>
        ) : null}
      </Card>

      <SectionTitle title="Ingredients" action="Explore library" onAction={() => router.push('/ingredients')} />
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder="Search your kitchen list"
        placeholderTextColor={palette.textSoft}
        accessibilityLabel="Search kitchen ingredients"
        style={styles.search}
      />
      <View style={styles.filters}>
        <Pill label="All" selected={filter === 'All'} onPress={() => setFilter('All')} />
        {INGREDIENT_CATEGORIES.map((category) => (
          <Pill key={category} label={category} selected={filter === category} onPress={() => setFilter(category)} />
        ))}
      </View>

      <View style={styles.grid}>
        {visible.map((item) => {
          const have = inventory.includes(item.id);
          return (
            <Pressable
              key={item.id}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: have }}
              accessibilityLabel={`${item.label}, ${item.category}. ${have ? 'In your kitchen' : 'Not in your kitchen'}`}
              onPress={() => void toggleIngredient(item.id)}
              style={({ pressed }) => [styles.item, have && styles.itemOn, pressed && styles.pressed]}
            >
              <IngredientArt icon={item.icon} tone={item.tone} size={38} />
              <View style={styles.itemCopy}>
                <Text style={[styles.itemLabel, have && styles.itemLabelOn]}>{item.label}</Text>
                <Text style={styles.itemMeta}>{have ? 'In kitchen' : item.category}</Text>
              </View>
              <View style={[styles.check, have && styles.checkOn]}>{have ? <Text style={styles.tick}>✓</Text> : null}</View>
            </Pressable>
          );
        })}
      </View>
      {!visible.length ? <Text style={styles.noMatch}>No ingredient in this category matches your search.</Text> : null}

      <Card style={styles.customCard}>
        <Text style={styles.cardTitle}>Add another ingredient</Text>
        <Text style={styles.cardCopy}>Anything outside the library is kept as a custom item. It will not unlock a preparation unless a guide uses it.</Text>
        <View style={styles.customRow}>
          <TextInput
            value={custom}
            onChangeText={setCustom}
            placeholder="e.g. cardamom"
            placeholderTextColor={palette.textSoft}
            style={styles.input}
            onSubmitEditing={() => void add()}
            accessibilityLabel="Add a custom ingredient"
          />
          <View style={styles.addButton}><PrimaryButton label="Add" disabled={!custom.trim()} onPress={() => void add()} /></View>
        </View>
        {customItems.length ? (
          <View style={styles.customPills}>
            {customItems.map((item) => <Pill key={item} label={`${item} ×`} selected onPress={() => void toggleIngredient(item)} />)}
          </View>
        ) : null}
      </Card>

      <SafetyNote kind="warning">
        Ingredient availability does not mean an item is safe for you. Allergy, pregnancy, condition and medication details
        are considered during a wellness check.
      </SafetyNote>
      <TextButton label="Read the ingredient library" onPress={() => router.push('/ingredients')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { gap: 7 },
  eyebrow: { color: palette.leaf, fontFamily: font, fontSize: 10, letterSpacing: 1.1, fontWeight: '800' },
  title: { color: palette.forestDark, fontFamily: displayFont, fontSize: 30, lineHeight: 36, letterSpacing: -0.5, fontWeight: '700' },
  copy: { color: palette.textMuted, fontFamily: font, fontSize: 14, lineHeight: 21 },
  summaryCard: { gap: 14 },
  summaryTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', gap: 12 },
  summaryRight: { alignItems: 'flex-end' },
  summaryNumber: { color: palette.forest, fontFamily: displayFont, fontSize: 32, fontWeight: '700', lineHeight: 34 },
  summarySlash: { color: palette.textMuted, fontSize: 16, fontWeight: '400' },
  summaryLabel: { color: palette.textMuted, fontFamily: font, fontSize: 11.5, lineHeight: 16, maxWidth: 150 },
  potentialCard: { gap: 16 },
  potentialBlock: { gap: 8 },
  potentialLabel: { color: palette.leaf, fontFamily: font, fontSize: 9.5, fontWeight: '800', letterSpacing: 1 },
  potentialEmpty: { color: palette.textMuted, fontFamily: font, fontSize: 13, lineHeight: 19 },
  potentialRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, paddingVertical: 6, borderTopWidth: 1, borderTopColor: palette.line },
  potentialIcon: { fontSize: 22 },
  potentialCopy: { flex: 1, gap: 2 },
  potentialTitle: { color: palette.forestDark, fontFamily: font, fontSize: 14, fontWeight: '700' },
  potentialMeta: { color: palette.textMuted, fontFamily: font, fontSize: 11.5 },
  potentialArrow: { color: palette.leaf, fontSize: 24, fontWeight: '300' },
  oneAwayBlock: { gap: 4, paddingTop: 12, borderTopWidth: 1, borderTopColor: palette.line },
  oneAwayRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 46, paddingVertical: 4 },
  oneAwayIcon: { fontSize: 20 },
  oneAwayTitle: { color: palette.text, fontFamily: font, fontSize: 13.5, fontWeight: '700' },
  oneAwayMeta: { color: palette.brown, fontFamily: font, fontSize: 11.5 },
  pressed: { opacity: 0.7 },
  search: { minHeight: 48, borderWidth: 1, borderColor: palette.line, borderRadius: 14, paddingHorizontal: 13, color: palette.text, fontFamily: font, fontSize: 14, backgroundColor: palette.surface },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  item: { flexGrow: 1, flexBasis: '46%', minWidth: 150, flexDirection: 'row', alignItems: 'center', gap: 9, padding: 9, minHeight: 61, borderRadius: radius.medium, backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.line },
  itemOn: { backgroundColor: palette.leafSoft, borderColor: 'rgba(92,139,60,0.30)' },
  itemCopy: { flex: 1, gap: 2 },
  itemLabel: { color: palette.text, fontFamily: font, fontSize: 13.5, fontWeight: '700' },
  itemLabelOn: { color: palette.forestDark },
  itemMeta: { color: palette.textMuted, fontFamily: font, fontSize: 10, lineHeight: 13 },
  check: { width: 21, height: 21, borderRadius: 7, borderWidth: 1.5, borderColor: '#B7C0AC', alignItems: 'center', justifyContent: 'center' },
  checkOn: { backgroundColor: palette.forest, borderColor: palette.forest },
  tick: { color: '#FFFDF7', fontSize: 12, fontWeight: '900' },
  noMatch: { color: palette.textMuted, fontFamily: font, fontSize: 13 },
  customCard: { gap: 11 },
  cardTitle: { color: palette.forestDark, fontFamily: displayFont, fontSize: 16, fontWeight: '700' },
  cardCopy: { color: palette.textMuted, fontFamily: font, fontSize: 12.5, lineHeight: 18 },
  customRow: { flexDirection: 'row', gap: 8 },
  input: { flex: 1, height: 51, borderWidth: 1, borderColor: palette.line, borderRadius: 13, paddingHorizontal: 12, color: palette.text, fontFamily: font, fontSize: 15 },
  addButton: { width: 88 },
  customPills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
