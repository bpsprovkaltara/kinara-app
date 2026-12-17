import { describe, expect, it } from 'bun:test';
import {
  bulkCreateAktivitasSchema,
  createAktivitasSchema,
  delegasiAktivitasItemSchema,
  updateAktivitasSchema,
} from '@/shared/validations/aktivitas.validation';

const RKA = '11111111-1111-4111-8111-111111111111';

describe('normalisasi string kosong pada skema aktivitas', () => {
  it('create: code dan buktiUrl kosong menjadi undefined', () => {
    const parsed = createAktivitasSchema.parse({ rkAnggotaId: RKA, name: 'Tugas', code: '', buktiUrl: '' });
    expect(parsed.code).toBeUndefined();
    expect(parsed.buktiUrl).toBeUndefined();
  });

  it('create: buktiUrl bukan URL ditolak', () => {
    expect(createAktivitasSchema.safeParse({ rkAnggotaId: RKA, name: 'Tugas', buktiUrl: 'bukan-url' }).success).toBe(false);
  });

  it('bulk dan delegasi: code kosong menjadi undefined, code non-AKT ditolak', () => {
    expect(bulkCreateAktivitasSchema.parse({ tasks: [{ rkAnggotaId: RKA, name: 'T', code: '' }] }).tasks[0].code).toBeUndefined();
    expect(bulkCreateAktivitasSchema.safeParse({ tasks: [{ rkAnggotaId: RKA, name: 'T', code: 'CTT-0001' }] }).success).toBe(false);
    expect(delegasiAktivitasItemSchema.parse({ rkAnggotaId: RKA, name: 'T', code: '' }).code).toBeUndefined();
  });

  it('update: jumlahTarget kosong/undefined → undefined, null tetap null, string → number', () => {
    expect(updateAktivitasSchema.parse({ jumlahTarget: '' }).jumlahTarget).toBeUndefined();
    expect(updateAktivitasSchema.parse({}).jumlahTarget).toBeUndefined();
    expect(updateAktivitasSchema.parse({ jumlahTarget: null }).jumlahTarget).toBeNull();
    expect(updateAktivitasSchema.parse({ jumlahTarget: '3' }).jumlahTarget).toBe(3);
    expect(updateAktivitasSchema.safeParse({ jumlahTarget: '-1' }).success).toBe(false);
  });

  it('update: tanggal kosong atau null menjadi null, tanggal terisi dipertahankan', () => {
    expect(updateAktivitasSchema.parse({ startDate: '', dueDate: null, completedAt: '' })).toMatchObject({ startDate: null, dueDate: null, completedAt: null });
    expect(updateAktivitasSchema.parse({ startDate: '2026-11-01', dueDate: '2026-11-02', completedAt: '2026-11-03' }))
      .toMatchObject({ startDate: '2026-11-01', dueDate: '2026-11-02', completedAt: '2026-11-03' });
  });

  it('update: buktiUrl kosong menjadi undefined, URL valid dipertahankan', () => {
    expect(updateAktivitasSchema.parse({ buktiUrl: '' }).buktiUrl).toBeUndefined();
    expect(updateAktivitasSchema.parse({ buktiUrl: 'https://bps.go.id/a' }).buktiUrl).toBe('https://bps.go.id/a');
  });
});
