import { IDENTITY, identityProblems } from '@aura/shared';

export type AppConfig = { demo: boolean; url: string; key: string; webBaseUrl: string; emailDomain: string; missing: boolean };
type Env = Record<string, string | undefined>;

/**
 * `demoBuild` is true only inside the separate "Aura Demo" app (its own name and bundle ID, set in
 * app.config.ts). Everywhere else demo mode is for development, and a release refuses to start with it.
 */
export function readConfig(
  env: Env,
  { dev, demoBuild = false, identity = IDENTITY }: { dev: boolean; demoBuild?: boolean; identity?: { bundleId: string; supportEmail: string } },
): AppConfig {
  const url = env.EXPO_PUBLIC_SUPABASE_URL ?? '';
  const key = env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '';
  const none = { url: '', key: '', webBaseUrl: '', emailDomain: '' };
  if (demoBuild) {
    if (url || key) throw new Error('The demo app must not contain a server address or key.');
    return { ...none, demo: true, missing: false };
  }
  if (env.EXPO_PUBLIC_DEMO_MODE === '1') {
    if (!dev) throw new Error('Demo mode cannot be used in a production build.');
    return { ...none, demo: true, missing: false };
  }
  if (key.startsWith('sb_secret_')) throw new Error('A secret key must never be in the app.');
  if (!dev) {
    const problems = identityProblems(identity);
    if (problems.length) throw new Error(`Fill in packages/shared/src/identity.json: ${problems.join(', ')}.`);
  }
  if (!url || !key) return { ...none, demo: false, missing: true };
  if (!dev && !url.startsWith('https://')) throw new Error('Production must use https.');
  return {
    demo: false, url, key, missing: false,
    webBaseUrl: env.EXPO_PUBLIC_WEB_BASE_URL ?? '',
    emailDomain: (env.EXPO_PUBLIC_PILOT_EMAIL_DOMAIN ?? '').trim().toLowerCase(),
  };
}

// Expo inlines EXPO_PUBLIC_ values only when each is written out in full.
export const config = (demoBuild: boolean) =>
  readConfig(
    {
      EXPO_PUBLIC_DEMO_MODE: process.env.EXPO_PUBLIC_DEMO_MODE,
      EXPO_PUBLIC_SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL,
      EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
      EXPO_PUBLIC_WEB_BASE_URL: process.env.EXPO_PUBLIC_WEB_BASE_URL,
      EXPO_PUBLIC_PILOT_EMAIL_DOMAIN: process.env.EXPO_PUBLIC_PILOT_EMAIL_DOMAIN,
    },
    { dev: __DEV__, demoBuild },
  );
