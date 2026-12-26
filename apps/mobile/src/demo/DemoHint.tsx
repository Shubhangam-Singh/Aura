import { View } from 'react-native';
import { useApi } from '../lib/context';
import { color, Icon, radius, space, T } from '../ui';

/** Says what to type in the separate demo app. Shows nothing anywhere else. */
export function DemoHint({ about }: { about: 'email' | 'code' | 'event' | 'photos' | 'selfie' | 'report' }) {
  const text = useApi().demoHints?.[about];
  if (!text) return null;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: color.surface, borderRadius: radius.md, padding: space.md }}>
      <Icon name="info" size={20} tint={color.vermilion} />
      <T variant="small" tone="bone" style={{ flex: 1 }}>{text}</T>
    </View>
  );
}
