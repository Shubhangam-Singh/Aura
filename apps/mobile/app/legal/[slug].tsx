import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { LEGAL_DOCS, LEGAL_DRAFT_NOTICE } from '@aura/shared';
import { Bullets } from '../../src/features/common/Bullets';
import { goBack, Header } from '../../src/features/common/Header';
import { color, Empty, Icon, radius, Screen, space, T } from '../../src/ui';

export default function Legal() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const doc = LEGAL_DOCS.find((d) => d.slug === slug);
  if (!doc) {
    return (
      <Screen>
        <Header title="Not found" />
        <Empty icon="legal" title="This page does not exist" body="The link may be old." action="Go back" onAction={goBack} />
      </Screen>
    );
  }
  return (
    <Screen>
      <Header title={doc.title} />
      <View style={{ flexDirection: 'row', gap: space.md, alignItems: 'center', backgroundColor: color.surface, borderRadius: radius.md, padding: space.lg }}>
        <Icon name="info" tint={color.marigold} />
        <T variant="small" tone="bone" style={{ flex: 1 }}>{LEGAL_DRAFT_NOTICE}</T>
      </View>
      {doc.sections.map((s) => (
        <View key={s.heading} style={{ gap: space.sm }}>
          <T variant="heading">{s.heading}</T>
          <Bullets lines={s.body} />
        </View>
      ))}
    </Screen>
  );
}
