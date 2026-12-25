import type { ExpoConfig } from 'expo/config';
import identity from '../../packages/shared/src/identity.json';
import { identityProblems } from '../../packages/shared/src/identityCheck';

const problems = identityProblems(identity);
if (process.env.EAS_BUILD_PROFILE === 'production' && problems.length) {
  throw new Error(`Fill in packages/shared/src/identity.json before a store build: ${problems.join(', ')}.`);
}

const config: ExpoConfig = {
  name: identity.name,
  slug: identity.slug,
  scheme: identity.scheme,
  version: '0.1.0',
  orientation: 'portrait',
  userInterfaceStyle: 'dark',
  backgroundColor: '#14110F',
  ios: {
    bundleIdentifier: identity.bundleId,
    supportsTablet: false,
    infoPlist: { ITSAppUsesNonExemptEncryption: false },
  },
  android: {
    package: identity.bundleId,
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
  web: { bundler: 'metro', output: 'single' },
  plugins: [
    'expo-router',
    'expo-status-bar',
    'expo-image',
    'expo-secure-store',
    'expo-sharing',
    'expo-font',
    ['expo-splash-screen', { backgroundColor: '#14110F' }],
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
  // Set EAS_PROJECT_ID after `eas init` to turn push notifications on in builds.
  extra: process.env.EAS_PROJECT_ID ? { eas: { projectId: process.env.EAS_PROJECT_ID } } : {},
};

export default config;
