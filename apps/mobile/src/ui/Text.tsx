import { Platform, StyleSheet, Text, useWindowDimensions, type TextProps, type TextStyle } from 'react-native';
import { Children, type ReactNode } from 'react';
import { color, type } from './theme';

type Props = TextProps & { variant?: keyof typeof type; tone?: 'bone' | 'muted' | 'danger' | 'seaglass' | 'ink' | 'marigold'; center?: boolean;
  /** Words somebody wrote: shown and copied exactly as they are. */
  asWritten?: boolean };

/** A browser has no text size setting, so the capture tool sets one for looking at large text. */
const scale = Platform.OS === 'web' ? ((globalThis as { __TEXT_SCALE__?: number }).__TEXT_SCALE__ ?? 1) : 1;
const bigger = (style: TextStyle, most: number) =>
  scale === 1 ? null : { fontSize: (style.fontSize ?? 16) * Math.min(scale, most), lineHeight: (style.lineHeight ?? 22) * Math.min(scale, most) };
/** How much larger than normal this person reads: 1 to about 3. */
export const useTextScale = () => useWindowDimensions().fontScale * scale;

const KEEP_TOGETHER = 16;
/** Joins the last two short words, so no line ends with one stranded word. */
export function tidy(children: ReactNode): ReactNode {
  // Text with a bold or linked part inside: only its last piece can end the paragraph.
  if (Array.isArray(children)) return typeof children.at(-1) === 'string' ? [...children.slice(0, -1), tidy(children.at(-1))] : children;
  if (typeof children !== 'string') return children;
  return children.replace(/^(.*\S\s+\S*) (\S+)$/s, (whole, start: string, last: string) =>
    !start.endsWith('·') && start.length - start.trimEnd().lastIndexOf(' ') - 1 + last.length <= KEEP_TOGETHER ? `${start}\u00A0${last}` : whole);
}

export function T({ variant = 'body', tone, center, asWritten, style, children, ...rest }: Props) {
  const { width } = useWindowDimensions();
  // With large text two joined words may not fit one line, so each word wraps by itself.
  const large = useTextScale() > 1.3;
  return (
    <Text
      accessibilityRole={variant === 'title' || variant === 'heading' ? 'header' : undefined}
      {...rest}
      style={[type[variant], variant === 'title' && width < 360 && styles.narrow, tone && { color: color[tone] }, center && { textAlign: 'center' }, style,
        bigger(StyleSheet.flatten([type[variant], style]) as TextStyle, rest.maxFontSizeMultiplier ?? Infinity)]}
    >
      {large || asWritten ? children : Array.isArray(children) ? Children.toArray(tidy(children)) : tidy(children)}
    </Text>
  );
}

const styles = StyleSheet.create({ narrow: { fontSize: 24, lineHeight: 30 } });
