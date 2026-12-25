import { View } from 'react-native';
import { space, T } from '../../ui';

/** One line is a paragraph. Several are a list, so wrapped lines do not read as separate rules. */
export function Bullets({ lines, tone }: { lines: string[]; tone?: 'muted' }) {
  if (lines.length === 1) return <T tone={tone}>{lines[0]}</T>;
  return lines.map((line) => (
    <View key={line} style={{ flexDirection: 'row', gap: space.sm }}>
      <T tone={tone} aria-hidden>•</T>
      <T tone={tone} style={{ flex: 1 }}>{line}</T>
    </View>
  ));
}
