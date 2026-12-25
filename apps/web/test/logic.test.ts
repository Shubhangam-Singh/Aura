import { checkIdentity } from '../next.config';
import { describe, expect, it } from 'vitest';
import { clampIndex, codeExpiresAt, shortcut } from '../lib/logic';

describe('host code', () => {
  it('is dropped before the server would refuse it', () => {
    // Fetched with `left` seconds of the window: the server accepts it for left + 30 seconds.
    for (const left of [1, 15, 30]) expect(codeExpiresAt(0, left)).toBeLessThan((left + 30) * 1000);
    expect(codeExpiresAt(0, 10)).toBeGreaterThan(10_000);
  });
});

describe('queue shortcuts', () => {
  it('works only outside text fields', () => {
    expect(shortcut('a', false, false)).toBe('approve');
    expect(shortcut('R', false, false)).toBe('reject');
    expect(shortcut('j', false, false)).toBe('next');
    expect(shortcut('k', false, false)).toBe('previous');
    expect(shortcut('a', true, false)).toBeNull();
    expect(shortcut('r', false, true)).toBeNull();
    expect(shortcut('x', false, false)).toBeNull();
  });
  it('keeps the position inside the list', () => {
    expect(clampIndex(5, 2)).toBe(1);
    expect(clampIndex(-1, 2)).toBe(0);
    expect(clampIndex(0, 0)).toBe(0);
  });
});

describe('the website with placeholder identity values', () => {
  it('neither builds nor starts, unless that is asked for', () => {
    for (const phase of ['phase-production-build', 'phase-production-server']) {
      expect(() => checkIdentity(phase, {})).toThrow('identity.json');
      expect(() => checkIdentity(phase, { ALLOW_PLACEHOLDER_IDENTITY: '1' })).not.toThrow();
    }
    expect(() => checkIdentity('phase-development-server', {})).not.toThrow();
  });
});
