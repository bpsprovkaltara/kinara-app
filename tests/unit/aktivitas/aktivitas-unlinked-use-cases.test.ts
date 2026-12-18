import { describe, expect, it, vi } from 'bun:test';
import { Aktivitas } from '@/core/entities/Aktivitas';
import type { IAktivitasRepository } from '@/core/repositories/IAktivitasRepository';
import { UpdateAktivitasUseCase } from '@/core/use-cases/aktivitas/UpdateAktivitas';
import { CreateAktivitasUseCase } from '@/core/use-cases/aktivitas/CreateAktivitas';
import { ProposeAktivitasUseCase } from '@/core/use-cases/aktivitas/ProposeAktivitas';
import {
  PESAN_BELUM_TERTAUT,
  PESAN_PERLU_TAUTAN_ULANG,
} from '@/core/services/aktivitas-status-tautan';

const now = new Date('2026-06-05T00:00:00.000Z');

export function makeAktivitas(overrides: Partial<ConstructorParameters<typeof Aktivitas>[0]> = {}) {
  return new Aktivitas({
    id: 'akt-1',
    rkAnggotaId: 'rk-1',
    code: 'AKT-01',
    name: 'Aktivitas',
    status: 'IN_PROGRESS',
    sortOrder: 1,
    createdAt: now,
    updatedAt: now,
    rkAnggota: { id: 'rk-1', code: 'RKA-1', name: 'RK', deletedAt: null, anggota: [] },
    ...overrides,
  });
}

export const unlinked = () =>
  makeAktivitas({ rkAnggotaId: null, rkAnggota: undefined, pegawaiId: 'peg-1', code: 'CTT-0001' });
export const archived = () =>
  makeAktivitas({ rkAnggota: { id: 'rk-1', code: 'RKA-1', name: 'RK', deletedAt: now, anggota: [] } });

export function makeRepo(overrides: Partial<IAktivitasRepository> = {}): IAktivitasRepository {
  return {
    create: vi.fn(async (data) => makeAktivitas({ ...(data as any), code: data.code ?? 'CTT-0001' })),
    findById: vi.fn(async () => makeAktivitas()),
    update: vi.fn(async (_id, data) => makeAktivitas(data as any)),
    codeExists: vi.fn(async () => false),
    unlinkedCodeExists: vi.fn(async () => false),
    generateNextCode: vi.fn(async () => 'AKT-01'),
    generateNextUnlinkedCode: vi.fn(async () => 'CTT-0001'),
    assertKegiatanProyekMatch: vi.fn(async () => true),
    ...overrides,
  } as unknown as IAktivitasRepository;
}

function expectErr(result: { ok: boolean }, message: string) {
  if (result.ok) throw new Error('expected err result');
  const error = (result as unknown as { error: { code: string; message: string } }).error;
  expect(error.message).toBe(message);
  return error;
}

describe('UpdateAktivitas — aktivitas belum tertaut / RK diarsipkan', () => {
  it('menolak mengisi kegiatanId pada aktivitas belum tertaut', async () => {
    const repo = makeRepo({ findById: vi.fn(async () => unlinked()) });
    const result = await new UpdateAktivitasUseCase(repo).execute({ id: 'akt-1', data: { kegiatanId: 'keg-1' } });
    expect(expectErr(result, PESAN_BELUM_TERTAUT).code).toBe('VALIDATION_ERROR');
    expect(repo.update).not.toHaveBeenCalled();
  });

  it('menolak mengisi kegiatanId pada aktivitas dengan RK diarsipkan', async () => {
    const repo = makeRepo({ findById: vi.fn(async () => archived()) });
    const result = await new UpdateAktivitasUseCase(repo).execute({ id: 'akt-1', data: { kegiatanId: 'keg-1' } });
    expectErr(result, PESAN_PERLU_TAUTAN_ULANG);
  });

  it('menolak mengisi siklusId pada aktivitas belum tertaut', async () => {
    const repo = makeRepo({ findById: vi.fn(async () => unlinked()) });
    const result = await new UpdateAktivitasUseCase(repo).execute({ id: 'akt-1', data: { siklusId: 'sik-1' } });
    expectErr(result, PESAN_BELUM_TERTAUT);
  });

  it('menolak status REVIEWED pada aktivitas belum tertaut', async () => {
    const repo = makeRepo({ findById: vi.fn(async () => unlinked()) });
    const result = await new UpdateAktivitasUseCase(repo).execute({ id: 'akt-1', data: { status: 'REVIEWED' } });
    expectErr(result, PESAN_BELUM_TERTAUT);
    expect(repo.update).not.toHaveBeenCalled();
  });

  it('menolak status REVISI pada aktivitas dengan RK diarsipkan', async () => {
    const repo = makeRepo({ findById: vi.fn(async () => archived()) });
    const result = await new UpdateAktivitasUseCase(repo).execute({ id: 'akt-1', data: { status: 'REVISI' } });
    expectErr(result, PESAN_PERLU_TAUTAN_ULANG);
    expect(repo.update).not.toHaveBeenCalled();
  });

  it('tetap mengizinkan status IN_PROGRESS pada aktivitas belum tertaut', async () => {
    const repo = makeRepo({ findById: vi.fn(async () => unlinked()) });
    const result = await new UpdateAktivitasUseCase(repo).execute({ id: 'akt-1', data: { status: 'IN_PROGRESS' } });
    expect(result.ok).toBe(true);
  });

  it('tetap mengizinkan REVIEWED pada aktivitas tertaut (perilaku lama)', async () => {
    const repo = makeRepo();
    const result = await new UpdateAktivitasUseCase(repo).execute({ id: 'akt-1', data: { status: 'REVIEWED' } });
    expect(result.ok).toBe(true);
  });

  it('mengizinkan edit field dasar aktivitas belum tertaut', async () => {
    const repo = makeRepo({ findById: vi.fn(async () => unlinked()) });
    const result = await new UpdateAktivitasUseCase(repo).execute({ id: 'akt-1', data: { name: 'Baru', status: 'BLOCKED' } });
    expect(result.ok).toBe(true);
    expect(repo.update).toHaveBeenCalledWith('akt-1', expect.objectContaining({ name: 'Baru', status: 'BLOCKED' }));
  });

  it('cek duplikat kode aktivitas belum tertaut per pemilik', async () => {
    const repo = makeRepo({
      findById: vi.fn(async () => unlinked()),
      unlinkedCodeExists: vi.fn(async () => true),
    });
    const result = await new UpdateAktivitasUseCase(repo).execute({ id: 'akt-1', data: { code: 'CTT-0002' } });
    expect(expectErr(result, 'Kode aktivitas sudah dipakai').code).toBe('CONFLICT');
    expect(repo.unlinkedCodeExists).toHaveBeenCalledWith('peg-1', 'CTT-0002', 'akt-1');
    expect(repo.codeExists).not.toHaveBeenCalled();
  });

  it('aktivitas tertaut tetap memakai cek kode per RK + Kegiatan', async () => {
    const repo = makeRepo();
    await new UpdateAktivitasUseCase(repo).execute({ id: 'akt-1', data: { code: 'AKT-09' } });
    expect(repo.codeExists).toHaveBeenCalledWith('rk-1', undefined, 'AKT-09', 'akt-1');
    expect(repo.unlinkedCodeExists).not.toHaveBeenCalled();
  });
});

describe('CreateAktivitas — belum tertaut', () => {
  it('membuat catatan milik pegawaiId dengan origin BOTTOM_UP tanpa status usulan', async () => {
    const repo = makeRepo();
    const result = await new CreateAktivitasUseCase(repo).execute({ pegawaiId: 'peg-1', name: 'Catatan harian' });
    expect(result.ok).toBe(true);
    expect(repo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        rkAnggotaId: null,
        pegawaiId: 'peg-1',
        kegiatanId: null,
        siklusId: null,
        origin: 'BOTTOM_UP',
        approvalStatus: null,
      }),
    );
    expect(repo.assertKegiatanProyekMatch).not.toHaveBeenCalled();
  });

  it('menolak tanpa pemilik', async () => {
    const repo = makeRepo();
    const result = await new CreateAktivitasUseCase(repo).execute({ name: 'Catatan' });
    expectErr(result, 'Pemilik aktivitas wajib diisi untuk aktivitas belum tertaut');
    expect(repo.create).not.toHaveBeenCalled();
  });

  it.each([
    ['kegiatanId', { kegiatanId: 'keg-1' }],
    ['siklusId', { siklusId: 'sik-1' }],
  ])('menolak %s pada aktivitas belum tertaut', async (_label, extra) => {
    const repo = makeRepo();
    const result = await new CreateAktivitasUseCase(repo).execute({ pegawaiId: 'peg-1', name: 'Catatan', ...extra });
    expect(expectErr(result, PESAN_BELUM_TERTAUT).code).toBe('VALIDATION_ERROR');
    expect(repo.create).not.toHaveBeenCalled();
  });

  it.each(['DONE', 'REVIEW'])('menolak status awal %s', async (status) => {
    const repo = makeRepo();
    const result = await new CreateAktivitasUseCase(repo).execute({ pegawaiId: 'peg-1', name: 'Catatan', status });
    expect(result.ok).toBe(false);
    expect(repo.create).not.toHaveBeenCalled();
  });

  it('menolak kode CTT- yang sudah dipakai pemilik', async () => {
    const repo = makeRepo({ unlinkedCodeExists: vi.fn(async () => true) });
    const result = await new CreateAktivitasUseCase(repo).execute({ pegawaiId: 'peg-1', name: 'Catatan', code: 'CTT-0001' });
    expect(expectErr(result, 'Kode aktivitas sudah dipakai').code).toBe('CONFLICT');
    expect(repo.unlinkedCodeExists).toHaveBeenCalledWith('peg-1', 'CTT-0001');
  });

  it('jalur tertaut tidak berubah (cek kegiatan + kode per RK)', async () => {
    const repo = makeRepo();
    await new CreateAktivitasUseCase(repo).execute({ rkAnggotaId: 'rk-1', kegiatanId: 'keg-1', code: 'AKT-02', name: 'Tugas' });
    expect(repo.assertKegiatanProyekMatch).toHaveBeenCalledWith('rk-1', 'keg-1');
    expect(repo.codeExists).toHaveBeenCalledWith('rk-1', 'keg-1', 'AKT-02');
    expect(repo.unlinkedCodeExists).not.toHaveBeenCalled();
  });
});

describe('ProposeAktivitas — tetap menuntut RK', () => {
  it('menolak usulan tanpa RK', async () => {
    const repo = makeRepo();
    const result = await new ProposeAktivitasUseCase(repo).execute({ name: 'Usulan' });
    expect(expectErr(result, PESAN_BELUM_TERTAUT).code).toBe('VALIDATION_ERROR');
    expect(repo.create).not.toHaveBeenCalled();
  });
});
