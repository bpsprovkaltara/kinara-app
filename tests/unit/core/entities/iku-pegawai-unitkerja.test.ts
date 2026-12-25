import { describe, expect, it } from 'bun:test';
import { IKU, type IKUProps } from '@/core/entities/IKU';
import { Pegawai, type PegawaiProps } from '@/core/entities/Pegawai';
import { UnitKerja, type UnitKerjaProps } from '@/core/entities/UnitKerja';
import { ConflictError } from '@/core/errors/domain-error';

const now = new Date('2026-01-01');

describe('IKU', () => {
  const iku = (o: Partial<IKUProps> = {}) =>
    new IKU({ id: 'i', periodeId: 'p', code: 'IKU-01', name: 'IKU', target: 80, sortOrder: 1, createdAt: now, updatedAt: now, ...o });
  const anak = (status: IKUProps['statusPenurunan']) => iku({ indukIkuId: 'induk', statusPenurunan: status, targetUsulan: status === 'USULAN_REVISI' ? 60 : undefined });

  it('validasi kode, nama, dan rentang target', () => {
    expect(() => iku({ code: ' ' })).toThrow('IKU code is required');
    expect(() => iku({ name: '' })).toThrow('IKU name is required');
    expect(() => iku({ target: 101 })).toThrow('IKU target must be between 0 and 100');
    expect(() => iku({ target: -1 })).toThrow('IKU target must be between 0 and 100');
  });

  it('membedakan IKU induk dan anak', () => {
    expect(iku().isInduk()).toBe(true);
    expect(anak('DITUGASKAN').isInduk()).toBe(false);
    expect(anak('DITUGASKAN').isDitugaskan()).toBe(true);
    expect(anak('DITERIMA').isDitugaskan()).toBe(false);
  });

  it('terima hanya dari DITUGASKAN atau DITOLAK', () => {
    expect(anak('DITUGASKAN').terima().statusPenurunan).toBe('DITERIMA');
    expect(anak('DITOLAK').terima().statusPenurunan).toBe('DITERIMA');
    expect(() => anak('DITERIMA').terima()).toThrow('Tidak dapat terima dari status DITERIMA');
    expect(() => iku().terima()).toThrow('IKU induk tidak dapat diterima');
  });

  it('ajukan revisi dari DITUGASKAN/DITERIMA/DITOLAK dengan target 0..100', () => {
    for (const s of ['DITUGASKAN', 'DITERIMA', 'DITOLAK'] as const) {
      expect(anak(s).ajukanRevisi(50)).toMatchObject({ statusPenurunan: 'USULAN_REVISI', targetUsulan: 50 });
    }
    expect(() => anak('DISETUJUI').ajukanRevisi(50)).toThrow('Tidak dapat ajukan revisi dari status DISETUJUI');
    expect(() => anak('DITERIMA').ajukanRevisi(120)).toThrow('Target usulan harus antara 0 dan 100');
    expect(() => iku().ajukanRevisi(50)).toThrow('IKU induk tidak dapat mengajukan revisi');
  });

  it('setujui mengganti target; tolak mempertahankan target; keduanya hanya dari USULAN_REVISI', () => {
    const setuju = anak('USULAN_REVISI').setujuiRevisi('kepala-1');
    expect(setuju).toMatchObject({ target: 60, targetUsulan: undefined, statusPenurunan: 'DISETUJUI', approvedById: 'kepala-1' });
    expect(setuju.approvedAt).toBeInstanceOf(Date);
    const tolak = anak('USULAN_REVISI').tolakRevisi();
    expect(tolak).toMatchObject({ target: 80, targetUsulan: undefined, statusPenurunan: 'DITOLAK' });
    expect(() => anak('DITERIMA').setujuiRevisi('x')).toThrow('Hanya usulan revisi yang dapat disetujui');
    expect(() => anak('DITERIMA').tolakRevisi()).toThrow('Hanya usulan revisi yang dapat ditolak');
    expect(() => iku({ indukIkuId: 'induk', statusPenurunan: 'USULAN_REVISI' }).setujuiRevisi('x')).toThrow('targetUsulan tidak ada');
  });

  it('guard status penurunan melempar ConflictError agar boundary HTTP membalas 409', () => {
    expect(() => anak('DITERIMA').terima()).toThrow(ConflictError);
    expect(() => anak('DISETUJUI').ajukanRevisi(50)).toThrow(ConflictError);
    expect(() => anak('DITERIMA').setujuiRevisi('x')).toThrow(ConflictError);
    expect(() => anak('DITERIMA').tolakRevisi()).toThrow(ConflictError);
  });

  it('update, soft delete, restore, dan toJSON', () => {
    const base = iku({ tim: { id: 't', name: 'Tim' }, _count: { rkKetua: 2 } });
    expect(base.update({ name: 'Baru' }).name).toBe('Baru');
    const deleted = base.softDelete();
    expect(deleted.isDeleted).toBe(true);
    expect(() => deleted.softDelete()).toThrow('IKU is already deleted');
    expect(deleted.restore().isDeleted).toBe(false);
    expect(() => base.restore()).toThrow('IKU is not deleted');
    expect(base.toJSON()).toMatchObject({ tim: { id: 't', name: 'Tim' }, _count: { rkKetua: 2 } });
  });
});

describe('Pegawai', () => {
  const props = (o: Partial<PegawaiProps> = {}): PegawaiProps => ({
    id: 'pg', userId: 'u', unitKerjaId: 'uk', role: 'PEGAWAI', nip: '199001012020121001', nipBps: '340012345',
    namaLengkap: 'Pegawai Uji', email: 'pegawai@bps.go.id', nomorHp: '0811', jabatan: 'Statistisi', jenisJabatan: 'FUNGSIONAL',
    golongan: 'III/a', eselon: 'IV', atasanId: 'at', tanggalMasuk: now, status: 'AKTIF', foto: 'https://x/y.png',
    createdAt: now, updatedAt: now, unitKerja: { id: 'uk', name: 'Unit', code: 'U' },
    user: { id: 'u', email: 'pegawai@bps.go.id', name: 'Pegawai' }, atasan: { id: 'at', namaLengkap: 'Atasan', jabatan: 'Kepala' }, ...o,
  });

  it('validasi NIP, NIP BPS, nama, email, dan jabatan', () => {
    expect(() => new Pegawai(props({ nip: '' }))).toThrow('NIP is required');
    expect(() => new Pegawai(props({ nip: '123' }))).toThrow('NIP must be 18 digits');
    expect(() => new Pegawai(props({ nipBps: '12' }))).toThrow('NIP BPS must be 9 digits');
    expect(() => new Pegawai(props({ namaLengkap: ' ' }))).toThrow('Nama lengkap is required');
    expect(() => new Pegawai(props({ email: '' }))).toThrow('Email is required');
    expect(() => new Pegawai(props({ email: 'bukan-email' }))).toThrow('Email format is invalid');
    expect(() => new Pegawai(props({ jabatan: '' }))).toThrow('Jabatan is required');
  });

  it('getter memetakan seluruh props termasuk relasi ringkas', () => {
    const p = new Pegawai(props());
    expect([p.id, p.userId, p.unitKerjaId, p.role, p.nip, p.nipBps, p.namaLengkap, p.email, p.nomorHp, p.jabatan, p.jenisJabatan, p.golongan, p.eselon, p.atasanId, p.status, p.foto])
      .toEqual(['pg', 'u', 'uk', 'PEGAWAI', '199001012020121001', '340012345', 'Pegawai Uji', 'pegawai@bps.go.id', '0811', 'Statistisi', 'FUNGSIONAL', 'III/a', 'IV', 'at', 'AKTIF', 'https://x/y.png']);
    expect([p.tanggalMasuk, p.createdAt, p.updatedAt]).toEqual([now, now, now]);
    expect(p.deletedAt).toBeUndefined();
    expect(p.unitKerja?.code).toBe('U');
    expect(p.user?.email).toBe('pegawai@bps.go.id');
    expect(p.atasan?.namaLengkap).toBe('Atasan');
  });

  it('fromRecord melewati validasi untuk data lama; update dan soft delete immutable', () => {
    expect(Pegawai.fromRecord(props({ nip: 'lama' })).nip).toBe('lama');
    const p = new Pegawai(props());
    const updated = p.update({ jabatan: 'Statistisi Ahli Muda' });
    expect(updated.jabatan).toBe('Statistisi Ahli Muda');
    expect(p.jabatan).toBe('Statistisi');
    const deleted = p.softDelete();
    expect(deleted.isDeleted).toBe(true);
    expect(p.isDeleted).toBe(false);
    expect(() => deleted.softDelete()).toThrow('Pegawai is already deleted');
    expect(deleted.toJSON().deletedAt).toBeInstanceOf(Date);
  });
});

describe('UnitKerja', () => {
  const unit = (o: Partial<UnitKerjaProps> = {}) =>
    new UnitKerja({ id: 'uk', name: 'BPS Provinsi', code: '6500', sortOrder: 1, kepalaId: 'k', slug: 'prov', logo: 'l.png', address: 'Jl', phone: '0', email: 'u@bps.go.id', timezone: 'Asia/Makassar', createdAt: now, updatedAt: now, createdById: 'c', jenisSatker: 'PROVINSI', indukId: undefined, ...o });

  it('validasi nama dan kode', () => {
    expect(() => unit({ name: ' ' })).toThrow('Unit Kerja name is required');
    expect(() => unit({ code: '' })).toThrow('Unit Kerja code is required');
  });

  it('getter, isProvinsi, update, soft delete, restore', () => {
    const u = unit();
    expect([u.id, u.name, u.code, u.kepalaId, u.sortOrder, u.slug, u.logo, u.address, u.phone, u.email, u.timezone, u.createdById, u.jenisSatker, u.indukId])
      .toEqual(['uk', 'BPS Provinsi', '6500', 'k', 1, 'prov', 'l.png', 'Jl', '0', 'u@bps.go.id', 'Asia/Makassar', 'c', 'PROVINSI', undefined]);
    expect([u.createdAt, u.updatedAt, u.deletedAt]).toEqual([now, now, undefined]);
    expect(u.isProvinsi()).toBe(true);
    expect(unit({ jenisSatker: 'KABKOTA', indukId: 'uk' }).isProvinsi()).toBe(false);
    expect(u.update({ name: 'BPS Prov Kaltara' }).name).toBe('BPS Prov Kaltara');

    const deleted = u.softDelete();
    expect(deleted.isDeleted).toBe(true);
    expect(() => deleted.softDelete()).toThrow('Unit Kerja is already deleted');
    expect(deleted.restore().isDeleted).toBe(false);
    expect(() => u.restore()).toThrow('Unit Kerja is not deleted');
    expect(u.toJSON()).toMatchObject({ code: '6500' });
  });
});
