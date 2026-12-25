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
import { useReducedMotion } from 'react-native-reanimated';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { CrashBoundary } from '../src/features/common/CrashBoundary';
import Constants from 'expo-constants';
import type { Api } from '../src/lib/api';
import { config } from '../src/lib/config';
import { ApiProvider, useApi, useUserId } from '../src/lib/context';
import { demoFromLink } from '../src/demo/scenarios';
import { forgetPrivateDrafts } from '../src/lib/prefs';
import { newQueryClient, useMe, useUserSignals } from '../src/lib/queries';
import { supabaseApi } from '../src/lib/supabaseApi';
import { color, Empty, ErrorState, Loading, motion, Screen, ToastProvider } from '../src/ui';

onlineManager.setEventListener((setOnline) => {
  const sub = addNetworkStateListener((s) => setOnline(s.isConnected !== false));
  return () => sub.remove();
});
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (s) => focusManager.setFocused(s === 'active'));
}

type Start = { api: Api; emailDomain: string } | { problem: string };

function start(): Start {
  try {
    const c = config(Constants.expoConfig?.extra?.demoBuild === true);
    if (c.missing) return { problem: 'This build has no server address. See README.md.' };
    return { api: c.demo ? demoFromLink(Platform.OS === 'web' ? window.location.search : '') : supabaseApi(c.url, c.key), emailDomain: c.emailDomain };
  } catch (e) {
    // Refuses to start: no screen of the app can be reached.
    return { problem: (e as Error).message };
  }
}

export default function RootLayout() {
  const [app] = useState(start);
  const [client] = useState(newQueryClient);
  const [fontsReady] = useFonts({ BricolageGrotesque_700Bold, Figtree_400Regular, Figtree_600SemiBold });

  return (
    <SafeAreaProvider style={{ backgroundColor: color.ink }}>
      <StatusBar style="light" />
      {'problem' in app ? (
        <Screen>
          <Empty title="This build cannot start" body={app.problem} />
        </Screen>
      ) : !fontsReady ? null : (
        <QueryClientProvider client={client}>
          <ApiProvider
            api={app.api}
            emailDomain={app.emailDomain}
            onUserChange={() => {
              client.clear();
              void Image.clearMemoryCache();
              void Image.clearDiskCache();
              void forgetPrivateDrafts();
            }}
          >
            <CrashBoundary api={app.api}>
              <ToastProvider>
                <Routes />
              </ToastProvider>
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
  const reduce = useReducedMotion();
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
    <Stack screenOptions={{
      headerShown: false,
      contentStyle: { backgroundColor: color.ink },
      animation: reduce ? 'none' : 'default',
      animationDuration: motion.normal,
    }}>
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
