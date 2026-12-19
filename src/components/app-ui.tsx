import { ReactNode, useSyncExternalStore } from 'react';
import { Image, ImageStyle, Platform, Pressable, ScrollView, ScrollViewProps, StyleProp, StyleSheet, Text, TextStyle, View, ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { displayFont, font, layout, palette, radius } from '@/constants/design';

export const SWANIRMIT_LOGO = require('../../assets/images/swanirmit-logo.webp');

/** Hydration-safe window width: the server snapshot is 0, so static HTML and
 * the first client render always match; the real width applies right after. */
const subscribeToWidth = (onChange: () => void) => {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener('resize', onChange);
  return () => window.removeEventListener('resize', onChange);
};
const getClientWidth = () => (typeof window === 'undefined' ? 0 : window.innerWidth);
const getServerWidth = () => 0;

export function Screen({ children, scroll = true, contentStyle, keyboardShouldPersistTaps }: { children: ReactNode; scroll?: boolean; contentStyle?: StyleProp<ViewStyle>; keyboardShouldPersistTaps?: ScrollViewProps['keyboardShouldPersistTaps'] }) {
  const width = useSyncExternalStore(subscribeToWidth, getClientWidth, getServerWidth);
  // Responsive page frame: phone, tablet and desktop keep the same centred
  // reading column, with a wider column and larger side padding on desktop.
  const wide = width >= 900;
  const narrow = width > 0 && width < 360;
  const frame = {
    maxWidth: wide ? 920 : layout.maxWidth,
    paddingHorizontal: narrow ? 14 : wide ? 28 : layout.pagePadding,
  };
  const content = <View style={[styles.content, frame, contentStyle]}>{children}</View>;
  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      {scroll ? (
        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps={keyboardShouldPersistTaps}
          keyboardDismissMode="on-drag"
          automaticallyAdjustKeyboardInsets
        >
          {content}
        </ScrollView>
      ) : (
        content
      )}
    </SafeAreaView>
  );
}
export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) { return <View style={[styles.card, style]}>{children}</View>; }
export function PrimaryButton({ label, onPress, disabled = false, tone = 'forest' }: { label: string; onPress: () => void; disabled?: boolean; tone?: 'forest' | 'light' | 'danger' }) {
  const isLight = tone === 'light';
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.button, isLight && styles.buttonLight, tone === 'danger' && styles.buttonDanger, disabled && styles.buttonDisabled, pressed && !disabled && styles.pressed]}><Text style={[styles.buttonText, isLight && styles.buttonLightText]}>{label}</Text></Pressable>;
}
export function TextButton({ label, onPress }: { label: string; onPress: () => void }) { return <Pressable accessibilityRole="button" onPress={onPress} hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }} style={({ pressed }) => [styles.textButton, pressed && styles.pressed]}><Text style={styles.textButtonText}>{label}</Text></Pressable>; }
export function SectionTitle({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) { return <View style={styles.sectionHeader}><Text style={styles.sectionTitle}>{title}</Text>{action && onAction ? <TextButton label={action} onPress={onAction} /> : null}</View>; }
export function Pill({ label, selected = false, onPress, muted = false }: { label: string; selected?: boolean; onPress?: () => void; muted?: boolean }) {
  const body = <Text style={[styles.pillText, selected && styles.pillTextSelected, muted && styles.pillTextMuted]}>{label}</Text>;
  return onPress ? <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected }} onPress={onPress} hitSlop={{ top: 5, bottom: 5, left: 2, right: 2 }} style={({ pressed }) => [styles.pill, selected && styles.pillSelected, muted && styles.pillMuted, pressed && styles.pressed]}>{body}</Pressable> : <View style={[styles.pill, selected && styles.pillSelected, muted && styles.pillMuted]}>{body}</View>;
}
export function BackButton({ onPress }: { onPress: () => void }) { return <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={onPress} hitSlop={{ top: 6, bottom: 6, left: 8, right: 8 }} style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}><Text style={styles.backText}>‹</Text><Text style={styles.backLabel}>Back</Text></Pressable>; }
export function SafetyNote({ children, kind = 'info' }: { children: ReactNode; kind?: 'info' | 'warning' | 'urgent' }) { return <View style={[styles.safety, kind === 'warning' && styles.warning, kind === 'urgent' && styles.urgent]}><Text style={[styles.safetyIcon, kind === 'warning' && styles.safetyIconWarning, kind === 'urgent' && styles.safetyIconUrgent]}>{kind === 'info' ? 'i' : '!'}</Text><Text style={[styles.safetyText, kind === 'urgent' && styles.urgentText]}>{children}</Text></View>; }

/** The official SWANIRMIT mark. Never stretched: always drawn square with its own proportions. */
export function SwanLogo({ size = 120, style }: { size?: number; style?: StyleProp<ImageStyle> }) {
  return <Image source={SWANIRMIT_LOGO} accessibilityLabel="SWANIRMIT logo" resizeMode="contain" style={[{ width: size, height: size, borderRadius: size * 0.2 }, style]} />;
}

export function AppLogo({ compact = false }: { compact?: boolean }) {
  const size = compact ? 40 : 54;
  return (
    <View style={styles.logo}>
      <SwanLogo size={size} style={styles.logoImage} />
      <View style={styles.logoCopy}>
        <Text style={[styles.logoName, compact && styles.logoNameCompact]}>SWANIRMIT</Text>
        <Text style={[styles.logoSub, compact && styles.logoSubCompact]}>MADE AT HOME, CRAFTED WITH PURPOSE</Text>
      </View>
    </View>
  );
}

export function MutedText({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) { return <Text style={[styles.muted, style]}>{children}</Text>; }

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: palette.background }, scroll: { flexGrow: 1, alignItems: 'center' }, content: { width: '100%', maxWidth: layout.maxWidth, paddingHorizontal: layout.pagePadding, paddingTop: Platform.select({ web: 30, default: 14 }), paddingBottom: 40, gap: 18 },
  card: { backgroundColor: palette.surface, borderRadius: radius.large, padding: 19, borderWidth: 1, borderColor: 'rgba(31,77,51,0.07)', shadowColor: palette.shadow, shadowOpacity: 1, shadowRadius: 20, shadowOffset: { width: 0, height: 8 }, elevation: 2 },
  button: { minHeight: 54, borderRadius: radius.medium, backgroundColor: palette.forest, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18 }, buttonLight: { backgroundColor: palette.leafSoft, borderWidth: 1, borderColor: 'rgba(31,77,51,0.10)' }, buttonDanger: { backgroundColor: palette.red }, buttonDisabled: { opacity: 0.45 }, buttonText: { color: '#FFFDF7', fontFamily: font, fontSize: 16, fontWeight: '700', letterSpacing: 0.1 }, buttonLightText: { color: palette.forestDark }, pressed: { opacity: 0.72, transform: [{ scale: 0.99 }] },
  textButton: { minHeight: 36, justifyContent: 'center', paddingVertical: 8, paddingHorizontal: 2 }, textButtonText: { color: palette.leaf, fontSize: 14, fontWeight: '800', fontFamily: font }, sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }, sectionTitle: { flex: 1, color: palette.forestDark, fontSize: 20, lineHeight: 26, fontWeight: '700', fontFamily: displayFont },
  pill: { alignSelf: 'flex-start', minHeight: 35, justifyContent: 'center', paddingVertical: 7, paddingHorizontal: 13, borderRadius: radius.pill, backgroundColor: palette.cream, borderWidth: 1, borderColor: palette.line }, pillSelected: { backgroundColor: palette.forest, borderColor: palette.forest }, pillMuted: { backgroundColor: palette.leafSoft, borderColor: 'rgba(92,139,60,0.20)' }, pillText: { fontFamily: font, fontSize: 13, color: palette.textMuted, fontWeight: '600' }, pillTextSelected: { color: '#FFFDF7' }, pillTextMuted: { color: palette.forest },
  backButton: { flexDirection: 'row', alignSelf: 'flex-start', alignItems: 'center', gap: 4, minHeight: 44 }, backText: { color: palette.forest, fontSize: 33, lineHeight: 33, fontWeight: '400' }, backLabel: { color: palette.forest, fontFamily: font, fontSize: 15, fontWeight: '700' },
  safety: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', padding: 13, borderRadius: radius.medium, backgroundColor: palette.blueSoft, borderWidth: 1, borderColor: 'rgba(31,77,51,0.08)' }, warning: { backgroundColor: palette.amberSoft, borderColor: 'rgba(162,102,27,0.16)' }, urgent: { backgroundColor: palette.redSoft, borderColor: 'rgba(168,58,50,0.18)' }, safetyIcon: { width: 20, height: 20, borderRadius: 10, overflow: 'hidden', textAlign: 'center', color: palette.forest, backgroundColor: '#D5E4C7', fontWeight: '800', lineHeight: 20 }, safetyIconWarning: { color: palette.amber, backgroundColor: '#F2DFBA' }, safetyIconUrgent: { color: palette.red, backgroundColor: '#F4CEC8' }, safetyText: { flex: 1, color: palette.forestDark, fontFamily: font, fontSize: 13, lineHeight: 19 }, urgentText: { color: '#6B2522' },
  logo: { flexDirection: 'row', gap: 11, alignItems: 'center' }, logoImage: { backgroundColor: palette.cream }, logoCopy: { flexShrink: 1 }, logoName: { color: palette.forestDark, fontSize: 20, lineHeight: 24, fontFamily: displayFont, fontWeight: '700', letterSpacing: 1.1 }, logoNameCompact: { fontSize: 16, lineHeight: 19, letterSpacing: 0.9 }, logoSub: { color: palette.brown, fontSize: 8.5, letterSpacing: 0.9, lineHeight: 12, fontFamily: font, fontWeight: '800' }, logoSubCompact: { fontSize: 7.5, letterSpacing: 0.6, lineHeight: 10 },
  muted: { color: palette.textMuted, fontFamily: font, fontSize: 14, lineHeight: 21 },
});
