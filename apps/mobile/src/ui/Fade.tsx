import { useId } from 'react';
import { StyleSheet } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { color } from './theme';

/** Darkens the lower part of a picture so words on it stay readable over any photo. */
export function Fade() {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" pointerEvents="none">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={color.ink} stopOpacity="0" />
          <Stop offset="0.45" stopColor={color.ink} stopOpacity="0.72" />
          <Stop offset="1" stopColor={color.ink} stopOpacity="0.96" />
        </LinearGradient>
      </Defs>
      <Rect width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}
