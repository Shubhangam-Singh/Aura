import { useEffect, type RefObject } from 'react';
import { Platform, TextInput } from 'react-native';
import type { InputRef } from './Field';

/** After a step has settled (see Onboarding), and after the field of the step before has gone. */
const AFTER_MS = 400;

/**
 * For the first field of a screen. Returns what to give `autoFocus`.
 * On Android a field that goes closes the keyboard, a moment after `autoFocus` of the next one opened it: the cursor is
 * there, but no keyboard. So there the new field waits until the old one has gone. A person who is faster wins.
 */
export function useFirstFocus(input: RefObject<InputRef | null>, wanted: boolean) {
  useEffect(() => {
    if (!wanted || Platform.OS !== 'android') return;
    const timer = setTimeout(() => {
      if (!TextInput.State.currentlyFocusedInput()) input.current?.focus();
    }, AFTER_MS);
    return () => clearTimeout(timer);
    // Only when the field appears.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return wanted && Platform.OS !== 'android';
}
