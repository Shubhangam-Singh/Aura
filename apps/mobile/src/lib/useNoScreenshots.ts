import { useEffect, useId } from 'react';
import { Platform } from 'react-native';
import { allowScreenCaptureAsync, preventScreenCaptureAsync } from 'expo-screen-capture';

/** Android blocks screenshots of other people. iOS cannot fully, so we do not claim it. */
export function useNoScreenshots() {
  const key = useId();
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    void preventScreenCaptureAsync(key);
    return () => void allowScreenCaptureAsync(key);
  }, [key]);
}
