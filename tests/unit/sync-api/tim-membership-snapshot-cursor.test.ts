/**
 * Uji unit murni (tanpa DB) untuk `encodeSnapshotCursor`/`decodeSnapshotCursor`
 * (issue #58 AC4 — gate coverage sync tim): round-trip nilai `at`/`changeCursor`,
 * default `changeCursor` untuk kompatibilitas mundur, dan negative path input
 * tidak valid (AGENTS.md: perubahan validasi wajib punya test input tidak
 * valid). Round-trip lewat HTTP sudah diuji di
 * `tests/integration/api/sync-tim-snapshot-http.test.ts`; path error
 * `decodeSnapshotCursor` ('snapshotCursor tidak valid') belum diuji di sana
 * sama sekali — fungsi murni ini pas diuji di project `unit`.
 */
import { describe, expect, it } from 'bun:test';
import {
  decodeSnapshotCursor,
  encodeSnapshotCursor,
} from '@/application/services/sync-api/tim-membership-snapshot';

describe('encodeSnapshotCursor/decodeSnapshotCursor', () => {
  it('round-trip: at dan changeCursor yang dibawa sama persis setelah decode', () => {
    const at = new Date('2026-01-15T03:04:05.000Z');
    const encoded = encodeSnapshotCursor(at, BigInt(42));
    const decoded = decodeSnapshotCursor(encoded);
    expect(decoded.at.toISOString()).toBe(at.toISOString());
    expect(decoded.changeCursor).toBe(BigInt(42));
  });

  it('changeCursor default 0 bila tidak diberikan (kompatibilitas mundur)', () => {
    const at = new Date('2026-02-01T00:00:00.000Z');
    const decoded = decodeSnapshotCursor(encodeSnapshotCursor(at));
    expect(decoded.changeCursor).toBe(BigInt(0));
  });

  it('menolak base64url yang bukan JSON dengan ValidationError', () => {
    expect(() => decodeSnapshotCursor('bukan-json-valid')).toThrow('snapshotCursor tidak valid');
  });

  it('menolak JSON valid tanpa field "at"', () => {
    const encoded = Buffer.from(JSON.stringify({ changeCursor: '1' }), 'utf8').toString('base64url');
    expect(() => decodeSnapshotCursor(encoded)).toThrow('snapshotCursor tidak valid');
  });

  it('menolak field "at" yang bukan tanggal valid', () => {
    const encoded = Buffer.from(JSON.stringify({ at: 'bukan-tanggal' }), 'utf8').toString('base64url');
    expect(() => decodeSnapshotCursor(encoded)).toThrow('snapshotCursor tidak valid');
  });

  it('menolak string kosong', () => {
    expect(() => decodeSnapshotCursor('')).toThrow('snapshotCursor tidak valid');
  });
});
