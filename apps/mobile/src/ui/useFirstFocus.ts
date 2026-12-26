import { useEffect, type RefObject } from 'react';
import { Keyboard, Platform, TextInput } from 'react-native';
import type { InputRef } from './Field';

const SETTLED_MS = 400;

/**
 * `autoFocus` is enough on iOS and the web. On Android it is lost when the new field appears in the same moment as the
 * old one goes, as from the sign-in code to the birth date: nothing has the cursor and typing does nothing. Once the
 * screen has settled this asks again, unless the person has already gone to another field.
 */
export function useFirstFocus(input: RefObject<InputRef | null>, wanted: boolean | undefined) {
  useEffect(() => {
    if (!wanted || Platform.OS !== 'android') return;
    const timer = setTimeout(() => {
      const field = input.current;
      const now = TextInput.State.currentlyFocusedInput();
      if (!field || (now && now !== field) || (now && Keyboard.isVisible())) return;
      // React Native may still believe that the field has the cursor, and would then ignore focus().
      if (now) field.blur();
      field.focus();
    }, SETTLED_MS);
    return () => clearTimeout(timer);
    // Only when the field appears.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
