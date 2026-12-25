// The room grid gets small copies, made here from the already cleaned photo, so a thumbnail can
// never differ from what a moderator reviews.
import decode from './vendor/decoder.js';
import encode from './vendor/encoder.js';
import { cleanJpeg, ImageError } from './jpeg.ts';

export const THUMB_SIDE = 400;

export function thumbnail(jpeg: Uint8Array, side = THUMB_SIDE): Uint8Array {
  let image;
  try {
    image = decode(jpeg, { useTArray: true, maxResolutionInMP: 17, maxMemoryUsageInMB: 200 });
  } catch {
    throw new ImageError('corrupt');
  }
  const scale = Math.min(1, side / Math.max(image.width, image.height));
  const width = Math.max(1, Math.round(image.width * scale));
  const height = Math.max(1, Math.round(image.height * scale));
  const out = new Uint8Array(width * height * 4);

  // Average the source pixels under each target pixel.
  for (let y = 0; y < height; y++) {
    const y0 = Math.floor((y * image.height) / height);
    const y1 = Math.max(y0 + 1, Math.floor(((y + 1) * image.height) / height));
    for (let x = 0; x < width; x++) {
      const x0 = Math.floor((x * image.width) / width);
      const x1 = Math.max(x0 + 1, Math.floor(((x + 1) * image.width) / width));
      let r = 0, g = 0, b = 0;
      for (let sy = y0; sy < y1; sy++) {
        for (let sx = x0; sx < x1; sx++) {
          const i = (sy * image.width + sx) * 4;
          r += image.data[i]!;
          g += image.data[i + 1]!;
          b += image.data[i + 2]!;
        }
      }
      const n = (y1 - y0) * (x1 - x0);
      const o = (y * width + x) * 4;
      out[o] = r / n;
      out[o + 1] = g / n;
      out[o + 2] = b / n;
      out[o + 3] = 255;
    }
  }
  return cleanJpeg(new Uint8Array(encode({ width, height, data: out }, 72).data)).bytes;
}
