import { describe, expect, it, vi } from 'bun:test';
import { AktivitasLampiran } from '@/core/entities/AktivitasLampiran';
import { alasanTolakHapusBukti } from '@/core/services/hapus-bukti-dukung';
import { DeleteAktivitasLampiranUseCase } from '@/core/use-cases/aktivitas-lampiran/DeleteAktivitasLampiran';

const bukti = (status: string, uploadedById: string | null = 'pengunggah') => new AktivitasLampiran({
  id: 'l1', aktivitasId: 'a1', jenis: 'FOTO', judul: 'Foto', filePath: 'p/a.png', storage: 'LOCAL',
  status, uploadedById, createdAt: new Date(), updatedAt: new Date(),
});
const pengunggah = { pegawaiId: 'pengunggah', isAnggota: true };
const rekan = { pegawaiId: 'rekan', isAnggota: true };
const ketua = { pegawaiId: 'ketua', isAnggota: false };

describe('alasanTolakHapusBukti', () => {
  it.each([
    ['PENDING', pengunggah, null],
    ['PENDING', rekan, 'AUTHORIZATION_ERROR'],
    ['PENDING', ketua, 'AUTHORIZATION_ERROR'],
    ['REJECTED', pengunggah, null],
    ['REJECTED', rekan, null],
    ['REJECTED', ketua, 'AUTHORIZATION_ERROR'],
    ['APPROVED', pengunggah, 'CONFLICT'],
  ] as const)('%s oleh %o → %p', (status, pelaku, code) => {
    expect(alasanTolakHapusBukti(bukti(status), 'REVISI', pelaku)?.code ?? null).toBe(code);
  });

  it.each(['REVIEW', 'REVIEWED', 'DONE'])('mengunci bukti saat aktivitas %s', (status) => {
    expect(alasanTolakHapusBukti(bukti('REJECTED'), status, pengunggah)?.code).toBe('CONFLICT');
  });

  it('bukti tanpa pengunggah tercatat tidak dianggap milik siapa pun', () => {
    expect(alasanTolakHapusBukti(bukti('PENDING', null), 'IN_PROGRESS', pengunggah)?.code).toBe('AUTHORIZATION_ERROR');
  });
});

describe('DeleteAktivitasLampiranUseCase', () => {
  function setup(softDeleted = true) {
    const remove = vi.fn().mockResolvedValue(undefined);
    const softDeleteUnchanged = vi.fn().mockResolvedValue(softDeleted);
    const useCase = new DeleteAktivitasLampiranUseCase(
      { findById: vi.fn().mockResolvedValue({ status: 'REVISI' }) } as never,
      { findById: vi.fn().mockResolvedValue(bukti('REJECTED')), softDeleteUnchanged } as never,
      { remove },
    );
    return { useCase, remove, softDeleteUnchanged };
  }

  it('tidak menyentuh berkas bila bukti berubah di tengah jalan', async () => {
    const { useCase, remove } = setup(false);
    expect(await useCase.execute('a1', 'l1', pengunggah)).toMatchObject({ ok: false, error: { code: 'CONFLICT' } });
    expect(remove).not.toHaveBeenCalled();
  });

  it('menjawab tidak ditemukan untuk bukti milik aktivitas lain', async () => {
    const { useCase, softDeleteUnchanged } = setup();
    expect(await useCase.execute('a2', 'l1', pengunggah)).toMatchObject({ ok: false, error: { code: 'NOT_FOUND' } });
    expect(softDeleteUnchanged).not.toHaveBeenCalled();
  });

  it('tetap berhasil dan melaporkan berkas yang tertinggal', async () => {
    const { useCase, remove } = setup();
    remove.mockRejectedValue(new Error('Drive putus'));
    expect(await useCase.execute('a1', 'l1', pengunggah)).toMatchObject({ ok: true, value: { fileLeftBehind: true } });
  });
});
