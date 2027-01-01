import { Pressable, StyleSheet, View } from 'react-native';
import { tagInfo } from '@aura/shared';
import { CARD_SHAPE, color, Fade, Icon, Portrait, radius, space, T, useTextScale } from '../../ui';

export const tagWords = (tags: readonly string[]) => tags.map((t) => tagInfo(t)?.label ?? t);

/** "Music · Chai · Films", where a line never starts with the dot. */
export const vibes = (tags: readonly string[]) => tagWords(tags).join('\u00A0· ');

/** A long name is shortened, the age never is. */
export function NameAge({ name, age }: { name: string; age: number }) {
  // With large text there is no room for both on one line of a small card.
  if (useTextScale() > 1.3) {
    return (
      <View>
        <T variant="strong" numberOfLines={1}>{name}</T>
        <T variant="strong">{age}</T>
      </View>
    );
  }
  return (
    <View style={{ flexDirection: 'row' }}>
      <T variant="strong" numberOfLines={1} style={{ flexShrink: 1 }}>{name}</T>
      <T variant="strong" style={{ flexShrink: 0 }}>{`,\u00A0${age}`}</T>
    </View>
  );
}

/** How one person looks in the room. The same card is the preview when joining, so it cannot promise something else. */
export function PersonCard({ name, age, tags, seed, path, url, sent, onPress }: {
  name: string;
  age: number;
  tags: readonly string[];
  seed: string;
  path?: string | null;
  url?: string;
  sent?: boolean;
  onPress?: () => void;
}) {
  const large = useTextScale() > 1.3;
  const words = (
    <>
      <NameAge name={name} age={age} />
      <T variant="small" tone="bone" numberOfLines={large ? 3 : 2}>{vibes(tags)}</T>
    </>
  );
  return (
    <Pressable accessibilityRole={onPress ? 'button' : 'image'} disabled={!onPress} onPress={onPress}
      accessibilityLabel={`${name}, ${age}. ${tagWords(tags).join(', ')}.${sent ? ' Compliment sent.' : ''}`}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      <View style={styles.picture}>
        <Portrait tags={tags} seed={seed} path={path} url={url} name={name} style={StyleSheet.absoluteFill} />
        {sent ? (
          <View style={styles.sent}>
            <Icon name="check" size={14} tint={color.seaglass} />
            <T variant="small" tone="bone">Sent</T>
          </View>
        ) : null}
        {/* On the picture, so every card is one height and the face gets the room. Large words would cover the face, so they go under it. */}
        {large ? null : <View style={styles.words}><Fade />{words}</View>}
      </View>
      {large ? <View style={styles.under}>{words}</View> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: color.surface, borderRadius: radius.lg, overflow: 'hidden' },
  picture: { aspectRatio: CARD_SHAPE, justifyContent: 'flex-end' },
  under: { padding: space.md, gap: 2 },
  pressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
  words: { paddingHorizontal: space.md, paddingBottom: space.md, paddingTop: 44, gap: 2 },
  sent: {
    position: 'absolute', left: space.sm, top: space.sm, flexDirection: 'row', alignItems: 'center', gap: space.xs,
    backgroundColor: 'rgba(20,17,15,0.85)', borderRadius: radius.pill, paddingHorizontal: space.sm, paddingVertical: 2,
  },
});
