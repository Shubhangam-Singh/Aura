export function readConfig(env: Record<string, string | undefined>, isDev: boolean) {
  const demo = env.EXPO_PUBLIC_DEMO_MODE === '1';
  if (demo && !isDev) throw new Error('Demo mode cannot be used in a production build.');
  const url = env.EXPO_PUBLIC_SUPABASE_URL ?? '';
  const key = env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '';
  if (key.startsWith('sb_secret_')) throw new Error('A secret key must never be in the app.');
  if (!demo && (!url || !key)) return { demo, url, key, webBaseUrl: '', missing: true };
  if (!isDev && !url.startsWith('https://')) throw new Error('Production must use https.');
  return { demo, url, key, webBaseUrl: env.EXPO_PUBLIC_WEB_BASE_URL ?? '', missing: false };
}

// Expo inlines EXPO_PUBLIC_ values only when each is written out in full.
export const config = () =>
  readConfig(
    {
      EXPO_PUBLIC_DEMO_MODE: process.env.EXPO_PUBLIC_DEMO_MODE,
      EXPO_PUBLIC_SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL,
      EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
      EXPO_PUBLIC_WEB_BASE_URL: process.env.EXPO_PUBLIC_WEB_BASE_URL,
    },
    __DEV__,
  );
