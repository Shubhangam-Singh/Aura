import { createRef } from 'react';
import { act, render, screen } from '@testing-library/react-native';
import { Platform, TextInput } from 'react-native';
import { Field, type InputRef } from '../src/ui/Field';

// That the keyboard really opens can only be seen on a phone: e2e/android.mjs checks it.
describe('the first field of a screen', () => {
  const os = Platform.OS;
  beforeEach(() => { jest.useFakeTimers(); Platform.OS = 'android'; });
  afterEach(() => { Platform.OS = os; jest.useRealTimers(); jest.restoreAllMocks(); });

  async function appear(focusedNow: unknown, autoFocus = true) {
    jest.spyOn(TextInput.State, 'currentlyFocusedInput').mockReturnValue(focusedNow as never);
    const ref = createRef<InputRef>();
    await render(<Field ref={ref} label="Day" autoFocus={autoFocus} />);
    const focus = jest.spyOn(ref.current!, 'focus').mockClear(); // shared between tests
    await act(async () => { jest.advanceTimersByTime(300); });
    const early = focus.mock.calls.length;
    await act(async () => { jest.advanceTimersByTime(200); });
    return { early, focused: focus.mock.calls.length };
  }
  it('waits on Android until the field before it has gone, then takes the cursor once', async () => {
    expect(await appear(null)).toEqual({ early: 0, focused: 1 });
    expect(screen.getByLabelText('Day').props.autoFocus).toBe(false);
  });
  it('leaves the cursor where a faster person put it', async () => expect(await appear({ other: true })).toEqual({ early: 0, focused: 0 }));
  it('does nothing for a field that did not ask', async () => expect(await appear(null, false)).toEqual({ early: 0, focused: 0 }));
  it('takes it at once elsewhere', async () => {
    Platform.OS = 'ios';
    await appear(null);
    expect(screen.getByLabelText('Day').props.autoFocus).toBe(true);
  });
});
