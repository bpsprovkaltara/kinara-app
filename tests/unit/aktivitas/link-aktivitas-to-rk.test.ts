import { describe, expect, it, vi } from 'bun:test';
import { mocked } from '../../utils/bun-compat';
import { Aktivitas } from '@/core/entities/Aktivitas';
import { RKAnggota } from '@/core/entities/RKAnggota';
import type { IAktivitasRepository } from '@/core/repositories/IAktivitasRepository';
import type { IRKAnggotaRepository } from '@/core/repositories/IRKAnggotaRepository';
import type { IAktivitasLinkAuthority } from '@/core/ports/AktivitasLinkAuthority';
import { LinkAktivitasToRkAnggotaUseCase } from '@/core/use-cases/aktivitas/LinkAktivitasToRkAnggota';
import { SubmitAktivitasForReviewUseCase } from '@/core/use-cases/aktivitas/SubmitAktivitasForReview';
import { assertErr, assertOk } from '../../utils/result-assertions';

const now = new Date('2026-06-05T00:00:00.000Z');

function catatan(overrides: Partial<ConstructorParameters<typeof Aktivitas>[0]> = {}) {
  return new Aktivitas({
    id: 'akt-1',
    rkAnggotaId: null,
    pegawaiId: 'peg-1',
    code: 'CTT-0001',
    name: 'Catatan lapangan',
    status: 'IN_PROGRESS',
    origin: 'BOTTOM_UP',
    approvalStatus: null,
    sortOrder: 1,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  });
}

function rk(overrides: Partial<ConstructorParameters<typeof RKAnggota>[0]> = {}) {
  return new RKAnggota({
    id: 'rk-1',
    proyekId: 'proyek-1',
    code: 'RKA-1',
    name: 'RK draf',
    status: 'DRAFT',
    sortOrder: 1,
    createdAt: now,
    updatedAt: now,
    anggota: [{ id: 'ang-1', pegawaiId: 'peg-1' }],
    ...overrides,
  });
}

function repos(aktivitas: Aktivitas | null, target: RKAnggota | null, codeTaken = false) {
  const updated = catatan({
    rkAnggotaId: 'rk-1',
    approvalStatus: 'DISETUJUI',
    rkAnggota: { id: 'rk-1', code: 'RKA-1', name: 'RK', deletedAt: null, anggota: [] },
  });
  const aktivitasRepo = {
    findById: vi.fn(async () => aktivitas),
    update: vi.fn(async () => updated),
    codeExists: vi.fn(async () => codeTaken),
  } as unknown as IAktivitasRepository;
  const rkRepo = {
    findByIdIncludingArchived: vi.fn(async () => target),
  } as unknown as IRKAnggotaRepository;
  const authority = {
    ketuaMayLink: vi.fn(async () => false),
  } as unknown as IAktivitasLinkAuthority;
  return { aktivitasRepo, rkRepo, authority };
}

function execute(
  aktivitas: Aktivitas | null,
  target: RKAnggota | null,
  actorPegawaiId = 'peg-1',
  codeTaken = false,
  ketuaAllowed = false,
) {
  const built = repos(aktivitas, target, codeTaken);
  built.authority.ketuaMayLink = vi.fn(async () => ketuaAllowed);
  const useCase = new LinkAktivitasToRkAnggotaUseCase(built.aktivitasRepo, built.rkRepo, built.authority);
  return {
    ...built,
    result: useCase.execute({ aktivitasId: 'akt-1', rkAnggotaId: 'rk-1', actorPegawaiId }),
  };
}

describe('LinkAktivitasToRkAnggota — pemilik menempel catatan sendiri', () => {
  it('menempel catatan belum tertaut ke RK draf milik pemilik dan menyetujui usulan', async () => {
    const { aktivitasRepo, authority, result } = execute(catatan(), rk({ status: 'DRAFT' }));
    const settled = await result;
    assertOk(settled);
    expect(authority.ketuaMayLink).not.toHaveBeenCalled();
    expect(settled.value.aktivitas).toBeDefined();
    expect(aktivitasRepo.codeExists).toHaveBeenCalledWith('rk-1', null, 'CTT-0001', 'akt-1');
    const payload = mocked(aktivitasRepo.update).mock.calls[0][1];
    expect(payload).toMatchObject({
      rkAnggotaId: 'rk-1',
      approvalStatus: 'DISETUJUI',
      approvedById: 'peg-1',
    });
    expect(payload.approvedAt).toBeInstanceOf(Date);
    expect(payload).not.toHaveProperty('kegiatanId');
    expect(payload).not.toHaveProperty('siklusId');
    expect(payload).not.toHaveProperty('origin');
  });

  it('status FINAL pada RK tidak menghalangi tempelan', async () => {
    const { aktivitasRepo, result } = execute(catatan(), rk({ status: 'FINAL', name: 'RK final' }));
    assertOk(await result);
    expect(aktivitasRepo.update).toHaveBeenCalledOnce();
  });

  it('usulan yang sudah disetujui tidak ditimpa pelaku atau waktunya', async () => {
    const approvedAt = new Date('2026-05-01T00:00:00.000Z');
    const { aktivitasRepo, result } = execute(
      catatan({ approvalStatus: 'DISETUJUI', approvedById: 'ketua-lama', approvedAt }),
      rk(),
    );
    assertOk(await result);
    expect(mocked(aktivitasRepo.update).mock.calls[0][1]).toEqual({ rkAnggotaId: 'rk-1' });
  });

  it('kode yang bentrok ditolak tanpa menulis', async () => {
    const { aktivitasRepo, result } = execute(catatan(), rk(), 'peg-1', true);
    const settled = await result;
    assertErr(settled);
    expect(settled.error.code).toBe('CONFLICT');
    expect(settled.error.message).toBe('Kode aktivitas sudah dipakai');
    expect(aktivitasRepo.update).not.toHaveBeenCalled();
  });

  it('ketua tim yang mencakup pemilik menempel ke RK tim itu dan mencatat dirinya', async () => {
    const { aktivitasRepo, authority, result } = execute(catatan(), rk(), 'ketua-1', false, true);
    assertOk(await result);
    expect(authority.ketuaMayLink).toHaveBeenCalledWith('ketua-1', 'peg-1', 'rk-1');
    expect(mocked(aktivitasRepo.update).mock.calls[0][1]).toMatchObject({
      rkAnggotaId: 'rk-1',
      approvalStatus: 'DISETUJUI',
      approvedById: 'ketua-1',
    });
  });

  it('menolak ketua tim lain dan pegawai lain', async () => {
    const { aktivitasRepo, result } = execute(catatan(), rk(), 'ketua-1');
    const settled = await result;
    assertErr(settled);
    expect(settled.error.code).toBe('AUTHORIZATION_ERROR');
    expect(aktivitasRepo.update).not.toHaveBeenCalled();
  });

  it('menolak aktivitas yang sudah tertaut', async () => {
    const tertaut = catatan({
      rkAnggotaId: 'rk-lama',
      rkAnggota: { id: 'rk-lama', code: 'RKA-L', name: 'Lama', deletedAt: null, anggota: [] },
    });
    const { aktivitasRepo, result } = execute(tertaut, rk());
    const settled = await result;
    assertErr(settled);
    expect(settled.error.code).toBe('CONFLICT');
    expect(settled.error.message).toBe('Catatan ini sudah tertaut');
    expect(aktivitasRepo.update).not.toHaveBeenCalled();
  });

  it('tautan ulang mengganti RK, mengosongkan kegiatan dan siklus, dan tidak menimpa persetujuan', async () => {
    const approvedAt = new Date('2026-05-01T00:00:00.000Z');
    const ulang = catatan({
      rkAnggotaId: 'rk-arsip',
      kegiatanId: 'keg-lama',
      siklusId: 'siklus-lama',
      approvalStatus: 'DISETUJUI',
      approvedById: 'ketua-lama',
      approvedAt,
      rkAnggota: { id: 'rk-arsip', code: 'RKA-A', name: 'Arsip', deletedAt: now, anggota: [] },
    });
    const { aktivitasRepo, result } = execute(ulang, rk({ proyekId: 'proyek-baru' }));
    assertOk(await result);
    expect(mocked(aktivitasRepo.update).mock.calls[0][1]).toEqual({
      rkAnggotaId: 'rk-1',
      kegiatanId: null,
      siklusId: null,
    });
  });

  it('menolak RK yang diarsipkan', async () => {
    const { aktivitasRepo, result } = execute(catatan(), rk({ deletedAt: now }));
    const settled = await result;
    assertErr(settled);
    expect(settled.error.code).toBe('CONFLICT');
    expect(settled.error.message).toBe('RK Anggota sudah diarsipkan');
    expect(aktivitasRepo.update).not.toHaveBeenCalled();
  });

  it('menolak RK yang tidak mencantumkan pemilik', async () => {
    const { aktivitasRepo, result } = execute(
      catatan(),
      rk({ anggota: [{ id: 'ang-2', pegawaiId: 'peg-lain' }] }),
    );
    const settled = await result;
    assertErr(settled);
    expect(settled.error.code).toBe('CONFLICT');
    expect(settled.error.message).toBe('RK Anggota tidak mencantumkan pemilik catatan');
    expect(aktivitasRepo.update).not.toHaveBeenCalled();
  });

  it('RK yang tidak ada membalas tidak ditemukan', async () => {
    const { aktivitasRepo, result } = execute(catatan(), null);
    const settled = await result;
    assertErr(settled);
    expect(settled.error.code).toBe('NOT_FOUND');
    expect(aktivitasRepo.update).not.toHaveBeenCalled();
  });
});

describe('Setelah tempelan, catatan boleh diajukan review', () => {
  it('catatan bottom-up yang sudah tertaut dan disetujui lolos gerbang submit', async () => {
    const tertaut = catatan({
      rkAnggotaId: 'rk-1',
      approvalStatus: 'DISETUJUI',
      origin: 'BOTTOM_UP',
      rkAnggota: { id: 'rk-1', code: 'RKA-1', name: 'RK', deletedAt: null, anggota: [] },
    });
    const aktivitasRepo = {
      findById: vi.fn(async () => tertaut),
      update: vi.fn(async () => tertaut),
    } as unknown as IAktivitasRepository;
    const result = await new SubmitAktivitasForReviewUseCase(
      aktivitasRepo,
      { findByAktivitasId: vi.fn(async () => [{ status: 'PENDING' }]) } as never,
      { findById: vi.fn(async () => null) } as never,
    ).execute('akt-1');
    assertOk(result);
    expect(aktivitasRepo.update).toHaveBeenCalledWith('akt-1', expect.objectContaining({ status: 'REVIEW' }));
  });
});
