import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useIsFocused } from 'expo-router';
import { open } from '../../lib/open';
import { IDENTITY, LEGAL_PAGES, type IconName } from '@aura/shared';
import { Aura, BRAND, color, Icon, MainAction, radius, Screen, space, T } from '../../ui';

const HOW: { icon: IconName; title: string; body: string }[] = [
  { icon: 'scan', title: 'Scan', body: 'the code at the event, and you are in the room.' },
  { icon: 'aura', title: 'Compliment', body: 'someone, with one kind line.' },
  { icon: 'inbox', title: 'Chat', body: 'if they say hi back.' },
];
const SHORT: Record<string, string> = { terms: 'Terms', privacy: 'Privacy', guidelines: 'Guidelines' };

export function Welcome() {
  const { height } = useWindowDimensions();
  // It waits behind the sign-in screens, where turning would only use the battery.
  const inFront = useIsFocused();
  const size = height < 700 ? 120 : 184;
  return (
    <Screen
      glow={{ ...BRAND, height: 520 }}
      footer={
        <MainAction title="Get started" onPress={() => open('/sign-in')}>
          <View style={styles.links}>
            {LEGAL_PAGES.filter((p) => SHORT[p.slug]).map((p) => (
              <Pressable key={p.slug} accessibilityRole="link" accessibilityLabel={p.title} onPress={() => open(`/legal/${p.slug}`)} style={styles.link}>
                <T variant="small" style={{ textDecorationLine: 'underline' }}>{SHORT[p.slug]}</T>
              </Pressable>
            ))}
          </View>
        </MainAction>
      }
    >
      <View style={styles.top}>
        <Aura {...BRAND} animated={inFront} style={{ width: size, height: size, borderRadius: size / 2 }} />
        <View style={{ gap: space.xs }}>
          <T variant="title" center style={{ fontSize: 44, lineHeight: 50 }}>{IDENTITY.name}</T>
          <T center>Meet someone at tonight’s event.</T>
        </View>
      </View>
      <View style={{ gap: space.lg }}>
        {HOW.map((h) => (
          <View key={h.title} style={styles.step}>
            <View style={styles.icon}><Icon name={h.icon} tint={color.marigold} /></View>
            <T style={{ flex: 1 }}><T variant="strong">{h.title}</T> {h.body}</T>
          </View>
        ))}
      </View>
      <T variant="small" center>You are only visible in a room you join, and only until it ends. For adults, 18 and over.</T>
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: space.lg, paddingVertical: space.sm },
  step: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  icon: { width: 44, height: 44, borderRadius: radius.pill, backgroundColor: color.surface, alignItems: 'center', justifyContent: 'center' },
  links: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space.md },
  link: { minHeight: 48, minWidth: 48, paddingHorizontal: space.sm, justifyContent: 'center' },
});
