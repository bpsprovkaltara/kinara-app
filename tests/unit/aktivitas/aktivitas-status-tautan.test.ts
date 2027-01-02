import { describe, expect, it } from 'bun:test';
import {
  DEFAULT_LIST_STATUS_TAUTAN,
  PESAN_BELUM_TERTAUT,
  PESAN_PERLU_TAUTAN_ULANG,
  requireRkAktif,
  resolveStatusTautan,
} from '@/core/services/aktivitas-status-tautan';
import { Aktivitas } from '@/core/entities/Aktivitas';

const now = new Date('2026-06-05T00:00:00.000Z');

function makeAktivitas(overrides: Partial<ConstructorParameters<typeof Aktivitas>[0]> = {}) {
  return new Aktivitas({
    id: 'akt-1',
    rkAnggotaId: 'rk-1',
    code: 'AKT-01',
    name: 'Aktivitas',
    status: 'TODO',
    sortOrder: 1,
    createdAt: now,
    updatedAt: now,
    rkAnggota: { id: 'rk-1', code: 'RKA-1', name: 'RK', deletedAt: null, anggota: [] },
    ...overrides,
  });
}

describe('resolveStatusTautan', () => {
  it('BELUM_TERTAUT bila rkAnggotaId kosong', () => {
    expect(resolveStatusTautan({ rkAnggotaId: null, rkAnggotaDeletedAt: null, tertautRkSkp: false })).toBe('BELUM_TERTAUT');
    expect(resolveStatusTautan({ rkAnggotaId: undefined, rkAnggotaDeletedAt: undefined, tertautRkSkp: false })).toBe('BELUM_TERTAUT');
  });

  it('PERLU_TAUTAN_ULANG bila RK sudah di-soft-delete (Date atau string JSON)', () => {
    expect(resolveStatusTautan({ rkAnggotaId: 'rk-1', rkAnggotaDeletedAt: now, tertautRkSkp: false })).toBe('PERLU_TAUTAN_ULANG');
    expect(resolveStatusTautan({ rkAnggotaId: 'rk-1', rkAnggotaDeletedAt: now.toISOString(), tertautRkSkp: false })).toBe('PERLU_TAUTAN_ULANG');
  });

  it('TERTAUT bila RK aktif', () => {
    expect(resolveStatusTautan({ rkAnggotaId: 'rk-1', rkAnggotaDeletedAt: null, tertautRkSkp: false })).toBe('TERTAUT');
    expect(resolveStatusTautan({ rkAnggotaId: null, rkAnggotaDeletedAt: null, tertautRkSkp: true })).toBe('TERTAUT_RK_SKP');
  });

  it('default list mempertahankan perilaku lama (tanpa BELUM_TERTAUT)', () => {
    expect([...DEFAULT_LIST_STATUS_TAUTAN]).toEqual(['TERTAUT', 'PERLU_TAUTAN_ULANG']);
  });
});

describe('requireRkAktif', () => {
  it('meloloskan aktivitas tertaut ke RK aktif dan mengembalikan rkAnggotaId', () => {
    expect(requireRkAktif({ rkAnggotaId: 'rk-1', statusTautan: 'TERTAUT' })).toEqual({ error: null, rkAnggotaId: 'rk-1' });
  });

  it('menolak aktivitas belum tertaut dengan pesan tepat', () => {
    const r = requireRkAktif({ rkAnggotaId: null, statusTautan: 'BELUM_TERTAUT' });
    expect(r.error?.code).toBe('VALIDATION_ERROR');
    expect(r.error?.message).toBe(PESAN_BELUM_TERTAUT);
  });

  it('menolak aktivitas dengan RK diarsipkan dengan pesan tepat', () => {
    const r = requireRkAktif({ rkAnggotaId: 'rk-1', statusTautan: 'PERLU_TAUTAN_ULANG' });
    expect(r.error?.message).toBe(PESAN_PERLU_TAUTAN_ULANG);
  });
});

describe('Aktivitas entity link state', () => {
  it('menurunkan statusTautan dan pegawaiId', () => {
    expect(makeAktivitas().statusTautan).toBe('TERTAUT');
    expect(makeAktivitas().pegawaiId).toBeNull();

    const unlinked = makeAktivitas({ rkAnggotaId: null, rkAnggota: undefined, pegawaiId: 'peg-1', code: 'CTT-0001' });
    expect(unlinked.statusTautan).toBe('BELUM_TERTAUT');
    expect(unlinked.pegawaiId).toBe('peg-1');

    const archived = makeAktivitas({
      rkAnggota: { id: 'rk-1', code: 'RKA-1', name: 'RK', deletedAt: now, anggota: [] },
    });
    expect(archived.statusTautan).toBe('PERLU_TAUTAN_ULANG');
  });

  it('toJSON memuat pegawaiId', () => {
    expect(makeAktivitas({ rkAnggotaId: null, rkAnggota: undefined, pegawaiId: 'peg-1' }).toJSON().pegawaiId).toBe('peg-1');
  });
});
