import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppLogo, Card, Pill, PrimaryButton, SafetyNote, Screen, SectionTitle, TextButton } from '@/components/app-ui';
import { displayFont, font, palette, radius } from '@/constants/design';
import { describeCheck, formatCheckDateTime, useApp } from '@/context/app-context';
import { KITCHEN_INGREDIENTS } from '@/lib/kitchen';
import { kitchenPotential, RECIPES } from '@/lib/wellness-engine';

const SHORTCUTS = [
  { icon: '📖', title: 'Preparations', copy: `${RECIPES.length} comfort ideas`, route: '/preparations' },
  { icon: '🧺', title: 'My kitchen', copy: 'Mark what you have', route: '/inventory' },
  { icon: '🌿', title: 'Ingredients', copy: 'Uses and cautions', route: '/ingredients' },
  { icon: '🕘', title: 'History', copy: 'Saved on this device', route: '/history' },
] as const;

export default function HomeScreen() {
  const { inventory, history, startFreshCheck } = useApp();
  const known = KITCHEN_INGREDIENTS.filter((item) => inventory.includes(item.name));
  const potential = kitchenPotential(inventory);

  return (
    <Screen>
      <View style={styles.header}>
        <AppLogo compact />
        <Pressable accessibilityRole="button" accessibilityLabel="Open saved history" onPress={() => router.push('/history')} style={({ pressed }) => [styles.historyButton, pressed && styles.pressed]}>
          <Text style={styles.historyGlyph}>◷</Text>
          {history.length ? <View style={styles.badge}><Text style={styles.badgeText}>{history.length > 9 ? '9+' : history.length}</Text></View> : null}
        </Pressable>
      </View>

      <View style={styles.greeting}>
        <Text style={styles.eyebrow}>YOUR KITCHEN WELLNESS SPACE</Text>
        <Text style={styles.title}>Welcome to your kitchen wellness space.</Text>
        <Text style={styles.copy}>Start with a safety-first check, then see which traditional preparations your own kitchen can support.</Text>
      </View>

      <Card style={styles.checkCard}>
        <View style={styles.checkTop}>
          <View style={styles.checkCopyWrap}>
            <Text style={styles.checkEyebrow}>TRADITIONAL KITCHEN WELLNESS</Text>
            <Text style={styles.checkTitle}>How are you feeling?</Text>
          </View>
          <Text style={styles.checkIcon}>✦</Text>
        </View>
        <Text style={styles.checkCopy}>A few guided questions help SWANIRMIT show gentle, food-based comfort ideas and the safety notes that matter.</Text>
        <PrimaryButton label="Start wellness check" tone="light" onPress={() => { startFreshCheck(); router.push('/questionnaire'); }} />
      </Card>

      <View style={styles.shortcuts}>
        {SHORTCUTS.map((item) => (
          <Pressable
            key={item.title}
            accessibilityRole="button"
            accessibilityLabel={`${item.title}. ${item.copy}.`}
            onPress={() => router.push(item.route)}
            style={({ pressed }) => [styles.shortcut, pressed && styles.pressed]}
          >
            <Text style={styles.shortcutIcon}>{item.icon}</Text>
            <Text style={styles.shortcutTitle}>{item.title}</Text>
            <Text style={styles.shortcutCopy}>{item.copy}</Text>
          </Pressable>
        ))}
      </View>

      <SectionTitle title="Your kitchen" action="Edit" onAction={() => router.push('/inventory')} />
      <Card style={styles.inventoryCard}>
        <View style={styles.inventoryTop}>
          <View>
            <Text style={styles.inventoryNumber}>{inventory.length}</Text>
            <Text style={styles.inventoryLabel}>ingredients ready</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Open my kitchen" onPress={() => router.push('/inventory')} style={styles.inventoryArrowButton}>
            <Text style={styles.inventoryArrow}>›</Text>
          </Pressable>
        </View>
        <View style={styles.pills}>
          {known.slice(0, 5).map((item) => <Pill key={item.name} label={`${item.icon} ${item.label}`} muted />)}
          {inventory.length > 5 ? <Pill label={`+${inventory.length - 5} more`} muted /> : null}
        </View>
      </Card>

      <SectionTitle title="Your Kitchen Potential" action="Explore library" onAction={() => router.push('/ingredients')} />
      <Card style={styles.potentialCard}>
        <View style={styles.potentialStats}>
          <View style={styles.potentialStat}>
            <Text style={styles.potentialNumber}>{potential.ready.length}</Text>
            <Text style={styles.potentialLabel}>preparations ready now</Text>
          </View>
          <View style={styles.potentialDivider} />
          <View style={styles.potentialStat}>
            <Text style={styles.potentialNumber}>{potential.oneAway.length}</Text>
            <Text style={styles.potentialLabel}>one ingredient away</Text>
          </View>
        </View>
        {potential.ready.slice(0, 2).map((recipe) => (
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
              <Text style={styles.potentialMeta}>{recipe.time} · everything needed is in your kitchen</Text>
            </View>
            <Text style={styles.potentialChevron}>›</Text>
          </Pressable>
        ))}
        {!potential.ready.length ? (
          <Text style={styles.potentialEmpty}>No preparation is complete yet. Mark a few more ingredients, or explore what each one does.</Text>
        ) : null}
        <TextButton label="Browse all preparations" onPress={() => router.push('/preparations')} />
      </Card>

      <SectionTitle title="Recent checks" action="View all" onAction={() => router.push('/history')} />
      {!history.length ? (
        <Card style={styles.recordsEmpty}>
          <Text style={styles.recordsEmptyTitle}>Your first check will appear here</Text>
          <Text style={styles.recordsEmptyCopy}>
            A short summary is saved on this device after each wellness check, including when SWANIRMIT withholds a preparation for safety.
          </Text>
        </Card>
      ) : null}
      <View style={styles.records}>
        {history.slice(0, 2).map((record) => {
          const summary = describeCheck(record);
          return (
            <Card key={record.id} style={styles.record}>
              <View style={[styles.recordIcon, summary.tone === 'urgent' && styles.recordUrgent, summary.tone === 'clinician' && styles.recordClinician, summary.tone === 'empty' && styles.recordEmpty]}>
                <Text style={styles.recordMark}>{summary.mark}</Text>
              </View>
              <View style={styles.recordBody}>
                <Text style={styles.recordSymptoms}>{summary.status}</Text>
                <Text style={styles.recordDetail}>{summary.detail}</Text>
                <Text style={styles.recordDate}>{formatCheckDateTime(record.createdAt)}</Text>
              </View>
            </Card>
          );
        })}
        {history.length ? <TextButton label="Open history" onPress={() => router.push('/history')} /> : null}
      </View>

      <Pressable accessibilityRole="button" accessibilityLabel="Open the walkthrough" onPress={() => router.push('/demo')} style={({ pressed }) => [styles.demoCard, pressed && styles.pressed]}>
        <View style={styles.demoIcon}><Text style={styles.demoGlyph}>▶</Text></View>
        <View style={styles.demoCopy}>
          <Text style={styles.demoTitle}>Walkthrough mode</Text>
          <Text style={styles.demoMeta}>A short guided tour with a live safety demonstration.</Text>
        </View>
        <Text style={styles.potentialChevron}>›</Text>
      </Pressable>

      <SafetyNote kind="warning">
        General wellness information only. If symptoms are severe, persistent or worsening, please seek medical advice rather than relying on a kitchen preparation.
      </SafetyNote>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  historyButton: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center', borderRadius: 16, backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.line },
  historyGlyph: { color: palette.forest, fontSize: 21, fontWeight: '700' },
  badge: { position: 'absolute', top: 4, right: 4, minWidth: 17, height: 17, paddingHorizontal: 4, borderRadius: 9, backgroundColor: palette.brown, alignItems: 'center', justifyContent: 'center' },
  badgeText: { color: '#FFFDF7', fontFamily: font, fontSize: 9, fontWeight: '800' },
  greeting: { gap: 7 },
  eyebrow: { color: palette.leaf, letterSpacing: 1.2, fontSize: 9.5, fontWeight: '800', fontFamily: font },
  title: { color: palette.forestDark, fontSize: 32, lineHeight: 38, fontFamily: displayFont, letterSpacing: -0.4, fontWeight: '700' },
  copy: { color: palette.textMuted, fontFamily: font, lineHeight: 21, fontSize: 14 },
  checkCard: { gap: 14, backgroundColor: palette.forest, padding: 21, borderColor: 'rgba(255,255,255,0.10)' },
  checkTop: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  checkCopyWrap: { flex: 1 },
  checkEyebrow: { color: '#C8DCB4', fontFamily: font, letterSpacing: 1.1, fontSize: 9.5, fontWeight: '800' },
  checkTitle: { color: '#FFFDF7', fontFamily: displayFont, fontSize: 25, lineHeight: 31, fontWeight: '700', marginTop: 4 },
  checkIcon: { color: palette.lotusSoft, fontSize: 28 },
  checkCopy: { color: '#DDE8D5', fontFamily: font, fontSize: 14, lineHeight: 20 },
  shortcuts: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  shortcut: { flexGrow: 1, flexBasis: '46%', minWidth: 140, minHeight: 96, gap: 3, padding: 14, borderRadius: radius.large, backgroundColor: palette.surface, borderWidth: 1, borderColor: 'rgba(31,77,51,0.08)', shadowColor: palette.shadow, shadowOpacity: 1, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 1 },
  shortcutIcon: { fontSize: 22, marginBottom: 2 },
  shortcutTitle: { color: palette.forestDark, fontFamily: font, fontSize: 14.5, fontWeight: '800' },
  shortcutCopy: { color: palette.textMuted, fontFamily: font, fontSize: 11.5, lineHeight: 15 },
  inventoryCard: { gap: 14 },
  inventoryTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  inventoryArrowButton: { minWidth: 44, minHeight: 44, alignItems: 'flex-end', justifyContent: 'center' },
  potentialCard: { gap: 12 },
  potentialStats: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  potentialStat: { flex: 1, gap: 2 },
  potentialNumber: { color: palette.forest, fontFamily: displayFont, fontSize: 28, lineHeight: 31, fontWeight: '700' },
  potentialLabel: { color: palette.textMuted, fontFamily: font, fontSize: 11, lineHeight: 15 },
  potentialDivider: { width: 1, alignSelf: 'stretch', backgroundColor: palette.line },
  potentialRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 50, paddingVertical: 5, borderTopWidth: 1, borderTopColor: palette.line },
  pressed: { opacity: 0.72 },
  potentialIcon: { fontSize: 22 },
  potentialCopy: { flex: 1, gap: 2 },
  potentialTitle: { color: palette.forestDark, fontFamily: font, fontSize: 13.5, fontWeight: '700' },
  potentialMeta: { color: palette.textMuted, fontFamily: font, fontSize: 11, lineHeight: 15 },
  potentialChevron: { color: palette.leaf, fontSize: 24, fontWeight: '300' },
  potentialEmpty: { color: palette.textMuted, fontFamily: font, fontSize: 12.5, lineHeight: 18 },
  demoCard: { flexDirection: 'row', alignItems: 'center', gap: 11, padding: 13, borderRadius: radius.large, backgroundColor: palette.cream, borderWidth: 1, borderColor: palette.line },
  demoIcon: { width: 36, height: 36, borderRadius: 13, backgroundColor: palette.forest, alignItems: 'center', justifyContent: 'center' },
  demoGlyph: { color: '#FFFDF7', fontSize: 13, marginLeft: 2 },
  demoCopy: { flex: 1, gap: 2 },
  demoTitle: { color: palette.forestDark, fontFamily: font, fontSize: 13.5, fontWeight: '800' },
  demoMeta: { color: palette.textMuted, fontFamily: font, fontSize: 11, lineHeight: 15 },
  inventoryNumber: { color: palette.forest, fontSize: 32, lineHeight: 35, fontFamily: displayFont, fontWeight: '700' },
  inventoryLabel: { color: palette.textMuted, fontSize: 13, fontFamily: font },
  inventoryArrow: { color: palette.leaf, fontSize: 32, fontWeight: '300' },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  records: { gap: 9 },
  recordsEmpty: { gap: 6, backgroundColor: palette.cream },
  recordsEmptyTitle: { color: palette.forestDark, fontFamily: displayFont, fontSize: 15.5, fontWeight: '700' },
  recordsEmptyCopy: { color: palette.textMuted, fontFamily: font, fontSize: 12.5, lineHeight: 18 },
  record: { flexDirection: 'row', gap: 10, alignItems: 'center', padding: 13, borderRadius: radius.medium },
  recordIcon: { width: 30, height: 30, borderRadius: 11, justifyContent: 'center', alignItems: 'center', backgroundColor: palette.sage },
  recordUrgent: { backgroundColor: palette.redSoft },
  recordClinician: { backgroundColor: palette.amberSoft },
  recordEmpty: { backgroundColor: palette.surfaceMuted },
  recordMark: { color: palette.forest, fontSize: 13, fontWeight: '900' },
  recordBody: { flex: 1, gap: 3 },
  recordSymptoms: { color: palette.text, fontFamily: font, fontSize: 14, fontWeight: '800' },
  recordDetail: { color: palette.textMuted, fontFamily: font, fontSize: 12, lineHeight: 17 },
  recordDate: { color: palette.textSoft, fontFamily: font, fontSize: 11 },
});
