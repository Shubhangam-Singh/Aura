import { Platform, StyleSheet, Text, type TextProps, type TextStyle } from 'react-native';
import { color, type } from './theme';

type Props = TextProps & { variant?: keyof typeof type; tone?: 'bone' | 'muted' | 'danger' | 'seaglass' | 'ink' | 'marigold'; center?: boolean };

/** A browser has no text size setting, so the capture tool sets one for looking at large text. */
const scale = Platform.OS === 'web' ? ((globalThis as { __TEXT_SCALE__?: number }).__TEXT_SCALE__ ?? 1) : 1;
const bigger = (style: TextStyle) => (scale === 1 ? null : { fontSize: (style.fontSize ?? 16) * scale, lineHeight: (style.lineHeight ?? 22) * scale });

export function T({ variant = 'body', tone, center, style, ...rest }: Props) {
  return (
    <Text
      accessibilityRole={variant === 'title' || variant === 'heading' ? 'header' : undefined}
      {...rest}
      style={[type[variant], tone && { color: color[tone] }, center && { textAlign: 'center' }, style,
        bigger(StyleSheet.flatten([type[variant], style]) as TextStyle)]}
    />
  );
}
