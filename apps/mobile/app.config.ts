import type { ExpoConfig } from 'expo/config';
import identity from '../../packages/shared/src/identity.json';
import { identityProblems } from '../../packages/shared/src/identityCheck';

/**
 * APP_VARIANT=demo builds "Aura Demo": another name, another bundle ID, made-up people, no server.
 * It can be installed beside the real app and never mistaken for it. See src/lib/config.ts.
 */
const demo = process.env.APP_VARIANT === 'demo';

const problems = identityProblems(identity);
if (process.env.EAS_BUILD_PROFILE === 'production' && demo) throw new Error('The demo app is never built for a store.');
if (process.env.EAS_BUILD_PROFILE === 'production' && problems.length) {
  throw new Error(`Fill in packages/shared/src/identity.json before a store build: ${problems.join(', ')}.`);
}

const INK = '#14110F';
const bundleId = demo ? `${identity.bundleId}.demo` : identity.bundleId;

const config: ExpoConfig = {
  name: demo ? `${identity.name} Demo` : identity.name,
  slug: identity.slug,
  scheme: demo ? `${identity.scheme}demo` : identity.scheme,
  version: '0.2.0',
  orientation: 'portrait',
  icon: demo ? './assets/demo-icon.png' : './assets/icon.png',
  userInterfaceStyle: 'dark',
  backgroundColor: INK,
  ios: {
    bundleIdentifier: bundleId,
    supportsTablet: false,
    infoPlist: { ITSAppUsesNonExemptEncryption: false },
  },
  android: {
    // Unsent messages and choices stay on the phone, never in a cloud backup.
    allowBackup: false,
    package: bundleId,
    adaptiveIcon: demo
      ? { foregroundImage: './assets/adaptive-foreground.png', backgroundColor: '#F4EDE4' }
      : { foregroundImage: './assets/adaptive-foreground.png', monochromeImage: './assets/adaptive-single-colour.png', backgroundColor: INK },
    // No location permission anywhere: see product rule 2.
    blockedPermissions: [
      'android.permission.ACCESS_FINE_LOCATION',
      'android.permission.ACCESS_COARSE_LOCATION',
      'android.permission.RECORD_AUDIO',
      // The system photo picker and app storage need no storage permission.
      'android.permission.READ_EXTERNAL_STORAGE',
      'android.permission.WRITE_EXTERNAL_STORAGE',
      'android.permission.SYSTEM_ALERT_WINDOW',
    ],
  },
  web: { bundler: 'metro', output: 'single', favicon: './assets/favicon.png' },
  plugins: [
    'expo-router',
    'expo-system-ui',
    'expo-status-bar',
    'expo-image',
    'expo-secure-store',
    'expo-sharing',
    'expo-font',
    ['expo-splash-screen', { backgroundColor: INK, image: './assets/splash.png', imageWidth: 160 }],
    ['expo-notifications', { icon: './assets/notification.png', color: '#FFB22E' }],
    [
      'expo-camera',
      {
        cameraPermission: 'The camera scans event codes and takes your selfie check.',
        microphonePermission: false,
        recordAudioAndroid: false,
      },
    ],
    ['expo-image-picker', { photosPermission: 'Choose the photos for your profile.', microphonePermission: false }],
  ],
  experiments: { typedRoutes: false },
  extra: {
    demoBuild: demo,
    // Set EAS_PROJECT_ID after `eas init` to turn push notifications on in builds.
    ...(process.env.EAS_PROJECT_ID ? { eas: { projectId: process.env.EAS_PROJECT_ID } } : {}),
  },
};

export default config;
