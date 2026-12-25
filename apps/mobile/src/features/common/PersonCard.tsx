import { Pressable, StyleSheet, View } from 'react-native';
import { tagInfo } from '@aura/shared';
import { color, Icon, Portrait, radius, space, T, type, useTextScale } from '../../ui';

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
  const scale = useTextScale();
  const lines = scale > 1.3 ? 3 : 2;
  return (
    <Pressable accessibilityRole={onPress ? 'button' : 'image'} disabled={!onPress} onPress={onPress}
      accessibilityLabel={`${name}, ${age}. ${tagWords(tags).join(', ')}.${sent ? ' Compliment sent.' : ''}`}
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.8 }]}>
      <View>
        <Portrait tags={tags} seed={seed} path={path} url={url} name={name} style={{ width: '100%', aspectRatio: 4 / 5 }} />
        {sent ? (
          // On the picture, so a card never changes height.
          <View style={styles.sent}>
            <Icon name="check" size={14} tint={color.seaglass} />
            <T variant="small" tone="bone">Sent</T>
          </View>
        ) : null}
      </View>
      <View style={styles.words}>
        <NameAge name={name} age={age} />
        {/* Room for two lines on every card, so they are all one height. */}
        <T variant="small" numberOfLines={lines} style={{ minHeight: lines * type.small.lineHeight * scale }}>{vibes(tags)}</T>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { flex: 1, backgroundColor: color.surface, borderRadius: radius.md, overflow: 'hidden' },
  words: { paddingHorizontal: space.md, paddingVertical: space.md, gap: 2 },
  sent: {
    position: 'absolute', left: space.sm, top: space.sm, flexDirection: 'row', alignItems: 'center', gap: space.xs,
    backgroundColor: 'rgba(20,17,15,0.85)', borderRadius: radius.pill, paddingHorizontal: space.sm, paddingVertical: 2,
  },
});
