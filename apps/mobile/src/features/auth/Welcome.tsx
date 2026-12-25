import { View } from 'react-native';
import { router } from 'expo-router';
import { IDENTITY, LEGAL_PAGES } from '@aura/shared';
import { Aura, Button, Screen, space, T } from '../../ui';

export function Welcome() {
  return (
    <Screen
      footer={
        <>
          <Button title="Get started" onPress={() => router.push('/sign-in')} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' }}>
            {LEGAL_PAGES.slice(0, 3).map((p) => (
              <Button key={p.slug} title={p.title} kind="quiet" style={{ paddingHorizontal: space.md }}
                onPress={() => router.push(`/legal/${p.slug}`)} />
            ))}
          </View>
        </>
      }
    >
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', gap: space.xl }}>
        <Aura tags={['music', 'chai', 'sporty']} seed="welcome" animated style={{ width: 220, height: 220, borderRadius: 110 }} />
        <T variant="title" center>{IDENTITY.name}</T>
        <T center>See who is at tonight’s event and open to meeting, and send one kind compliment.</T>
        <T variant="small" center>For people aged 18 and over.</T>
      </View>
    </Screen>
  );
}
