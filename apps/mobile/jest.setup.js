/* global jest, mockLeave */
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('expo-network', () => ({ useNetworkState: () => ({ isConnected: true }), addNetworkStateListener: () => ({ remove() {} }) }));
global.mockLeave = { dispatch: jest.fn(), try: () => undefined };
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn(), dismissTo: jest.fn(), canGoBack: () => true },
  useLocalSearchParams: jest.fn(() => ({})),
  useIsFocused: () => true,
  // The navigator: `mockLeave.try()` is someone trying to go back, however they do it.
  useNavigation: () => ({ dispatch: mockLeave.dispatch }),
  usePreventRemove: (on, ask) => { mockLeave.try = () => (on ? ask({ data: { action: 'GO_BACK' } }) : mockLeave.dispatch('GO_BACK')); },
}));
// Animation is not what these tests are about.
jest.mock('react-native-reanimated', () => {
  const { View } = require('react-native');
  return {
    __esModule: true,
    default: { View },
    Easing: { linear: (x) => x },
    ZoomIn: { duration: () => undefined },
    useReducedMotion: () => true,
    useSharedValue: (value) => ({ value }),
    useAnimatedStyle: () => ({}),
    withRepeat: (x) => x,
    withTiming: (x) => x,
  };
});
