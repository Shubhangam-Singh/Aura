import { tagInfo } from './constants';

export type AuraBlob = { color: string; x: number; y: number; r: number };

/** FNV-1a, so the same person always gets the same field. */
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Nearly dark, so an aura lights up one vibe at a time. */
const FALLBACK = '#3D342E';

/**
 * Three soft colour blobs, one per tag, placed from the person's id.
 * Coordinates are fractions of the tile (0 to 1).
 */
export function auraBlobs(tags: readonly string[], seed: string): AuraBlob[] {
  let state = hash(seed) || 1;
  const next = () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 0xffffffff;
  };
  const turn = next() * Math.PI * 2;
  return [0, 1, 2].map((i) => {
    const angle = turn + (i * Math.PI * 2) / 3 + (next() - 0.5) * 0.8;
    const distance = 0.22 + next() * 0.14;
    return {
      color: tagInfo(tags[i] ?? '')?.color ?? FALLBACK,
      x: 0.5 + Math.cos(angle) * distance,
      y: 0.5 + Math.sin(angle) * distance,
      r: 0.55 + next() * 0.2,
    };
  });
}
