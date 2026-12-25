import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { LEGAL_DOCS, LEGAL_DRAFT_NOTICE } from '@aura/shared';
import { Header } from '../../src/features/common/Header';
import { Empty, Screen, space, T } from '../../src/ui';

export default function Legal() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const doc = LEGAL_DOCS.find((d) => d.slug === slug);
  if (!doc) {
    return (
      <Screen>
        <Header title="Not found" />
        <Empty title="No such page" body="Go back and try another link." />
      </Screen>
    );
  }
  return (
    <Screen>
      <Header title={doc.title} />
      <T tone="marigold" variant="strong">{LEGAL_DRAFT_NOTICE}</T>
      {doc.sections.map((s) => (
        <View key={s.heading} style={{ gap: space.sm }}>
          <T variant="heading">{s.heading}</T>
          {s.body.map((p) => <T key={p}>{p}</T>)}
        </View>
      ))}
    </Screen>
  );
}
