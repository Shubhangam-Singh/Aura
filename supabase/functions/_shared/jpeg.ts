// Checks that a file really is a JPEG and removes everything that is not image data:
// EXIF (including GPS), XMP, comments, thumbnails and anything after the end marker.

export class ImageError extends Error {}

export type CleanJpeg = { bytes: Uint8Array; width: number; height: number };

const SOF = new Set([0xc0, 0xc1, 0xc2]);
const TABLES = new Set([0xc4, 0xdb, 0xdd]); // DHT, DQT, DRI

export function cleanJpeg(input: Uint8Array, maxBytes = 5 * 1024 * 1024, maxSide = 4096): CleanJpeg {
  if (input.length > maxBytes) throw new ImageError('too_large');
  if (input.length < 4 || input[0] !== 0xff || input[1] !== 0xd8) throw new ImageError('not_jpeg');

  const parts: Uint8Array[] = [input.subarray(0, 2)];
  let i = 2;
  let width = 0;
  let height = 0;
  let sawScan = false;

  while (i < input.length) {
    if (input[i] !== 0xff) throw new ImageError('corrupt');
    while (input[i + 1] === 0xff) i++; // fill bytes
    const marker = input[i + 1];
    if (marker === undefined) throw new ImageError('corrupt');

    if (marker === 0xd9) {
      if (!sawScan || !width) throw new ImageError('corrupt');
      parts.push(input.subarray(i, i + 2));
      return { bytes: concat(parts), width, height };
    }

    const length = (input[i + 2]! << 8) | input[i + 3]!;
    const end = i + 2 + length;
    if (!(length >= 2) || end > input.length) throw new ImageError('corrupt');

    if (SOF.has(marker)) {
      height = (input[i + 5]! << 8) | input[i + 6]!;
      width = (input[i + 7]! << 8) | input[i + 8]!;
      if (!width || !height || width > maxSide || height > maxSide) throw new ImageError('bad_dimensions');
      parts.push(input.subarray(i, end));
    } else if (TABLES.has(marker)) {
      parts.push(input.subarray(i, end));
    } else if (marker === 0xda) {
      // Scan header, then compressed data up to the next real marker.
      let j = end;
      while (j + 1 < input.length) {
        const next = input[j + 1]!;
        if (input[j] === 0xff && next !== 0x00 && next !== 0xff && !(next >= 0xd0 && next <= 0xd7)) break;
        j++;
      }
      if (j + 1 >= input.length) throw new ImageError('corrupt');
      parts.push(input.subarray(i, j));
      sawScan = true;
      i = j;
      continue;
    } else if (!((marker >= 0xe0 && marker <= 0xef) || marker === 0xfe)) {
      // Anything that is not an APPn or comment segment is a format we do not accept.
      throw new ImageError('unsupported');
    }
    i = end;
  }
  throw new ImageError('corrupt');
}

function concat(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}
