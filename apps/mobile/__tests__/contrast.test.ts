import { color } from '../src/ui/theme';

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
};

// Every text and background pair the components use.
const backgrounds = [color.ink, color.surface, color.raised];
it.each([color.bone, color.muted, color.danger, color.seaglass, color.marigold])('%s text is readable on dark surfaces', (text) => {
  for (const bg of backgrounds) expect(ratio(text, bg)).toBeGreaterThanOrEqual(4.5);
});
it('button and bubble text is readable on marigold', () => {
  expect(ratio(color.ink, color.marigold)).toBeGreaterThanOrEqual(4.5);
});
it('the edge of anything you can use stands out from what is behind it', () => {
  for (const bg of backgrounds) expect(ratio(color.edge, bg)).toBeGreaterThanOrEqual(3);
});
