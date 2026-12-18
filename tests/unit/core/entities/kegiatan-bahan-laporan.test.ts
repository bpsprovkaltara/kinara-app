import { describe, expect, it } from 'bun:test';
import { Kegiatan, type KegiatanProps } from '@/core/entities/Kegiatan';
import { Bahan, type BahanProps } from '@/core/entities/Bahan';
import { LaporanBulanan, type LaporanBulananProps } from '@/core/entities/LaporanBulanan';

const now = new Date('2026-11-01T00:00:00.000Z');

describe('Kegiatan', () => {
  const base: KegiatanProps = { id: 'k1', proyekId: 'p1', code: 'KEG-01', name: 'Survei', sortOrder: 1, createdAt: now, updatedAt: now };

  it('menolak code atau name kosong', () => {
    expect(() => new Kegiatan({ ...base, code: '  ' })).toThrow('Kegiatan code is required');
    expect(() => new Kegiatan({ ...base, name: '' })).toThrow('Kegiatan name is required');
  });

  it('field opsional null dinormalisasi ke undefined', () => {
    const k = new Kegiatan({ ...base, description: null, lokasi: null, output: null, metode: null, catatan: null, startDate: null, endDate: null, deletedAt: null });
    expect([k.description, k.lokasi, k.output, k.metode, k.catatan, k.startDate, k.endDate, k.deletedAt]).toEqual(Array(8).fill(undefined));
    expect(k.isDeleted).toBe(false);
    expect([k.id, k.proyekId, k.code, k.name, k.sortOrder, k.createdAt, k.updatedAt]).toEqual(['k1', 'p1', 'KEG-01', 'Survei', 1, now, now]);
  });

  it('field terisi diteruskan apa adanya dan toJSON menyalin props', () => {
    const k = new Kegiatan({ ...base, description: 'd', lokasi: 'l', output: 'o', metode: 'm', catatan: 'c', startDate: now, endDate: now, deletedAt: now });
    expect([k.description, k.lokasi, k.output, k.metode, k.catatan, k.startDate, k.endDate, k.deletedAt]).toEqual(['d', 'l', 'o', 'm', 'c', now, now, now]);
    expect(k.isDeleted).toBe(true);
    expect(k.toJSON()).toMatchObject({ id: 'k1', lokasi: 'l' });
  });
});

describe('Bahan', () => {
  const base: BahanProps = { id: 'b1', unitKerjaId: 'u1', judul: 'Panduan', tags: ['a'], scope: 'UNIT', createdAt: now, updatedAt: now };

  it('menolak judul kosong', () => {
    expect(() => new Bahan({ ...base, judul: '   ' })).toThrow('Judul bahan wajib diisi');
  });

  it('field opsional null menjadi undefined, sizeBytes JSON null', () => {
    const b = new Bahan({ ...base, deskripsi: null, url: null, filePath: null, mimeType: null, sizeBytes: null, faviconUrl: null, createdById: null, deletedAt: null });
    expect([b.deskripsi, b.url, b.filePath, b.mimeType, b.sizeBytes, b.faviconUrl, b.createdById, b.deletedAt, b.unitKerja]).toEqual(Array(9).fill(undefined));
    expect([b.id, b.unitKerjaId, b.judul, b.tags, b.scope, b.createdAt, b.updatedAt]).toEqual(['b1', 'u1', 'Panduan', ['a'], 'UNIT', now, now]);
    expect(b.toJSON().sizeBytes).toBeNull();
  });

  it('bigint sizeBytes diserialisasi ke number', () => {
    const unitKerja = { id: 'u1', code: 'U', name: 'Unit' };
    const b = new Bahan({ ...base, deskripsi: 'd', url: 'https://x', filePath: 'f', mimeType: 'application/pdf', sizeBytes: 2048n, faviconUrl: 'i', createdById: 'p1', deletedAt: now, unitKerja });
    expect([b.deskripsi, b.url, b.filePath, b.mimeType, b.sizeBytes, b.faviconUrl, b.createdById, b.deletedAt, b.unitKerja]).toEqual(['d', 'https://x', 'f', 'application/pdf', 2048n, 'i', 'p1', now, unitKerja]);
    expect(b.toJSON().sizeBytes).toBe(2048);
  });
});

describe('LaporanBulanan', () => {
  const base: LaporanBulananProps = {
    id: 'l1', scope: 'TIM', timId: 't1', tahun: 2026, bulan: 10, judul: 'Laporan Oktober', status: 'DRAFT',
    totalAktivitas: 4, aktivitasSelesai: 2, persenPenyelesaian: 50, totalProyek: 1, snapshot: {},
    generatedAt: now, sortOrder: 1, createdAt: now, updatedAt: now,
  };

  it.each([
    [{ timId: null }, 'timId wajib diisi untuk scope TIM'],
    [{ scope: 'PEGAWAI' as const, pegawaiId: null }, 'pegawaiId wajib diisi untuk scope PEGAWAI'],
    [{ bulan: 0 }, 'Bulan harus antara 1 dan 12'],
    [{ bulan: 13 }, 'Bulan harus antara 1 dan 12'],
    [{ judul: ' ' }, 'Judul laporan wajib diisi'],
  ])('validasi %o', (patch, message) => {
    expect(() => new LaporanBulanan({ ...base, ...patch })).toThrow(message);
  });

  it('getter opsional default null; scope PEGAWAI valid dengan pegawaiId', () => {
    const l = new LaporanBulanan({ ...base, scope: 'PEGAWAI', timId: undefined, pegawaiId: 'p1' });
    expect([l.periodeKinerjaId, l.siklusPenugasanId, l.timId, l.generatedById, l.deletedAt, l.tim, l.pegawai, l.periode]).toEqual(Array(8).fill(null));
    expect(l.pegawaiId).toBe('p1');
    expect(l.isDeleted).toBe(false);
    expect(l.toJSON()).toMatchObject({ timId: null, pegawaiId: 'p1', deletedAt: null, generatedAt: now.toISOString() });
  });

  it('getter terisi, update immutable, dan softDelete mengisi deletedAt', () => {
    const rel = { tim: { id: 't1', name: 'Tim' }, pegawai: { id: 'p1', namaLengkap: 'Uji', nip: '1' }, periode: { id: 'pk', name: '2026', year: 2026 } };
    const l = new LaporanBulanan({ ...base, periodeKinerjaId: 'pk', siklusPenugasanId: 's1', pegawaiId: 'p1', generatedById: 'g1', ...rel });
    expect([l.periodeKinerjaId, l.siklusPenugasanId, l.timId, l.pegawaiId, l.generatedById]).toEqual(['pk', 's1', 't1', 'p1', 'g1']);
    expect([l.tim, l.pegawai, l.periode]).toEqual([rel.tim, rel.pegawai, rel.periode]);
    expect([l.id, l.scope, l.tahun, l.bulan, l.judul, l.status, l.totalAktivitas, l.aktivitasSelesai, l.persenPenyelesaian, l.totalProyek, l.snapshot, l.generatedAt, l.sortOrder, l.createdAt, l.updatedAt])
      .toEqual(['l1', 'TIM', 2026, 10, 'Laporan Oktober', 'DRAFT', 4, 2, 50, 1, {}, now, 1, now, now]);
    const updated = l.update({ status: 'FINAL' });
    expect(updated.status).toBe('FINAL');
    expect(l.status).toBe('DRAFT');
    const deleted = l.softDelete();
    expect(deleted.isDeleted).toBe(true);
    expect(deleted.toJSON().deletedAt).toEqual(expect.any(String));
    expect(deleted.toJSON().generatedById).toBe('g1');
  });
});
