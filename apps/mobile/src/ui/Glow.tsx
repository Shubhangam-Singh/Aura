import { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, Ellipse, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { auraBlobs } from '@aura/shared';
import { color } from './theme';

/** As bright as it may be with bone words on it, whatever someone's vibes are (contrast.test.ts). */
export const GLOW = 0.36;
export const BRAND = { tags: ['music', 'dance', 'sporty'], seed: 'welcome' } as const;

/** For forms: only behind the title, gone before the first grey words. */
export const TOP_LIGHT = { ...BRAND, height: 190 };

/**
 * An aura's light falling on the background from above. It never moves, and has melted into the background at `height`.
 * Muted words are too faint on its upper part: use bone there, or a card.
 */
export function Glow({ tags, seed, height = 360, strength = GLOW, onto = color.ink }: {
  tags: readonly string[];
  seed: string;
  height?: number;
  strength?: number;
  /** The background it melts into. */
  onto?: string;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const blobs = auraBlobs(tags.length ? tags : BRAND.tags, seed);
  return (
    <View style={[styles.box, { height }]} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
        <Defs>
          {blobs.map((b, i) => (
            <RadialGradient key={i} id={`${uid}-${i}`} cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={b.color} stopOpacity={strength} />
              <Stop offset="0.5" stopColor={b.color} stopOpacity={strength * 0.4} />
              <Stop offset="1" stopColor={b.color} stopOpacity="0" />
            </RadialGradient>
          ))}
          <LinearGradient id={`${uid}-end`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0.35" stopColor={onto} stopOpacity="0" />
            <Stop offset="1" stopColor={onto} stopOpacity="1" />
          </LinearGradient>
        </Defs>
        {blobs.map((b, i) => <Ellipse key={i} cx={b.x * 140 - 20} cy={b.y * 60 - 8} rx={62} ry={58} fill={`url(#${uid}-${i})`} />)}
        <Rect width="100" height="101" fill={`url(#${uid}-end)`} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({ box: { position: 'absolute', left: 0, right: 0, top: 0 } });
