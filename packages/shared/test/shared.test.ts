import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  VIBE_TAGS, REPORT_REASONS, ageOn, auraBlobs, errorMessage, joinLink, parseBirthDate, parseJoinCode, emailSchema,
  identityProblems,
} from '../src';
import { cleanJpeg } from '../../../supabase/functions/_shared/jpeg';
import { PUSH_TEXT, pushProvider } from '../../../supabase/functions/_shared/push';
import { jobAllowed } from '../../../supabase/functions/_shared/job-auth';
import { thumbnail } from '../../../supabase/functions/_shared/thumbnail';
import decode from '../../../supabase/functions/_shared/vendor/decoder.js';
import encode from '../../../supabase/functions/_shared/vendor/encoder.js';

const migrations = () => {
  const dir = new URL('../../../supabase/migrations/', import.meta.url);
  return readdirSync(dir).map((f) => readFileSync(new URL(f, dir), 'utf8')).join('\n');
};

describe('lists match the database', () => {
  it('has the same vibe tags', () => {
    const sqlList = migrations().match(/vibe_tags <@ array\[([^\]]+)\]/)![1]!.match(/[a-z]+/g);
    expect(VIBE_TAGS.map((t) => t.id)).toEqual(sqlList);
  });
  it('has the same report reasons', () => {
    const sqlList = migrations().match(/reason text not null check \(reason in \(([^)]+)\)/)![1]!.match(/[a-z_0-9]+/g);
    expect(REPORT_REASONS.map((r) => r.id)).toEqual(sqlList);
  });
});

describe('aura', () => {
  it('is the same for the same person and differs between people', () => {
    expect(auraBlobs(['music', 'chai', 'film'], 'a')).toEqual(auraBlobs(['music', 'chai', 'film'], 'a'));
    expect(auraBlobs(['music', 'chai', 'film'], 'a')).not.toEqual(auraBlobs(['music', 'chai', 'film'], 'b'));
  });
  it('stays on the tile and copes with missing tags', () => {
    for (const b of auraBlobs([], 'x')) {
      expect(b.x).toBeGreaterThan(0);
      expect(b.x).toBeLessThan(1);
      expect(b.color).toMatch(/^#/);
    }
  });
});

describe('join codes', () => {
  it('accepts typed, spaced and scanned codes', () => {
    expect(parseJoinCode(' abcd efgh jk ')).toBe('ABCDEFGHJK');
    expect(parseJoinCode(joinLink('aura', 'ABCDEFGHJK'))).toBe('ABCDEFGHJK');
  });
  it('rejects other QR codes', () => {
    expect(parseJoinCode('https://example.com/')).toBeNull();
    expect(parseJoinCode('upi://pay?pa=someone')).toBeNull();
    expect(parseJoinCode('ABCD')).toBeNull();
  });
});

describe('validation', () => {
  it('rejects impossible and future dates', () => {
    expect(parseBirthDate('31', '2', '2000')).toBeNull();
    expect(parseBirthDate('1', '1', '2999')).toBeNull();
    expect(parseBirthDate('5', '3', '2001')).toBe('2001-03-05');
  });
  it('counts a birthday only once it has happened', () => {
    const today = new Date('2026-12-25T00:00:00Z');
    expect(ageOn('2008-12-25', today)).toBe(18);
    expect(ageOn('2008-12-26', today)).toBe(17);
  });
  it('tidies emails', () => {
    expect(emailSchema.parse('  A@College.Test ')).toBe('a@college.test');
    expect(emailSchema.safeParse('nope').success).toBe(false);
  });
  it('never shows a raw error code', () => {
    expect(errorMessage('some_new_code')).toBe('Something went wrong. Please try again.');
  });
});

const seg = (marker: number, body: number[]) => [0xff, marker, (body.length + 2) >> 8, (body.length + 2) & 0xff, ...body];
const sof = seg(0xc0, [8, 0, 16, 0, 16, 1, 1, 0x11, 0]);
const scan = [...seg(0xda, [1, 1, 0, 0, 63, 0]), 0x12, 0xff, 0x00, 0x34];
const jpeg = (...parts: number[][]) => new Uint8Array([0xff, 0xd8, ...parts.flat(), 0xff, 0xd9]);
const has = (bytes: Uint8Array, text: string) => Buffer.from(bytes).includes(text);
const ascii = (s: string) => [...Buffer.from(s)];

describe('photo cleaning', () => {
  it('removes EXIF, comments, late metadata and trailing data', () => {
    const dirty = new Uint8Array([
      ...jpeg(seg(0xe1, ascii('Exif GPS-HERE')), seg(0xfe, ascii('COMMENT-HERE')), sof, scan, seg(0xe1, ascii('LATE-EXIF'))),
      ...ascii('TRAILER'),
    ]);
    const clean = cleanJpeg(dirty);
    for (const t of ['GPS-HERE', 'COMMENT-HERE', 'LATE-EXIF', 'TRAILER']) expect(has(clean.bytes, t)).toBe(false);
    expect(clean).toMatchObject({ width: 16, height: 16 });
    expect([...clean.bytes.slice(-2)]).toEqual([0xff, 0xd9]);
    expect(cleanJpeg(clean.bytes).bytes).toEqual(clean.bytes);
  });
  it.each([
    ['not a jpeg', new Uint8Array(ascii('<svg/>')), 'not_jpeg'],
    ['no image data', jpeg(sof), 'corrupt'],
    ['cut off', jpeg(sof, scan).slice(0, 20), 'corrupt'],
    ['huge', jpeg(seg(0xc0, [8, 0xff, 0xff, 0xff, 0xff, 1, 1, 0x11, 0]), scan), 'bad_dimensions'],
    ['lying length', new Uint8Array([0xff, 0xd8, 0xff, 0xe1, 0xff, 0xff, 1]), 'corrupt'],
    ['zero length', new Uint8Array([0xff, 0xd8, 0xff, 0xe1, 0, 0, 1, 2]), 'corrupt'],
  ])('rejects %s', (_name, bytes, message) => {
    expect(() => cleanJpeg(bytes)).toThrow(message);
  });
  it('rejects files over the size limit', () => {
    expect(() => cleanJpeg(jpeg(sof, scan), 10)).toThrow('too_large');
  });
});

describe('push', () => {
  it('says nothing about the app or anyone', () => {
    expect(PUSH_TEXT).toBe('You have something new');
  });
  it('refuses the fake outside development', () => {
    expect(() => pushProvider('fake', 'production')).toThrow();
    expect(() => pushProvider('fake', '')).toThrow();
    expect(pushProvider('', '')).toBeNull();
    expect(pushProvider('fake', 'development')).not.toBeNull();
  });
});

describe('thumbnails', () => {
  const big = () => {
    const width = 900;
    const height = 1200;
    const data = new Uint8Array(width * height * 4).map((_, i) => (i % 4 === 0 ? 255 : i % 4 === 3 ? 255 : 0));
    return new Uint8Array(encode({ width, height, data }, 90).data);
  };
  it('is small, the same shape and the same colour', () => {
    const made = thumbnail(cleanJpeg(big()).bytes);
    expect(cleanJpeg(made)).toMatchObject({ width: 300, height: 400 });
    const pixels = decode(made, { useTArray: true });
    expect(pixels.data[0]).toBeGreaterThan(240);
    expect(pixels.data[1]).toBeLessThan(20);
  });
  it('refuses a picture it cannot read', () => {
    expect(() => thumbnail(jpeg(sof, scan))).toThrow('corrupt');
  });
});

describe('scheduled job', () => {
  const secret = 'm'.repeat(40);
  it('accepts the dedicated secret or the service key, and nothing else', () => {
    expect(jobAllowed(secret, secret, 'service')).toBe(true);
    expect(jobAllowed('service', secret, 'service')).toBe(true);
    for (const bad of ['', 'x', secret.slice(1), 'anon']) expect(jobAllowed(bad, secret, 'service')).toBe(false);
  });
  it('never matches an unset or short secret', () => {
    expect(jobAllowed('', '', '')).toBe(false);
    expect(jobAllowed('short', 'short', 'service')).toBe(false);
  });
});

describe('placeholder identity', () => {
  it('is recognised however it was made up', () => {
    const good = { bundleId: 'in.lawnapp.aura', supportEmail: 'help@lawnapp.in' };
    expect(identityProblems(good)).toEqual([]);
    for (const bundleId of ['com.example.aura', 'com.yourcompany.aura', 'aura']) expect(identityProblems({ ...good, bundleId })).toHaveLength(1);
    for (const supportEmail of ['support@example.invalid', 'support@yourdomain.com', 'help@example.com', 'nobody']) expect(identityProblems({ ...good, supportEmail })).toHaveLength(1);
  });
});
