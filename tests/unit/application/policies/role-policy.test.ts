/**
 * Unit test: role-policy.ts
 *
 * Menguji setiap fungsi pure di src/application/policies/role-policy.ts.
 * Tidak ada database — semua test menggunakan objek session literal sederhana.
 */

import { describe, expect, it } from 'bun:test';
import {
  assertCanManageRoles,
  isAuditor,
  isKepala,
  isKepalaOrUmum,
  canAccessIKU,
  canAccessPegawai,
  getScopedTimFilters,
} from '@/application/policies/role-policy';

// ─── Helper factory ────────────────────────────────────────────────────────────

/** Buat session minimal dengan role tertentu. */
function makeSession(role: string) {
  return { user: { pegawai: { role } } };
}

/** Buat session PEGAWAI dengan pegawaiId. */
function makePegawaiSession(id?: string | null) {
  return {
    user: {
      pegawai: {
        role: 'PEGAWAI',
        id,
      },
    },
  };
}

// ─── isKepala ────────────────────────────────────────────────────────────────────

describe('isKepala', () => {
  it('mengembalikan true untuk role KEPALA', () => {
    expect(isKepala(makeSession('KEPALA'))).toBe(true);
  });

  it('mengembalikan false untuk role UMUM', () => {
    expect(isKepala(makeSession('UMUM'))).toBe(false);
  });

  it('mengembalikan false untuk role ATASAN', () => {
    expect(isKepala(makeSession('ATASAN'))).toBe(false);
  });

  it('mengembalikan false untuk role PEGAWAI', () => {
    expect(isKepala(makeSession('PEGAWAI'))).toBe(false);
  });

  it('mengembalikan false bila session null', () => {
    expect(isKepala(null)).toBe(false);
  });

  it('mengembalikan false bila session undefined', () => {
    expect(isKepala(undefined)).toBe(false);
  });

  it('mengembalikan false bila user.pegawai null', () => {
    expect(isKepala({ user: { pegawai: null } })).toBe(false);
  });

  it('mengembalikan false bila user null', () => {
    expect(isKepala({ user: null })).toBe(false);
  });
});

// ─── isKepalaOrUmum ──────────────────────────────────────────────────────────────

describe('isKepalaOrUmum', () => {
  it('mengembalikan true untuk role KEPALA', () => {
    expect(isKepalaOrUmum(makeSession('KEPALA'))).toBe(true);
  });

  it('mengembalikan true untuk role UMUM', () => {
    expect(isKepalaOrUmum(makeSession('UMUM'))).toBe(true);
  });

  it('mengembalikan false untuk role ATASAN', () => {
    expect(isKepalaOrUmum(makeSession('ATASAN'))).toBe(false);
  });

  it('mengembalikan false untuk role PEGAWAI', () => {
    expect(isKepalaOrUmum(makeSession('PEGAWAI'))).toBe(false);
  });

  it('mengembalikan false bila session null', () => {
    expect(isKepalaOrUmum(null)).toBe(false);
  });

  it('mengembalikan false bila pegawai undefined', () => {
    expect(isKepalaOrUmum({ user: {} })).toBe(false);
  });
});

// ─── canAccessIKU ─────────────────────────────────────────────────────────────

describe('canAccessIKU', () => {
  it('mengembalikan true untuk role KEPALA', () => {
    expect(canAccessIKU(makeSession('KEPALA'))).toBe(true);
  });

  it('mengembalikan true untuk role UMUM', () => {
    expect(canAccessIKU(makeSession('UMUM'))).toBe(true);
  });

  it('role lama ATASAN tidak lagi memberi akses (ketua tim dicek lewat keanggotaan)', () => {
    expect(canAccessIKU(makeSession('ATASAN'))).toBe(false);
  });

  it('mengembalikan false untuk role PEGAWAI', () => {
    expect(canAccessIKU(makeSession('PEGAWAI'))).toBe(false);
  });

  it('mengembalikan false bila role undefined', () => {
    expect(canAccessIKU({ user: { pegawai: {} } })).toBe(false);
  });

  it('mengembalikan false bila session null', () => {
    expect(canAccessIKU(null)).toBe(false);
  });
});

// ─── canAccessPegawai ─────────────────────────────────────────────────────────

describe('canAccessPegawai', () => {
  it('mengembalikan true untuk role KEPALA', () => {
    expect(canAccessPegawai(makeSession('KEPALA'))).toBe(true);
  });

  it('mengembalikan true untuk role UMUM', () => {
    expect(canAccessPegawai(makeSession('UMUM'))).toBe(true);
  });

  it('role lama ATASAN tidak lagi memberi akses (ketua tim dicek lewat keanggotaan)', () => {
    expect(canAccessPegawai(makeSession('ATASAN'))).toBe(false);
  });

  it('mengembalikan false untuk role PEGAWAI', () => {
    expect(canAccessPegawai(makeSession('PEGAWAI'))).toBe(false);
  });

  it('mengembalikan false bila role undefined', () => {
    expect(canAccessPegawai({ user: { pegawai: {} } })).toBe(false);
  });

  it('mengembalikan false bila session null', () => {
    expect(canAccessPegawai(null)).toBe(false);
  });
});

// ─── getScopedTimFilters ──────────────────────────────────────────────────────

describe('getScopedTimFilters', () => {
  // KEPALA dan UMUM melihat semua tim tanpa filter
  it('mengembalikan {} untuk role KEPALA', () => {
    expect(getScopedTimFilters(makeSession('KEPALA'))).toEqual({});
  });

  it('mengembalikan {} untuk role UMUM', () => {
    expect(getScopedTimFilters(makeSession('UMUM'))).toEqual({});
  });

  // Role lama ATASAN tidak lagi memberi scope unit: diperlakukan seperti pegawai biasa
  it('memperlakukan role lama ATASAN seperti pegawai (filter anggota tim)', () => {
    const session = { user: { pegawai: { role: 'ATASAN', id: 'pegawai-lama', unitKerja: { id: 'unit-kerja-abc' } } } };
    expect(getScopedTimFilters(session)).toEqual({ anggotaPegawaiId: 'pegawai-lama' });
  });

  // PEGAWAI: filter berdasarkan anggotaPegawaiId
  it('mengembalikan { anggotaPegawaiId } untuk PEGAWAI yang punya id', () => {
    const session = makePegawaiSession('pegawai-xyz');
    expect(getScopedTimFilters(session)).toEqual({ anggotaPegawaiId: 'pegawai-xyz' });
  });

  it('mengembalikan sentinel __no_pegawai__ untuk PEGAWAI tanpa id (null)', () => {
    const session = makePegawaiSession(null);
    expect(getScopedTimFilters(session)).toEqual({ anggotaPegawaiId: '__no_pegawai__' });
  });

  it('mengembalikan sentinel __no_pegawai__ untuk PEGAWAI dengan id string kosong', () => {
    const session = makePegawaiSession('');
    expect(getScopedTimFilters(session)).toEqual({ anggotaPegawaiId: '__no_pegawai__' });
  });

  // Session null/undefined → fallback ke branch PEGAWAI (sentinel)
  it('mengembalikan sentinel __no_pegawai__ bila session null', () => {
    expect(getScopedTimFilters(null)).toEqual({ anggotaPegawaiId: '__no_pegawai__' });
  });

  it('mengembalikan sentinel __no_pegawai__ bila session undefined', () => {
    expect(getScopedTimFilters(undefined)).toEqual({ anggotaPegawaiId: '__no_pegawai__' });
  });
});

// ─── Super Admin (ADR 0013) ───────────────────────────────────────────────────

describe('Super Admin', () => {
  it('memegang hak Kepala dan Bagian Umum, bukan Auditor', () => {
    const session = makeSession('SUPER_ADMIN');
    for (const check of [isKepala, isKepalaOrUmum, canAccessIKU, canAccessPegawai]) expect(check(session)).toBe(true);
    expect(getScopedTimFilters(session)).toEqual({});
    expect(isAuditor(session)).toBe(false);
  });

  it('akun dan role Super Admin hanya dikelola Super Admin', () => {
    for (const role of ['KEPALA', 'UMUM', 'PEGAWAI']) {
      expect(() => assertCanManageRoles(makeSession(role), 'SUPER_ADMIN')).toThrow('Hanya Super Admin');
      expect(() => assertCanManageRoles(makeSession(role), 'PEGAWAI', 'SUPER_ADMIN')).toThrow('Hanya Super Admin');
      expect(() => assertCanManageRoles(makeSession(role), 'PEGAWAI', undefined)).not.toThrow();
    }
    expect(() => assertCanManageRoles(null, 'SUPER_ADMIN')).toThrow('Hanya Super Admin');
    expect(() => assertCanManageRoles(makeSession('SUPER_ADMIN'), 'SUPER_ADMIN', 'PEGAWAI')).not.toThrow();
  });
});
