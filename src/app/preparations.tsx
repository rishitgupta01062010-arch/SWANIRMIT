import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { BackButton, Card, Pill, Screen } from '@/components/app-ui';
import { displayFont, font, palette, radius } from '@/constants/design';
import { useApp } from '@/context/app-context';
import { categoryForRecipe, filterPreparations, PREPARATION_CATEGORIES, preparationAvailability, type PreparationCategory } from '@/lib/preparation-library';
import { RECIPES, type Recipe } from '@/lib/wellness-engine';

function FavouriteButton({ recipe, large = false }: { recipe: Recipe; large?: boolean }) {
  const { favourites, toggleFavourite } = useApp();
  const saved = favourites.includes(recipe.id);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={saved ? `Remove ${recipe.title} from favourites` : `Save ${recipe.title} to favourites`}
      accessibilityState={{ selected: saved }}
      hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
      onPress={() => void toggleFavourite(recipe.id)}
      style={({ pressed }) => [large ? styles.favLarge : styles.fav, saved && styles.favOn, pressed && styles.pressed]}
    >
      <Text style={[large ? styles.favLargeText : styles.favText, saved && styles.favTextOn]}>{saved ? '♥' : '♡'}</Text>
      {large ? <Text style={[styles.favLargeLabel, saved && styles.favTextOn]}>{saved ? 'Saved in favourites' : 'Save to favourites'}</Text> : null}
    </Pressable>
  );
}

export default function PreparationsScreen() {
  const { inventory, favourites } = useApp();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<PreparationCategory>('All');
  const [favouritesOnly, setFavouritesOnly] = useState(false);

  const results = useMemo(
    () => filterPreparations({ query, category, favouritesOnly, favourites }),
    [query, category, favouritesOnly, favourites],
  );

  return (
    <Screen keyboardShouldPersistTaps="handled">
      <BackButton onPress={() => router.back()} />

      <View style={styles.heading}>
        <Text style={styles.eyebrow}>{RECIPES.length} SAFE PREPARATIONS & PRACTICES</Text>
        <Text style={styles.title}>Explore preparations</Text>
        <Text style={styles.copy}>
          Gentle kitchen-based comfort ideas with clear cautions. These are for comfort and general wellness — not cures and not a substitute for medical care.
        </Text>
      </View>

      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder="Search by name, ingredient or symptom"
        placeholderTextColor={palette.textSoft}
        accessibilityLabel="Search preparations"
        style={styles.search}
      />

      <View style={styles.filters}>
        {PREPARATION_CATEGORIES.map((item) => (
          <Pill key={item} label={item} selected={category === item} onPress={() => setCategory(item)} />
        ))}
        <Pill label={`♥ Favourites${favourites.length ? ` (${favourites.length})` : ''}`} selected={favouritesOnly} onPress={() => setFavouritesOnly((value) => !value)} />
      </View>

      <Text style={styles.resultCount}>{results.length} {results.length === 1 ? 'preparation' : 'preparations'}{category !== 'All' ? ` in ${category}` : ''}</Text>

      {results.length ? (
        <View style={styles.grid}>
          {results.map((recipe) => {
            const availability = preparationAvailability(recipe, inventory);
            const saved = favourites.includes(recipe.id);
            return (
              <Card key={recipe.id} style={styles.card}>
                <View style={styles.cardTop}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${recipe.title}. Open preparation guide.`}
                    onPress={() => router.push({ pathname: '/recipe/[id]', params: { id: recipe.id } })}
                    style={({ pressed }) => [styles.cardMain, pressed && styles.pressed]}
                  >
                    <View style={styles.iconWrap}><Text style={styles.icon}>{recipe.icon}</Text></View>
                    <View style={styles.cardCopy}>
                      <Text style={styles.cardCategory}>{categoryForRecipe(recipe).toUpperCase()} · {recipe.time.toUpperCase()}</Text>
                      <Text style={styles.cardTitle}>{recipe.title}</Text>
                      <Text style={styles.cardText} numberOfLines={2}>{recipe.mayHelp}</Text>
                    </View>
                  </Pressable>
                  <FavouriteButton recipe={recipe} />
                </View>
                <View style={styles.cardFooter}>
                  <View style={[styles.readyChip, availability.missing.length > 0 && styles.almostChip]}>
                    <Text style={[styles.readyText, availability.missing.length > 0 && styles.almostText]}>
                      {availability.missing.length === 0 ? '✓ Ready in your kitchen' : `Needs ${availability.missing.length} item${availability.missing.length === 1 ? '' : 's'}`}
                    </Text>
                  </View>
                  {saved ? <Text style={styles.savedMark}>♥ Favourite</Text> : null}
                </View>
              </Card>
            );
          })}
        </View>
      ) : (
        <Card style={styles.empty}>
          <Text style={styles.emptyTitle}>{favouritesOnly ? 'No favourites saved yet' : 'No preparation matches that search'}</Text>
          <Text style={styles.emptyCopy}>
            {favouritesOnly
              ? 'Tap the heart on any preparation card to save it here on this device.'
              : 'Try a shorter word, choose another category, or clear the Favourites filter.'}
          </Text>
          <Pill label="Show all preparations" onPress={() => { setQuery(''); setCategory('All'); setFavouritesOnly(false); }} />
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { gap: 7 },
  eyebrow: { color: palette.leaf, fontFamily: font, fontSize: 9.5, letterSpacing: 1.2, fontWeight: '800' },
  title: { color: palette.forestDark, fontFamily: displayFont, fontSize: 31, lineHeight: 37, fontWeight: '700', letterSpacing: -0.4 },
  copy: { color: palette.textMuted, fontFamily: font, fontSize: 14, lineHeight: 21 },
  search: { minHeight: 50, borderWidth: 1, borderColor: palette.line, borderRadius: 15, paddingHorizontal: 14, color: palette.text, fontFamily: font, fontSize: 15, backgroundColor: palette.surface },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  resultCount: { color: palette.textMuted, fontFamily: font, fontSize: 12, fontWeight: '700' },
  grid: { gap: 11 },
  card: { gap: 11, padding: 14 },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  cardMain: { flex: 1, flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  iconWrap: { width: 52, height: 52, borderRadius: radius.medium, backgroundColor: palette.leafSoft, alignItems: 'center', justifyContent: 'center' },
  icon: { fontSize: 26 },
  cardCopy: { flex: 1, gap: 3 },
  cardCategory: { color: palette.leaf, fontFamily: font, fontSize: 8.5, fontWeight: '800', letterSpacing: 0.8 },
  cardTitle: { color: palette.forestDark, fontFamily: displayFont, fontSize: 18, lineHeight: 23, fontWeight: '700' },
  cardText: { color: palette.textMuted, fontFamily: font, fontSize: 12.5, lineHeight: 18 },
  fav: { width: 42, height: 42, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.cream, borderWidth: 1, borderColor: palette.line },
  favOn: { backgroundColor: palette.lotusSoft, borderColor: 'rgba(217,140,150,0.4)' },
  favText: { color: palette.textMuted, fontSize: 20, lineHeight: 22 },
  favTextOn: { color: '#A8454F' },
  favLarge: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 48, paddingHorizontal: 14, borderRadius: radius.medium, backgroundColor: palette.cream, borderWidth: 1, borderColor: palette.line },
  favLargeText: { color: palette.textMuted, fontSize: 19, lineHeight: 21 },
  favLargeLabel: { color: palette.forestDark, fontFamily: font, fontSize: 13.5, fontWeight: '700' },
  cardFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, borderTopWidth: 1, borderTopColor: palette.line, paddingTop: 9 },
  readyChip: { paddingVertical: 4, paddingHorizontal: 9, borderRadius: radius.pill, backgroundColor: palette.leafSoft },
  almostChip: { backgroundColor: palette.cream, borderWidth: 1, borderColor: palette.line },
  readyText: { color: palette.forest, fontFamily: font, fontSize: 10.5, fontWeight: '800' },
  almostText: { color: palette.textMuted },
  savedMark: { color: '#A8454F', fontFamily: font, fontSize: 11, fontWeight: '800' },
  empty: { gap: 10 },
  emptyTitle: { color: palette.forestDark, fontFamily: displayFont, fontSize: 18, fontWeight: '700' },
  emptyCopy: { color: palette.textMuted, fontFamily: font, fontSize: 13.5, lineHeight: 20 },
  pressed: { opacity: 0.72 },
});
