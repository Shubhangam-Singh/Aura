import { Platform, StyleSheet, Text, useWindowDimensions, type TextProps, type TextStyle } from 'react-native';
import type { ReactNode } from 'react';
import { color, type } from './theme';

type Props = TextProps & { variant?: keyof typeof type; tone?: 'bone' | 'muted' | 'danger' | 'seaglass' | 'ink' | 'marigold'; center?: boolean };

/** A browser has no text size setting, so the capture tool sets one for looking at large text. */
const scale = Platform.OS === 'web' ? ((globalThis as { __TEXT_SCALE__?: number }).__TEXT_SCALE__ ?? 1) : 1;
const bigger = (style: TextStyle) => (scale === 1 ? null : { fontSize: (style.fontSize ?? 16) * scale, lineHeight: (style.lineHeight ?? 22) * scale });

const KEEP_TOGETHER = 16;
/** Joins the last two short words, so no line ends with one stranded word. */
export function tidy(children: ReactNode): ReactNode {
  if (typeof children !== 'string') return children;
  return children.replace(/^(.*\S\s+\S*) (\S+)$/s, (whole, start: string, last: string) =>
    start.length - start.trimEnd().lastIndexOf(' ') - 1 + last.length <= KEEP_TOGETHER ? `${start}\u00A0${last}` : whole);
}

export function T({ variant = 'body', tone, center, style, children, ...rest }: Props) {
  const { width } = useWindowDimensions();
  return (
    <Text
      accessibilityRole={variant === 'title' || variant === 'heading' ? 'header' : undefined}
      {...rest}
      style={[type[variant], variant === 'title' && width < 360 && styles.narrow, tone && { color: color[tone] }, center && { textAlign: 'center' }, style,
        bigger(StyleSheet.flatten([type[variant], style]) as TextStyle)]}
    >
      {tidy(children)}
    </Text>
  );
}

const styles = StyleSheet.create({ narrow: { fontSize: 24, lineHeight: 30 } });
