import { describe, expect, it, vi } from 'bun:test';
import { PrismaMenaraSyncRepository } from '@/infrastructure/database/repositories/PrismaMenaraSyncRepository';

const employee = { id: 'm-1', nip: '199001012020011001', nipBps: null, namaLengkap: 'Ayu', email: 'ayu@test.id', unitKerjaId: 'mu-1', unitKerja: { id: 'mu-1', code: 'x', kodeBps: null, name: 'Unit' }, jabatan: 'Statistisi', jenisJabatan: 'FUNGSIONAL' as const, golongan: 'III/a', eselon: null, status: 'AKTIF' as const, tanggalMasuk: '2020-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z', deleted: false };

const syncState = () => ({ findUniqueOrThrow: vi.fn().mockResolvedValue({ conflicts: [] }), update: vi.fn().mockResolvedValue({}) });

describe('PrismaMenaraSyncRepository', () => {
  it('melaporkan mapping unit dan identity conflict sebelum snapshot ditulis', async () => {
    const prisma = { unitKerja: { findMany: vi.fn().mockResolvedValue([]) }, user: { findMany: vi.fn().mockResolvedValue([]) }, pegawai: { findMany: vi.fn().mockResolvedValueOnce([{ id: 'a', userId: 'u1', menaraPegawaiId: 'm-1', nip: 'old' }, { id: 'b', userId: 'u2', menaraPegawaiId: null, nip: employee.nip }]).mockResolvedValueOnce([]) } };
    const repository = new PrismaMenaraSyncRepository(prisma as never);
    const result = await repository.inspectSnapshot([employee]);
    expect(result.unmatchedUnits).toEqual([employee.unitKerja]);
    expect(result.identityConflicts).toEqual([{ menaraPegawaiId: 'm-1', nip: employee.nip }]);
  });

  it('tombstone tidak dikenal menjadi no-op dan cursor tetap maju atomik', async () => {
    const tx = {
      $queryRaw: vi.fn().mockResolvedValue([{ id: 'menara' }]), $executeRaw: vi.fn().mockResolvedValue(1),
      menaraSyncState: syncState(),
      pegawai: { findUnique: vi.fn().mockResolvedValue(null), update: vi.fn() },
    };
    const prisma = { $transaction: vi.fn(async (callback) => callback(tx)) };
    const repository = new PrismaMenaraSyncRepository(prisma as never);
    const result = await repository.applyIncrementalPage('lease', [{ cursor: '9', action: 'DELETE', pegawai: { ...employee, deleted: true } }], '9');
    expect(result.unknownTombstones).toBe(1);
    expect(tx.pegawai.update).not.toHaveBeenCalled();
    expect(tx.$executeRaw).toHaveBeenCalled();
  });

  it('mengadopsi pegawai legacy berdasarkan NIP saat menerima tombstone', async () => {
    const legacy = { id: 'legacy', userId: 'u', nip: employee.nip, menaraPegawaiId: null, status: 'AKTIF', deletedAt: null };
    const tx = {
      $queryRaw: vi.fn().mockResolvedValue([{ id: 'menara' }]), $executeRaw: vi.fn().mockResolvedValue(1),
      menaraSyncState: syncState(),
      pegawai: { findUnique: vi.fn().mockResolvedValueOnce(null).mockResolvedValueOnce(legacy), update: vi.fn().mockResolvedValue({}) },
    };
    const repository = new PrismaMenaraSyncRepository({ $transaction: vi.fn(async (callback) => callback(tx)) } as never);
    const result = await repository.applyIncrementalPage('lease', [{ cursor: '9', action: 'DELETE', pegawai: { ...employee, deleted: true } }], '9');
    expect(result.adopted).toBe(1);
    expect(tx.pegawai.update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'legacy' }, data: expect.objectContaining({ menaraPegawaiId: 'm-1', status: 'NON_AKTIF', deletedAt: null }) }));
  });

  it('membuat User nonaktif dengan password hash untuk pegawai baru', async () => {
    const tx = {
      $queryRaw: vi.fn().mockResolvedValue([{ id: 'menara' }]), $executeRaw: vi.fn().mockResolvedValue(1),
      menaraSyncState: syncState(),
      pegawai: { findUnique: vi.fn().mockResolvedValue(null), findFirst: vi.fn().mockResolvedValue(null), create: vi.fn().mockResolvedValue({}) },
      unitKerja: { findUnique: vi.fn().mockResolvedValue({ id: 'ku-1', deletedAt: null }) },
      user: { findUnique: vi.fn().mockResolvedValue(null), create: vi.fn().mockResolvedValue({ id: 'user-1' }) },
    };
    const repository = new PrismaMenaraSyncRepository({ $transaction: vi.fn(async (callback) => callback(tx)) } as never);
    const result = await repository.applySnapshotPage('lease', [employee]);
    expect(result.created).toBe(1);
    expect(tx.user.create).toHaveBeenCalledWith({ data: expect.objectContaining({ email: employee.email, isActive: false, password: expect.stringMatching(/^\$2[aby]\$/) }) });
    expect(tx.pegawai.create).toHaveBeenCalledWith({ data: expect.objectContaining({ userId: 'user-1', menaraPegawaiId: employee.id }) });
  });

  it('mencatat konflik ketika ID sumber dan NIP menunjuk record berbeda', async () => {
    const tx = {
      $queryRaw: vi.fn().mockResolvedValue([{ id: 'menara' }]), $executeRaw: vi.fn().mockResolvedValue(1),
      menaraSyncState: syncState(),
      pegawai: { findUnique: vi.fn().mockResolvedValueOnce({ id: 'a', menaraPegawaiId: employee.id }).mockResolvedValueOnce({ id: 'b', nip: employee.nip }) },
    };
    const repository = new PrismaMenaraSyncRepository({ $transaction: vi.fn(async (callback) => callback(tx)) } as never);
    expect(await repository.applyIncrementalPage('lease', [{ cursor: '9', action: 'DELETE', pegawai: { ...employee, deleted: true } }], '9')).toMatchObject({ conflicts: 1, deactivated: 0 });
    expect(tx.menaraSyncState.update).toHaveBeenCalledWith({ where: { id: 'menara' }, data: { conflicts: [{ menaraPegawaiId: employee.id, nip: employee.nip, code: 'MENARA_IDENTITY_CONFLICT' }] } });
  });
});
