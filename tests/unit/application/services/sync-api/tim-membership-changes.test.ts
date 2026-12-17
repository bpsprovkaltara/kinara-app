/**
 * Unit: encode/decode cursor changes keanggotaan tim (issue #56). Murni,
 * tanpa DB — pembulatan BigInt lewat string JSON, dan galat validasi untuk
 * cursor rusak.
 */
import { describe, expect, it } from 'bun:test';
import { ValidationError } from '@/application/errors/ValidationError';
import { encodeChangeCursor, decodeChangeCursor } from '@/application/services/sync-api/tim-membership-changes';

describe('tim-membership-changes cursor (unit)', () => {
  it('encode lalu decode mengembalikan nilai BigInt yang sama, termasuk nilai besar', () => {
    const values = [BigInt(0), BigInt(1), BigInt(42), BigInt('9007199254740993')]; // > Number.MAX_SAFE_INTEGER
    for (const value of values) {
      const encoded = encodeChangeCursor(value);
      expect(decodeChangeCursor(encoded)).toBe(value);
    }
  });

  it('menolak cursor yang bukan base64url JSON valid', () => {
    expect(() => decodeChangeCursor('bukan-cursor-valid-$$$')).toThrow(ValidationError);
  });

  it('menolak cursor yang payload-nya tidak punya field cursor', () => {
    const bogus = Buffer.from(JSON.stringify({ other: '1' }), 'utf8').toString('base64url');
    expect(() => decodeChangeCursor(bogus)).toThrow(ValidationError);
  });
});
