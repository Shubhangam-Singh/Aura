import { checkIdentity } from '../next.config';
import { describe, expect, it } from 'vitest';
import { clampIndex, codeExpiresAt, notOpen, opensAt, shortcut, waited } from '../lib/logic';

describe('host code', () => {
  it('is dropped before the server would refuse it', () => {
    // Fetched with `left` seconds of the window: the server accepts it for left + 30 seconds.
    for (const left of [1, 15, 30]) expect(codeExpiresAt(0, left)).toBeLessThan((left + 30) * 1000);
    expect(codeExpiresAt(0, 10)).toBeGreaterThan(10_000);
  });
});

describe('an event that is not open', () => {
  const now = Date.parse('2027-01-01T12:00:00Z');
  const say = (iso: string) => iso.slice(11, 16);
  it('opens half an hour before the start, like on the server', () => {
    expect(opensAt('2027-01-01T13:00:00Z', now)).toBe('2027-01-01T12:30:00.000Z');
    expect(opensAt('2027-01-01T12:30:00Z', now)).toBeNull();
    expect(opensAt('2027-01-01T11:00:00Z', now)).toBeNull();
  });
  it('says why its code does not work', () => {
    expect(notOpen('draft', '2027-01-01T11:00:00Z', say, now)).toContain('not live yet');
    expect(notOpen('ended', '2027-01-01T11:00:00Z', say, now)).toContain('ended');
    expect(notOpen('live', '2027-01-01T14:00:00Z', say, now)).toBe('People can join from 13:30.');
    expect(notOpen('live', '2027-01-01T12:10:00Z', say, now)).toBeNull();
    expect(notOpen('live', undefined, say, now)).toBeNull();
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
  // Not the real file, so that filling it in does not break these tests.
  const placeholder = { name: 'Aura', slug: 'aura', bundleId: 'com.example.aura', scheme: 'aura', supportEmail: 'support@example.invalid' };
  const filled = { ...placeholder, bundleId: 'in.aura.app', supportEmail: 'help@aura.in' };
  it('neither builds nor starts, unless that is asked for', () => {
    for (const phase of ['phase-production-build', 'phase-production-server']) {
      expect(() => checkIdentity(phase, {}, placeholder)).toThrow('identity.json');
      expect(() => checkIdentity(phase, { ALLOW_PLACEHOLDER_IDENTITY: '1' }, placeholder)).not.toThrow();
      expect(() => checkIdentity(phase, {}, filled)).not.toThrow();
    }
    expect(() => checkIdentity('phase-development-server', {}, placeholder)).not.toThrow();
  });
});

describe('waiting times', () => {
  it('reads like a person would say it', () => {
    const now = Date.parse('2026-01-02T12:00:00Z');
    const ago = (minutes: number) => waited(new Date(now - minutes * 60_000).toISOString(), now);
    expect([0, 12, 59, 60, 47 * 60, 49 * 60].map(ago)).toEqual(['just now', '12 min', '59 min', '1 h', '47 h', '2 days']);
    expect(ago(-5)).toBe('just now');
  });
});
