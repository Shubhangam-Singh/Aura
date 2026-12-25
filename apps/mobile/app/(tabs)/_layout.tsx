import { View } from 'react-native';
import { Tabs } from 'expo-router/js-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { IconName } from '@aura/shared';
import { useInbox, useMatches } from '../../src/lib/queries';
import { color, Icon, T, useTextScale } from '../../src/ui';
import { TAB_TEXT_MAX, tabBarSize } from '../../src/ui/tabBar';

/** Icon and word. The chosen tab also has a filled shape behind its icon, so colour is not the only sign. */
const item = (icon: IconName, text: string, isNew = false) => ({
  title: text,
  tabBarAccessibilityLabel: isNew ? `${text}, something new` : text,
  tabBarIcon: ({ focused }: { focused: boolean }) => (
    <View style={{ width: 56, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: focused ? color.raised : 'transparent' }}>
      <Icon name={icon} tint={focused ? color.marigold : color.muted} />
      {isNew ? <View style={{ position: 'absolute', right: 12, top: 1, width: 10, height: 10, borderRadius: 5, backgroundColor: color.marigold, borderWidth: 2, borderColor: color.surface }} /> : null}
    </View>
  ),
  tabBarLabel: ({ focused }: { focused: boolean }) => (
    <T variant="small" tone={focused ? 'marigold' : 'muted'} numberOfLines={1} maxFontSizeMultiplier={TAB_TEXT_MAX} style={{ fontSize: 13, lineHeight: 18 }}>{text}</T>
  ),
});

export const unstable_settings = { anchor: 'home' };

export default function TabsLayout() {
  const inbox = useInbox();
  const matches = useMatches();
  const insets = useSafeAreaInsets();
  const textScale = useTextScale();
  // A mark, not a number: nothing in the app counts how much attention someone gets.
  const isNew = !!inbox.data?.length || !!matches.data?.some((m) => m.unread);
  return (
    <Tabs
      // Android Back goes to the room first, and leaves the app from there.
      backBehavior="initialRoute"
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: color.ink },
        tabBarStyle: { backgroundColor: color.surface, borderTopColor: color.line, ...tabBarSize(insets.bottom, textScale) },
        tabBarIconStyle: { width: 56, height: 30 },
      }}
    >
      <Tabs.Screen name="home" options={item('room', 'Room')} />
      <Tabs.Screen name="inbox" options={item('inbox', 'Inbox', isNew)} />
      <Tabs.Screen name="me" options={item('me', 'Me')} />
    </Tabs>
  );
}
