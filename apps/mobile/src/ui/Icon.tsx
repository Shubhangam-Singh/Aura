import { View } from 'react-native';
import Svg, { Circle, Ellipse, Line, Path, Polygon, Polyline, Rect } from 'react-native-svg';
import { ICONS, type IconName } from '@aura/shared';
import { color } from './theme';

const TAGS = { path: Path, circle: Circle, rect: Rect, line: Line, polyline: Polyline, polygon: Polygon, ellipse: Ellipse };

/** Decorative: whatever holds the icon carries the words. */
export function Icon({ name, size = 22, tint = color.bone }: { name: IconName; size?: number; tint?: string }) {
  return (
    <View aria-hidden importantForAccessibility="no-hide-descendants" style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={tint} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        {ICONS[name].map(([tag, attrs], i) => {
          const Part = TAGS[tag as keyof typeof TAGS] as React.ComponentType<Record<string, unknown>>;
          return <Part key={i} {...attrs} />;
        })}
      </Svg>
    </View>
  );
}
