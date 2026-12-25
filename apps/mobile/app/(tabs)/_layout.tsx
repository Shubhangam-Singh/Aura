import { Tabs } from 'expo-router/js-tabs';
import { useInbox, useMatches } from '../../src/lib/queries';
import { color, font, T } from '../../src/ui';

const label = (text: string) =>
  function Label({ focused }: { focused: boolean }) {
    return (
      <T variant="strong" tone={focused ? 'marigold' : 'muted'} numberOfLines={1}>{text}</T>
    );
  };

export default function TabsLayout() {
  const inbox = useInbox();
  const matches = useMatches();
  const waiting = (inbox.data?.length ?? 0) + (matches.data?.filter((m) => m.unread).length ?? 0);
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: color.ink },
        tabBarStyle: { backgroundColor: color.surface, borderTopColor: color.line, height: 68 },
        tabBarIconStyle: { display: 'none' },
        tabBarBadgeStyle: { backgroundColor: color.marigold, color: color.ink, fontFamily: font.strong },
      }}
    >
      <Tabs.Screen name="home" options={{ tabBarLabel: label('Room'), title: 'Room' }} />
      <Tabs.Screen name="inbox" options={{ tabBarLabel: label('Inbox'), title: 'Inbox', tabBarBadge: waiting || undefined }} />
      <Tabs.Screen name="me" options={{ tabBarLabel: label('Me'), title: 'Me' }} />
    </Tabs>
  );
}
