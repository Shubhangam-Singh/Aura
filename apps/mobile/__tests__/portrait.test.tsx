import { render } from '@testing-library/react-native';
import { Aura } from '../src/ui/Aura';
import { Portrait } from '../src/ui/Portrait';
import { Welcome } from '../src/features/auth/Welcome';

jest.mock('../src/ui/Aura', () => ({ Aura: jest.fn(() => null) }));
let mockFocused = true;
jest.mock('expo-router', () => ({ useIsFocused: () => mockFocused, useFocusEffect: jest.fn(), router: {} }));

describe('the aura of an open profile', () => {
  const turns = async (photo: { path?: string | null; url?: string }) => {
    jest.mocked(Aura).mockClear();
    await render(<Portrait animated name="Kabir" tags={['music']} seed="k" {...photo} />);
    return jest.mocked(Aura).mock.lastCall![0].animated;
  };
  it('turns when it is what people see', async () => {
    expect(await turns({ path: null })).toBe(true);
    expect(await turns({ path: 'k/main.jpg' })).toBe(true); // the photo has not come yet
  });
  it('stands still behind a photo, where it would only use the battery', async () => {
    expect(await turns({ path: 'k/main.jpg', url: 'https://x.test/k.jpg' })).toBe(false);
    expect(await turns({ path: 'demo/1', url: 'demo-face:1' })).toBe(false);
  });
});

describe('the aura of the welcome screen', () => {
  const turns = async (focused: boolean) => {
    mockFocused = focused;
    jest.mocked(Aura).mockClear();
    await render(<Welcome />);
    return jest.mocked(Aura).mock.lastCall![0].animated;
  };
  it('turns while people look at it, and not behind the sign-in screens', async () => {
    expect(await turns(true)).toBe(true);
    expect(await turns(false)).toBe(false);
  });
});
