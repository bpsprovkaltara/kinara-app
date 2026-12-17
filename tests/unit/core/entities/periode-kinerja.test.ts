import { describe, expect, it } from 'bun:test';
import { JenisPeriode, PeriodeKinerja, PeriodeStatus, type PeriodeKinerjaProps } from '@/core/entities/PeriodeKinerja';

const base = (overrides: Partial<PeriodeKinerjaProps> = {}) =>
  new PeriodeKinerja({
    id: 'p-1',
    name: 'Tahun 2026',
    year: 2026,
    jenis: JenisPeriode.TAHUNAN,
    startDate: new Date('2026-01-01'),
    endDate: new Date('2026-12-31'),
    status: PeriodeStatus.DRAFT,
    isActive: false,
    createdAt: new Date('2026-01-01'),
    updatedAt: new Date('2026-01-01'),
    ...overrides,
  });

describe('PeriodeKinerja', () => {
  it('memvalidasi nama, tahun, jenis, dan urutan tanggal', () => {
    expect(() => base({ name: '  ' })).toThrow('Period name is required');
    expect(() => base({ year: 1999 })).toThrow('Invalid year');
    expect(() => base({ year: 2101 })).toThrow('Invalid year');
    expect(() => base({ jenis: 'MINGGUAN' as JenisPeriode })).toThrow('Invalid jenis periode');
    expect(() => base({ startDate: new Date('2026-12-31'), endDate: new Date('2026-01-01') })).toThrow('Start date must be before end date');
  });

  it('mengekspos props lewat getter dan toJSON', () => {
    const p = base({ createdById: 'u-1' });
    expect([p.id, p.name, p.year, p.jenis, p.status, p.isActive]).toEqual(['p-1', 'Tahun 2026', 2026, 'TAHUNAN', 'DRAFT', false]);
    expect(p.startDate).toEqual(new Date('2026-01-01'));
    expect(p.endDate).toEqual(new Date('2026-12-31'));
    expect(p.createdAt).toEqual(new Date('2026-01-01'));
    expect(p.updatedAt).toEqual(new Date('2026-01-01'));
    expect(p.deletedAt).toBeUndefined();
    expect(p.isDeleted).toBe(false);
    expect(p.toJSON()).toMatchObject({ id: 'p-1', createdById: 'u-1' });
  });

  it('menjalani siklus DRAFT → AKTIF → PENILAIAN → SELESAI → LOCKED secara immutable', () => {
    const draft = base();
    const aktif = draft.activate();
    expect(aktif).not.toBe(draft);
    expect(draft.status).toBe('DRAFT');
    expect(aktif).toMatchObject({ status: 'AKTIF', isActive: true });

    const penilaian = aktif.startAssessment();
    expect(penilaian.status).toBe('PENILAIAN');
    const selesai = penilaian.complete();
    expect(selesai).toMatchObject({ status: 'SELESAI', isActive: false });
    const locked = selesai.lock();
    expect(locked.status).toBe('LOCKED');
    expect(locked.canBeModified()).toBe(false);
    expect(aktif.deactivate().isActive).toBe(false);
  });

  it('menolak transisi yang melompati tahap', () => {
    expect(() => base().startAssessment()).toThrow('Can only start assessment for active periods');
    expect(() => base().complete()).toThrow('Can only complete periods in assessment phase');
    expect(() => base().lock()).toThrow('Can only lock completed periods');
    const locked = base({ status: PeriodeStatus.LOCKED });
    expect(() => locked.activate()).toThrow('Cannot activate a locked period');
    expect(() => locked.update({ name: 'Baru' })).toThrow('Cannot update a locked period');
    expect(() => locked.softDelete()).toThrow('Cannot delete a locked period');
  });

  it('update dan soft delete mengembalikan instance baru', () => {
    const p = base();
    const updated = p.update({ name: 'Tahun 2026 (revisi)' });
    expect(updated.name).toBe('Tahun 2026 (revisi)');
    expect(p.name).toBe('Tahun 2026');

    const deleted = base({ isActive: true }).softDelete();
    expect(deleted.isDeleted).toBe(true);
    expect(deleted.isActive).toBe(false);
    expect(deleted.canBeModified()).toBe(false);
    expect(() => deleted.softDelete()).toThrow('Period is already deleted');
  });

  it('isInPeriod mencakup batas awal dan akhir', () => {
    const p = base();
    expect(p.isInPeriod(new Date('2026-01-01'))).toBe(true);
    expect(p.isInPeriod(new Date('2026-12-31'))).toBe(true);
    expect(p.isInPeriod(new Date('2027-01-01'))).toBe(false);
  });
});
