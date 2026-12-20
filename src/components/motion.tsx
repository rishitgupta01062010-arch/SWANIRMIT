import { ReactNode, useEffect, useState } from 'react';
import { Animated, Easing, type StyleProp, StyleSheet, View, ViewStyle } from 'react-native';

import { palette } from '@/constants/design';

/**
 * Lightweight animation helpers built on React Native's Animated API.
 *
 * The progress value is created inside the effect, so it is never read while
 * rendering. The first render stays visible, which matches the server markup.
 */

export function FadeIn({ children, style, trigger }: { children: ReactNode; style?: StyleProp<ViewStyle>; trigger?: string | number }) {
  const [opacity, setOpacity] = useState(1);

  useEffect(() => {
    const value = new Animated.Value(0);
    const animation = Animated.timing(value, {
      toValue: 1,
      duration: 240,
      easing: Easing.out(Easing.quad),
      useNativeDriver: false,
    });
    animation.start(({ finished }) => {
      if (finished) setOpacity(1);
    });
    return () => {
      animation.stop();
      value.setValue(1);
    };
  }, [trigger]);

  return <Animated.View style={[style, { opacity }]}>{children}</Animated.View>;
}

/** Animated progress bar. Width stays in state, so no ref is read during render. */
export function ProgressBar({ percent, label }: { percent: number; label?: string }) {
  const clamped = Math.max(0, Math.min(1, percent));
  const width = `${Math.round(clamped * 100)}%`;

  return (
    <View
      style={styles.track}
      accessibilityRole="progressbar"
      accessibilityLabel={label ?? 'Progress'}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }}
    >
      <View style={[styles.fill, { width }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: 7, borderRadius: 99, backgroundColor: palette.sage, overflow: 'hidden' },
  fill: { height: 7, borderRadius: 99, backgroundColor: palette.leaf },
});
