import { describe, expect, it } from 'bun:test';
import {
  AktivitasListQuerySchema,
  StatusTautanEnum,
  bulkCreateAktivitasSchema,
  bulkDelegasiSchema,
  createAktivitasSchema,
  updateAktivitasSchema,
} from '@/shared/validations/aktivitas.validation';
import { STATUS_TAUTAN } from '@/core/services/aktivitas-status-tautan';

const RK = '11111111-1111-4111-8111-111111111111';
const KEG = '22222222-2222-4222-8222-222222222222';
const SIK = '33333333-3333-4333-8333-333333333333';
const PEG = '44444444-4444-4444-8444-444444444444';

describe('createAktivitasSchema (M2)', () => {
  it('menerima aktivitas tanpa RK (catatan)', () => {
    const r = createAktivitasSchema.safeParse({ name: 'Catatan' });
    expect(r.success).toBe(true);
  });

  it('menerima pegawaiId opsional', () => {
    expect(createAktivitasSchema.safeParse({ name: 'Catatan', pegawaiId: PEG }).success).toBe(true);
    expect(createAktivitasSchema.safeParse({ name: 'Catatan', pegawaiId: 'bukan-uuid' }).success).toBe(false);
  });

  it('menolak kegiatanId atau siklusId tanpa RK', () => {
    const keg = createAktivitasSchema.safeParse({ name: 'Catatan', kegiatanId: KEG });
    const sik = createAktivitasSchema.safeParse({ name: 'Catatan', siklusId: SIK });
    expect(keg.success).toBe(false);
    expect(sik.success).toBe(false);
    expect(JSON.stringify(keg.error?.format())).toContain('tidak boleh memiliki Kegiatan');
    expect(JSON.stringify(sik.error?.format())).toContain('tidak boleh masuk siklus');
  });

  it('format kode mengikuti keadaan tautan', () => {
    expect(createAktivitasSchema.safeParse({ name: 'C', code: 'CTT-0001' }).success).toBe(true);
    expect(createAktivitasSchema.safeParse({ name: 'C', code: 'AKT-01' }).success).toBe(false);
    expect(createAktivitasSchema.safeParse({ name: 'T', rkAnggotaId: RK, code: 'AKT-01' }).success).toBe(true);
    expect(createAktivitasSchema.safeParse({ name: 'T', rkAnggotaId: RK, code: 'CTT-0001' }).success).toBe(false);
  });

  it('kontrak tertaut lama tetap valid (regresi)', () => {
    expect(createAktivitasSchema.safeParse({ name: 'T', rkAnggotaId: RK, kegiatanId: KEG, siklusId: SIK }).success).toBe(true);
    expect(createAktivitasSchema.safeParse({ name: 'T', rkAnggotaId: 'bukan-uuid' }).success).toBe(false);
  });

  it('delegasi tetap hanya menerima kode AKT-', () => {
    const r = bulkDelegasiSchema.safeParse({ tasks: [{ rkAnggotaId: RK, name: 'D', code: 'CTT-0001' }] });
    expect(r.success).toBe(false);
  });

  it('bulk tetap mewajibkan RK dan hanya kode AKT-', () => {
    expect(bulkCreateAktivitasSchema.safeParse({ tasks: [{ name: 'B' }] }).success).toBe(false);
    expect(bulkCreateAktivitasSchema.safeParse({ tasks: [{ name: 'B', rkAnggotaId: RK, code: 'CTT-0001' }] }).success).toBe(false);
    expect(bulkCreateAktivitasSchema.safeParse({ tasks: [{ name: 'B', rkAnggotaId: RK, code: 'AKT-01' }] }).success).toBe(true);
  });

  it('delegasi tetap mewajibkan tujuan (RK atau pegawai)', () => {
    expect(bulkDelegasiSchema.safeParse({ tasks: [{ name: 'D' }] }).success).toBe(false);
  });
});

describe('updateAktivitasSchema (M2)', () => {
  it('menerima kode CTT- dan membuang rkAnggotaId/pegawaiId dari body', () => {
    const r = updateAktivitasSchema.safeParse({ code: 'CTT-0002', rkAnggotaId: RK, pegawaiId: PEG });
    expect(r.success).toBe(true);
    expect(r.success && 'rkAnggotaId' in r.data).toBe(false);
    expect(r.success && 'pegawaiId' in r.data).toBe(false);
  });

  it('menolak format kode tidak dikenal', () => {
    expect(updateAktivitasSchema.safeParse({ code: 'XYZ-1' }).success).toBe(false);
  });
});

describe('AktivitasListQuerySchema.statusTautan', () => {
  it('enum sinkron dengan core', () => {
    expect(StatusTautanEnum.options).toEqual([...STATUS_TAUTAN]);
  });

  it('mengurai daftar dipisah koma', () => {
    const r = AktivitasListQuerySchema.parse({ statusTautan: 'BELUM_TERTAUT, PERLU_TAUTAN_ULANG' });
    expect(r.statusTautan).toEqual(['BELUM_TERTAUT', 'PERLU_TAUTAN_ULANG']);
  });

  it('undefined bila tidak dikirim (default ditentukan repository)', () => {
    expect(AktivitasListQuerySchema.parse({}).statusTautan).toBeUndefined();
  });

  it('menolak nilai tidak dikenal atau daftar kosong', () => {
    expect(AktivitasListQuerySchema.safeParse({ statusTautan: 'SEMUA' }).success).toBe(false);
    expect(AktivitasListQuerySchema.safeParse({ statusTautan: ',' }).success).toBe(false);
  });
});
