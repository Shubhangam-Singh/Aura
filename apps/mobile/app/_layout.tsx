import { useCallback, useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { BricolageGrotesque_700Bold } from '@expo-google-fonts/bricolage-grotesque';
import { Figtree_400Regular, Figtree_600SemiBold } from '@expo-google-fonts/figtree';
import { focusManager, onlineManager, QueryClientProvider } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { addNetworkStateListener } from 'expo-network';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { CrashBoundary } from '../src/features/common/CrashBoundary';
import { config } from '../src/lib/config';
import { ApiProvider, useApi, useUserId } from '../src/lib/context';
import { demoApi } from '../src/lib/demoApi';
import { forgetPrivateDrafts } from '../src/lib/prefs';
import { newQueryClient, useMe, useUserSignals } from '../src/lib/queries';
import { supabaseApi } from '../src/lib/supabaseApi';
import { color, Empty, ErrorState, Loading, Screen } from '../src/ui';

onlineManager.setEventListener((setOnline) => {
  const sub = addNetworkStateListener((s) => setOnline(s.isConnected !== false));
  return () => sub.remove();
});
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (s) => focusManager.setFocused(s === 'active'));
}

function makeApi() {
  const c = config();
  if (c.missing) return null;
  return c.demo ? demoApi() : supabaseApi(c.url, c.key);
}

export default function RootLayout() {
  const [api] = useState(makeApi);
  const [client] = useState(newQueryClient);
  const [fontsReady] = useFonts({ BricolageGrotesque_700Bold, Figtree_400Regular, Figtree_600SemiBold });

  return (
    <SafeAreaProvider style={{ backgroundColor: color.ink }}>
      <StatusBar style="light" />
      {!api ? (
        <Screen>
          <Empty title="Setup needed" body="This build has no server address. See README.md." />
        </Screen>
      ) : !fontsReady ? null : (
        <QueryClientProvider client={client}>
          <ApiProvider
            api={api}
            onUserChange={() => {
              client.clear();
              void Image.clearMemoryCache();
              void Image.clearDiskCache();
              void forgetPrivateDrafts();
            }}
          >
            <CrashBoundary api={api}>
              <Routes />
            </CrashBoundary>
          </ApiProvider>
        </QueryClientProvider>
      )}
    </SafeAreaProvider>
  );
}

function Routes() {
  const userId = useUserId();
  const me = useMe();
  useUserSignals();
  const api = useApi();
  // The account was deleted somewhere else: leave this phone's session.
  const gone = me.data?.state === 'gone';
  const [stuck, setStuck] = useState(false);
  const leave = useCallback(() => {
    setStuck(false);
    void api.signOut().then((r) => setStuck(!r.ok), () => setStuck(true));
  }, [api]);
  useEffect(() => {
    if (gone) leave();
  }, [gone, leave]);
  if (gone && stuck) {
    return (
      <Screen>
        <Empty title="This account was deleted" body="Connect to the internet to finish signing out." action="Try again" onAction={leave} />
      </Screen>
    );
  }

  if (userId === undefined || (userId && (me.isPending || gone))) {
    return (
      <Screen>
        <Loading label="Opening" />
      </Screen>
    );
  }
  if (userId && !me.data) {
    return (
      <Screen>
        <ErrorState what="your account" error={me.error} onRetry={() => void me.refetch()} />
      </Screen>
    );
  }

  const guest = !userId;
  const data = me.data;
  const restricted = !!data && !guest && (data.underage || data.state === 'suspended' || data.state === 'banned');
  const onboarding = !!data && !guest && !restricted && data.state === 'onboarding';
  const member = !!data && !guest && !restricted && !onboarding;

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.ink } }}>
      <Stack.Protected guard={guest}>
        <Stack.Screen name="index" />
        <Stack.Screen name="sign-in" />
      </Stack.Protected>
      <Stack.Protected guard={restricted}>
        <Stack.Screen name="account" />
      </Stack.Protected>
      <Stack.Protected guard={onboarding}>
        <Stack.Screen name="onboarding" />
      </Stack.Protected>
      <Stack.Protected guard={member}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="scan" />
        <Stack.Screen name="join" />
        <Stack.Screen name="person/[id]" options={{ presentation: 'modal' }} />
        <Stack.Screen name="compliment/[id]" options={{ presentation: 'modal' }} />
        <Stack.Screen name="match/[id]" options={{ animation: 'fade' }} />
        <Stack.Screen name="chat/[id]" />
        <Stack.Screen name="profile/[id]" />
        <Stack.Screen name="report" options={{ presentation: 'modal' }} />
        <Stack.Screen name="safety" />
        <Stack.Screen name="edit" />
        <Stack.Screen name="selfie" />
      </Stack.Protected>
      <Stack.Screen name="legal/[slug]" />
    </Stack>
  );
}
