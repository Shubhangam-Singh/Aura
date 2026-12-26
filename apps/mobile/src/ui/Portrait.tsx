import { StyleSheet, View, type ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import { DemoFace } from '../demo/DemoFace';
import { Aura } from './Aura';

/** Only the demo hands out links like this: drawn people instead of photos. */
export const DEMO_FACE = 'demo-face:';

/** Photo over aura. With no photo (Aura only, or not loaded yet) the aura stands in. */
export function Portrait({
  tags,
  seed,
  path,
  url,
  name,
  animated,
  style,
}: {
  tags: readonly string[];
  seed: string;
  path?: string | null;
  url?: string;
  name: string;
  animated?: boolean;
  style?: ViewStyle;
}) {
  return (
    <View
      style={[{ overflow: 'hidden' }, style]}
      accessible
      accessibilityRole="image"
      accessibilityLabel={path ? `Photo of ${name}` : `${name}'s aura`}
    >
      {/* Behind a photo nobody sees it turn, and turning uses the battery. */}
      <Aura tags={tags} seed={seed} animated={!!animated && !(path && url)} style={StyleSheet.absoluteFill} />
      {path && url?.startsWith(DEMO_FACE) ? (
        <View style={StyleSheet.absoluteFill}><DemoFace n={Number(url.slice(DEMO_FACE.length))} /></View>
      ) : url && path ? (
        <Image
          accessibilityLabel={`Photo of ${name}`}
          // The cache key is the file, not the signed link, so a new link does not refetch.
          source={{ uri: url, cacheKey: path }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          transition={150}
          recyclingKey={path}
        />
      ) : null}
    </View>
  );
}
