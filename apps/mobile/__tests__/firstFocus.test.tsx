import { createRef } from 'react';
import { act, render } from '@testing-library/react-native';
import { Platform, TextInput } from 'react-native';
import { Field, type InputRef } from '../src/ui/Field';

// What only a phone can show (that the cursor is really lost) is checked in e2e/android.mjs.
describe('the first field of a screen on Android', () => {
  const os = Platform.OS;
  beforeEach(() => { jest.useFakeTimers(); Platform.OS = 'android'; });
  afterEach(() => { Platform.OS = os; jest.useRealTimers(); jest.restoreAllMocks(); });

  const later = async () => { await act(async () => { jest.advanceTimersByTime(500); }); };
  const focused = (value: unknown) => jest.spyOn(TextInput.State, 'currentlyFocusedInput').mockReturnValue(value as never);

  it('gives it the cursor when nothing has it', async () => {
    focused(null);
    const ref = createRef<InputRef>();
    await render(<Field ref={ref} label="Day" autoFocus />);
    const focus = jest.spyOn(ref.current!, 'focus').mockClear(); // shared between tests
    await later();
    expect(focus).toHaveBeenCalledTimes(1);
  });
  it('does not pull the cursor back from where the person went', async () => {
    focused({ other: true });
    const ref = createRef<InputRef>();
    await render(<Field ref={ref} label="Day" autoFocus />);
    const focus = jest.spyOn(ref.current!, 'focus').mockClear(); // shared between tests
    await later();
    expect(focus).not.toHaveBeenCalled();
  });
  it('leaves fields that did not ask alone', async () => {
    const spy = focused({ other: true });
    await render(<Field label="Month" />);
    await later();
    expect(spy).not.toHaveBeenCalled();
  });
});
