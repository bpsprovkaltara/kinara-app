/**
 * Unit test: role-policy.ts
 *
 * Menguji setiap fungsi pure di src/application/policies/role-policy.ts.
 * Tidak ada database — semua test menggunakan objek session literal sederhana.
 */

import { describe, expect, it } from 'bun:test';
import {
  isPPK,
  isAdminOrHR,
  canAccessIKU,
  canAccessPegawai,
  getScopedTimFilters,
} from '@/application/policies/role-policy';

// ─── Helper factory ────────────────────────────────────────────────────────────

/** Buat session minimal dengan role tertentu. */
function makeSession(role: string) {
  return { user: { pegawai: { role } } };
}

/** Buat session ATASAN dengan unitKerja. */
function makeAtasanSession(unitKerjaId?: string) {
  return {
    user: {
      pegawai: {
        role: 'ATASAN',
        unitKerja: unitKerjaId !== undefined ? { id: unitKerjaId } : undefined,
      },
    },
  };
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

// ─── isPPK ────────────────────────────────────────────────────────────────────

describe('isPPK', () => {
  it('mengembalikan true untuk role PPK', () => {
    expect(isPPK(makeSession('PPK'))).toBe(true);
  });

  it('mengembalikan false untuk role ADMIN_HR', () => {
    expect(isPPK(makeSession('ADMIN_HR'))).toBe(false);
  });

  it('mengembalikan false untuk role ATASAN', () => {
    expect(isPPK(makeSession('ATASAN'))).toBe(false);
  });

  it('mengembalikan false untuk role PEGAWAI', () => {
    expect(isPPK(makeSession('PEGAWAI'))).toBe(false);
  });

  it('mengembalikan false bila session null', () => {
    expect(isPPK(null)).toBe(false);
  });

  it('mengembalikan false bila session undefined', () => {
    expect(isPPK(undefined)).toBe(false);
  });

  it('mengembalikan false bila user.pegawai null', () => {
    expect(isPPK({ user: { pegawai: null } })).toBe(false);
  });

  it('mengembalikan false bila user null', () => {
    expect(isPPK({ user: null })).toBe(false);
  });
});

// ─── isAdminOrHR ──────────────────────────────────────────────────────────────

describe('isAdminOrHR', () => {
  it('mengembalikan true untuk role PPK', () => {
    expect(isAdminOrHR(makeSession('PPK'))).toBe(true);
  });

  it('mengembalikan true untuk role ADMIN_HR', () => {
    expect(isAdminOrHR(makeSession('ADMIN_HR'))).toBe(true);
  });

  it('mengembalikan false untuk role ATASAN', () => {
    expect(isAdminOrHR(makeSession('ATASAN'))).toBe(false);
  });

  it('mengembalikan false untuk role PEGAWAI', () => {
    expect(isAdminOrHR(makeSession('PEGAWAI'))).toBe(false);
  });

  it('mengembalikan false bila session null', () => {
    expect(isAdminOrHR(null)).toBe(false);
  });

  it('mengembalikan false bila pegawai undefined', () => {
    expect(isAdminOrHR({ user: {} })).toBe(false);
  });
});

// ─── canAccessIKU ─────────────────────────────────────────────────────────────

describe('canAccessIKU', () => {
  it('mengembalikan true untuk role PPK', () => {
    expect(canAccessIKU(makeSession('PPK'))).toBe(true);
  });

  it('mengembalikan true untuk role ADMIN_HR', () => {
    expect(canAccessIKU(makeSession('ADMIN_HR'))).toBe(true);
  });

  it('mengembalikan true untuk role ATASAN', () => {
    expect(canAccessIKU(makeSession('ATASAN'))).toBe(true);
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
  it('mengembalikan true untuk role PPK', () => {
    expect(canAccessPegawai(makeSession('PPK'))).toBe(true);
  });

  it('mengembalikan true untuk role ADMIN_HR', () => {
    expect(canAccessPegawai(makeSession('ADMIN_HR'))).toBe(true);
  });

  it('mengembalikan true untuk role ATASAN', () => {
    expect(canAccessPegawai(makeSession('ATASAN'))).toBe(true);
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
  // PPK dan ADMIN_HR melihat semua tim tanpa filter
  it('mengembalikan {} untuk role PPK', () => {
    expect(getScopedTimFilters(makeSession('PPK'))).toEqual({});
  });

  it('mengembalikan {} untuk role ADMIN_HR', () => {
    expect(getScopedTimFilters(makeSession('ADMIN_HR'))).toEqual({});
  });

  // ATASAN: filter berdasarkan unitKerjaId
  it('mengembalikan { unitKerjaId } untuk ATASAN yang punya unitKerja.id', () => {
    const session = makeAtasanSession('unit-kerja-abc');
    expect(getScopedTimFilters(session)).toEqual({ unitKerjaId: 'unit-kerja-abc' });
  });

  it('mengembalikan sentinel __no_unit_kerja__ untuk ATASAN tanpa unitKerja.id', () => {
    // ATASAN tanpa unitKerja sama sekali
    const session = makeAtasanSession(undefined);
    expect(getScopedTimFilters(session)).toEqual({ unitKerjaId: '__no_unit_kerja__' });
  });

  it('mengembalikan sentinel __no_unit_kerja__ untuk ATASAN dengan unitKerja.id null', () => {
    const session = {
      user: {
        pegawai: {
          role: 'ATASAN',
          unitKerja: { id: null },
        },
      },
    };
    expect(getScopedTimFilters(session)).toEqual({ unitKerjaId: '__no_unit_kerja__' });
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
