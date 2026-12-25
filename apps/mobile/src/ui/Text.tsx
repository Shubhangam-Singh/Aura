import { Text, type TextProps } from 'react-native';
import { color, type } from './theme';

type Props = TextProps & { variant?: keyof typeof type; tone?: 'bone' | 'muted' | 'danger' | 'seaglass' | 'ink' | 'marigold'; center?: boolean };

export function T({ variant = 'body', tone, center, style, ...rest }: Props) {
  return (
    <Text
      accessibilityRole={variant === 'title' || variant === 'heading' ? 'header' : undefined}
      {...rest}
      style={[type[variant], tone && { color: color[tone] }, center && { textAlign: 'center' }, style]}
    />
  );
}
