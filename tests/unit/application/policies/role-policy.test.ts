/**
 * Unit test: role-policy.ts
 *
 * Menguji setiap fungsi pure di src/application/policies/role-policy.ts.
 * Tidak ada database — semua test menggunakan objek session literal sederhana.
 */

import { describe, expect, it } from 'bun:test';
import {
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
  it('mengembalikan true untuk role KEPALA', () => {
    expect(canAccessPegawai(makeSession('KEPALA'))).toBe(true);
  });

  it('mengembalikan true untuk role UMUM', () => {
    expect(canAccessPegawai(makeSession('UMUM'))).toBe(true);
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
  // KEPALA dan UMUM melihat semua tim tanpa filter
  it('mengembalikan {} untuk role KEPALA', () => {
    expect(getScopedTimFilters(makeSession('KEPALA'))).toEqual({});
  });

  it('mengembalikan {} untuk role UMUM', () => {
    expect(getScopedTimFilters(makeSession('UMUM'))).toEqual({});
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
