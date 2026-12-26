import { render } from '@testing-library/react-native';
import { Aura } from '../src/ui/Aura';
import { Portrait } from '../src/ui/Portrait';

jest.mock('../src/ui/Aura', () => ({ Aura: jest.fn(() => null) }));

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
