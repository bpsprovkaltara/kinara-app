/**
 * Comprehensive CRUD — use-case layer (PostgreSQL)
 * Single fixture lifecycle; verifies create → list → get → update → delete (+ get fails after delete).
 */
import { describe, it, expect, beforeAll, afterAll } from 'bun:test';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { createTestHierarchy, cleanupTestData } from '../utils/test-helpers';
import { getWeekBounds } from '@/shared/utils/siklus-dates';

import { PrismaIKURepository } from '@/infrastructure/database/repositories/PrismaIKURepository';
import { PrismaRKKetuaRepository } from '@/infrastructure/database/repositories/PrismaRKKetuaRepository';
import { PrismaRKAnggotaRepository } from '@/infrastructure/database/repositories/PrismaRKAnggotaRepository';
import { PrismaKegiatanRepository } from '@/infrastructure/database/repositories/PrismaKegiatanRepository';
import { PrismaAktivitasRepository } from '@/infrastructure/database/repositories/PrismaAktivitasRepository';
import { PrismaBahanRepository } from '@/infrastructure/database/repositories/PrismaBahanRepository';
import { PrismaPegawaiRepository } from '@/infrastructure/database/repositories/PrismaPegawaiRepository';
import { PrismaJabatanRepository } from '@/infrastructure/database/repositories/PrismaJabatanRepository';
import { PrismaWilayahRepository } from '@/infrastructure/database/repositories/PrismaWilayahRepository';
import { PrismaSiklusPenugasanRepository } from '@/infrastructure/database/repositories/PrismaSiklusPenugasanRepository';
import { PrismaUnitKerjaRepository } from '@/infrastructure/database/repositories/PrismaUnitKerjaRepository';

import { CreateIKUUseCase } from '@/core/use-cases/iku/CreateIKU';
import { ListIKUUseCase } from '@/core/use-cases/iku/ListIKU';
import { GetIKUUseCase } from '@/core/use-cases/iku/GetIKU';
import { UpdateIKUUseCase } from '@/core/use-cases/iku/UpdateIKU';
import { DeleteIKUUseCase } from '@/core/use-cases/iku/DeleteIKU';

import { CreateRKKetuaUseCase } from '@/core/use-cases/rk-ketua/CreateRKKetua';
import { ListRKKetuaUseCase } from '@/core/use-cases/rk-ketua/ListRKKetua';
import { GetRKKetuaUseCase } from '@/core/use-cases/rk-ketua/GetRKKetua';
import { UpdateRKKetuaUseCase } from '@/core/use-cases/rk-ketua/UpdateRKKetua';
import { DeleteRKKetuaUseCase } from '@/core/use-cases/rk-ketua/DeleteRKKetua';

import { CreateRKAnggotaUseCase } from '@/core/use-cases/rk-anggota/CreateRKAnggota';
import { ListRKAnggotaUseCase } from '@/core/use-cases/rk-anggota/ListRKAnggota';
import { GetRKAnggotaUseCase } from '@/core/use-cases/rk-anggota/GetRKAnggota';
import { UpdateRKAnggotaUseCase } from '@/core/use-cases/rk-anggota/UpdateRKAnggota';
import { DeleteRKAnggotaUseCase } from '@/core/use-cases/rk-anggota/DeleteRKAnggota';

import { CreateKegiatanUseCase } from '@/core/use-cases/kegiatan/CreateKegiatan';
import { ListKegiatanUseCase } from '@/core/use-cases/kegiatan/ListKegiatan';
import { GetKegiatanUseCase } from '@/core/use-cases/kegiatan/GetKegiatan';
import { UpdateKegiatanUseCase } from '@/core/use-cases/kegiatan/UpdateKegiatan';
import { DeleteKegiatanUseCase } from '@/core/use-cases/kegiatan/DeleteKegiatan';

import { CreateAktivitasUseCase } from '@/core/use-cases/aktivitas/CreateAktivitas';
import { ListAktivitasUseCase } from '@/core/use-cases/aktivitas/ListAktivitas';
import { GetAktivitasUseCase } from '@/core/use-cases/aktivitas/GetAktivitas';
import { UpdateAktivitasUseCase } from '@/core/use-cases/aktivitas/UpdateAktivitas';
import { DeleteAktivitasUseCase } from '@/core/use-cases/aktivitas/DeleteAktivitas';

import { CreateBahanUseCase } from '@/core/use-cases/bahan/CreateBahan';
import { ListBahanUseCase } from '@/core/use-cases/bahan/ListBahan';
import { GetBahanUseCase } from '@/core/use-cases/bahan/GetBahan';
import { UpdateBahanUseCase } from '@/core/use-cases/bahan/UpdateBahan';
import { DeleteBahanUseCase } from '@/core/use-cases/bahan/DeleteBahan';

import { CreatePegawaiUseCase } from '@/core/use-cases/pegawai/CreatePegawai';
import { ListPegawaiUseCase } from '@/core/use-cases/pegawai/ListPegawai';
import { GetPegawaiUseCase } from '@/core/use-cases/pegawai/GetPegawai';
import { UpdatePegawaiUseCase } from '@/core/use-cases/pegawai/UpdatePegawai';
import { DeletePegawaiUseCase } from '@/core/use-cases/pegawai/DeletePegawai';

import { CreateJabatanUseCase } from '@/core/use-cases/jabatan/CreateJabatan';
import { ListJabatanUseCase } from '@/core/use-cases/jabatan/ListJabatan';
import { GetJabatanUseCase } from '@/core/use-cases/jabatan/GetJabatan';
import { UpdateJabatanUseCase } from '@/core/use-cases/jabatan/UpdateJabatan';
import { DeleteJabatanUseCase } from '@/core/use-cases/jabatan/DeleteJabatan';

import { CreateWilayahUseCase } from '@/core/use-cases/wilayah/CreateWilayah';
import { ListWilayahUseCase } from '@/core/use-cases/wilayah/ListWilayah';
import { GetWilayahUseCase } from '@/core/use-cases/wilayah/GetWilayah';
import { UpdateWilayahUseCase } from '@/core/use-cases/wilayah/UpdateWilayah';
import { DeleteWilayahUseCase } from '@/core/use-cases/wilayah/DeleteWilayah';

import { CreateSiklusPenugasanUseCase } from '@/core/use-cases/siklus-penugasan/CreateSiklusPenugasan';
import { ListSiklusPenugasanUseCase } from '@/core/use-cases/siklus-penugasan/ListSiklusPenugasan';
import { ReleaseSiklusPenugasanUseCase } from '@/core/use-cases/siklus-penugasan/ReleaseSiklusPenugasan';

import { CreateUnitKerjaUseCase } from '@/core/use-cases/unit-kerja/CreateUnitKerja';
import { UpdateUnitKerjaUseCase } from '@/core/use-cases/unit-kerja/UpdateUnitKerja';

import { ListKategoriPekerjaanUseCase } from '@/core/use-cases/kategori-pekerjaan/ListKategoriPekerjaan';
import { PrismaKategoriPekerjaanRepository } from '@/infrastructure/database/repositories/PrismaKategoriPekerjaanRepository';

const prisma = new PrismaClient();
let h: Awaited<ReturnType<typeof createTestHierarchy>>;

async function expectCrudCycle(label: string, steps: {
  create: () => Promise<{ success: boolean; id?: string; error?: string }>;
  list: () => Promise<{ ok: boolean } | { success: boolean }>;
  get: (id: string) => Promise<{ ok: boolean } | { success: boolean }>;
  update: (id: string) => Promise<{ ok: boolean } | { success: boolean }>;
  delete: (id: string) => Promise<{ ok: boolean } | { success: boolean }>;
  getAfterDelete: (id: string) => Promise<{ ok: boolean } | { success: boolean }>;
}) {
  const created = await steps.create();
  expect(created.success, `${label}: create — ${created.error ?? ''}`).toBe(true);
  const id = created.id!;
  expect(id.length).toBeGreaterThan(0);

  expect(stepSucceeded(await steps.list()), `${label}: list`).toBe(true);
  expect(stepSucceeded(await steps.get(id)), `${label}: get`).toBe(true);
  expect(stepSucceeded(await steps.update(id)), `${label}: update`).toBe(true);
  expect(stepSucceeded(await steps.delete(id)), `${label}: delete`).toBe(true);
  expect(stepSucceeded(await steps.getAfterDelete(id)), `${label}: get after delete`).toBe(false);
}

function stepSucceeded(result: { ok: boolean } | { success: boolean }): boolean {
  return 'ok' in result ? result.ok : result.success;
}

function toCrudStep<T extends Record<string, any>, K extends keyof T>(
  result: { ok: true; value: T } | { ok: false; error: Error },
  key: K,
) {
  return {
    success: result.ok,
    id: result.ok ? result.value[key]?.id : undefined,
    error: result.ok ? undefined : result.error.message,
  };
}

describe('CRUD comprehensive (use-case + DB)', () => {
  beforeAll(async () => {
    await cleanupTestData(prisma);
    h = await createTestHierarchy(prisma);
  });

  afterAll(async () => {
    await cleanupTestData(prisma);
    await prisma.$disconnect();
  });

  it('IKU', async () => {
    const repo = new PrismaIKURepository(prisma);
    await expectCrudCycle('IKU', {
      create: async () => {
        const r = await new CreateIKUUseCase(repo).execute({
          periodeId: h.periode.id,
          timId: h.tim.id,
          code: 'IKU-COMP',
          name: 'IKU Comprehensive',
          target: 75,
        });
        return toCrudStep(r, 'iku');
      },
      list: async () =>
        new ListIKUUseCase(repo).execute({ filters: { periodeId: h.periode.id } }),
      get: async (id) => new GetIKUUseCase(repo).execute({ id }),
      update: async (id) =>
        new UpdateIKUUseCase(repo).execute({ id, data: { name: 'IKU Updated' } }),
      delete: async (id) => new DeleteIKUUseCase(repo).execute({ id }),
      getAfterDelete: async (id) => {
        const r = await new GetIKUUseCase(repo).execute({ id });
        return { success: r.ok && !r.value.iku?.isDeleted };
      },
    });
  });

  it('RK Ketua', async () => {
    const repo = new PrismaRKKetuaRepository(prisma);
    await expectCrudCycle('RK Ketua', {
      create: async () => {
        const r = await new CreateRKKetuaUseCase(repo).execute({
          ikuId: h.iku.id,
          timId: h.tim.id,
          code: 'RKK-COMP',
          name: 'RK Ketua Comprehensive',
        });
        return toCrudStep(r, 'rkKetua');
      },
      list: async () => new ListRKKetuaUseCase(repo).execute({ filters: { ikuId: h.iku.id } }),
      get: async (id) => new GetRKKetuaUseCase(repo).execute({ id }),
      update: async (id) =>
        new UpdateRKKetuaUseCase(repo).execute({ id, data: { name: 'RKK Updated' } }),
      delete: async (id) => new DeleteRKKetuaUseCase(repo).execute({ id }),
      getAfterDelete: async (id) => new GetRKKetuaUseCase(repo).execute({ id }),
    });
  });

  it('RK Anggota', async () => {
    const repo = new PrismaRKAnggotaRepository(prisma);
    await expectCrudCycle('RK Anggota', {
      create: async () => {
        const r = await new CreateRKAnggotaUseCase(repo).execute({
          proyekId: h.proyek.id,
          code: 'RKA-COMP',
          name: 'RK Anggota Comprehensive',
          pegawaiIds: [h.pegawai.id],
        });
        return toCrudStep(r, 'rkAnggota');
      },
      list: async () =>
        new ListRKAnggotaUseCase(repo).execute({ filters: { proyekId: h.proyek.id } }),
      get: async (id) => new GetRKAnggotaUseCase(repo).execute({ id }),
      update: async (id) =>
        new UpdateRKAnggotaUseCase(repo).execute({ id, data: { name: 'RKA Updated' } }),
      delete: async (id) => new DeleteRKAnggotaUseCase(repo).execute({ id }),
      getAfterDelete: async (id) => new GetRKAnggotaUseCase(repo).execute({ id }),
    });
  });

  it('Kegiatan', async () => {
    const repo = new PrismaKegiatanRepository(prisma);
    await expectCrudCycle('Kegiatan', {
      create: async () => {
        const r = await new CreateKegiatanUseCase(repo).execute({
          proyekId: h.proyek.id,
          code: 'KEG-COMP',
          name: 'Kegiatan Comprehensive',
        });
        return toCrudStep(r, 'kegiatan');
      },
      list: async () =>
        new ListKegiatanUseCase(repo).execute({ filters: { proyekId: h.proyek.id } }),
      get: async (id) => new GetKegiatanUseCase(repo).execute({ id }),
      update: async (id) =>
        new UpdateKegiatanUseCase(repo).execute({ id, data: { name: 'Keg Updated' } }),
      delete: async (id) => new DeleteKegiatanUseCase(repo).execute({ id }),
      getAfterDelete: async (id) => new GetKegiatanUseCase(repo).execute({ id }),
    });
  });

  it('Aktivitas', async () => {
    const kegRepo = new PrismaKegiatanRepository(prisma);
    const rkRepo = new PrismaRKAnggotaRepository(prisma);
    const aktRepo = new PrismaAktivitasRepository(prisma);

    const keg = await new CreateKegiatanUseCase(kegRepo).execute({
      proyekId: h.proyek.id,
      code: 'KEG-AKT-COMP',
      name: 'Kegiatan for Aktivitas',
    });
    const rk = await new CreateRKAnggotaUseCase(rkRepo).execute({
      proyekId: h.proyek.id,
      code: 'RKA-AKT-COMP',
      name: 'RK for Aktivitas',
      pegawaiIds: [h.pegawai.id],
    });
    expect(keg.ok && rk.ok).toBe(true);

    await expectCrudCycle('Aktivitas', {
      create: async () => {
        const r = await new CreateAktivitasUseCase(aktRepo).execute({
          rkAnggotaId: rk.value.rkAnggota!.id,
          kegiatanId: keg.value.kegiatan!.id,
          code: 'AKT-COMP',
          name: 'Aktivitas Comprehensive',
          status: 'TODO',
        });
        return toCrudStep(r, 'aktivitas');
      },
      list: async () =>
        new ListAktivitasUseCase(aktRepo).execute({
          filters: { kegiatanId: keg.value.kegiatan!.id },
        }),
      get: async (id) => new GetAktivitasUseCase(aktRepo).execute({ id }),
      update: async (id) =>
        new UpdateAktivitasUseCase(aktRepo).execute({ id, data: { name: 'Akt Updated' } }),
      delete: async (id) => new DeleteAktivitasUseCase(aktRepo).execute({ id }),
      getAfterDelete: async (id) => new GetAktivitasUseCase(aktRepo).execute({ id }),
    });
  });

  it('Bahan', async () => {
    const repo = new PrismaBahanRepository(prisma);
    await expectCrudCycle('Bahan', {
      create: async () => {
        const r = await new CreateBahanUseCase(repo).execute({
          unitKerjaId: h.unitKerja.id,
          judul: 'Bahan Comprehensive',
          url: 'https://example.com/comp',
          tags: ['crud'],
        });
        return toCrudStep(r, 'bahan');
      },
      list: async () => new ListBahanUseCase(repo).execute({ unitKerjaId: h.unitKerja.id }),
      get: async (id) => new GetBahanUseCase(repo).execute(id),
      update: async (id) => new UpdateBahanUseCase(repo).execute(id, { judul: 'Bahan Updated' }),
      delete: async (id) => new DeleteBahanUseCase(repo).execute(id),
      getAfterDelete: async (id) => new GetBahanUseCase(repo).execute(id),
    });
  });

  it('Pegawai', async () => {
    const repo = new PrismaPegawaiRepository(prisma);
    const nip = `1990010120${Date.now().toString().slice(-8)}`;
    await expectCrudCycle('Pegawai', {
      create: async () => {
        const r = await new CreatePegawaiUseCase(repo).execute({
          unitKerjaId: h.unitKerja.id,
          nip,
          namaLengkap: 'Pegawai CRUD Comprehensive',
          email: `crud-${Date.now()}@example.com`,
          jabatan: 'Analis',
          jenisJabatan: 'FUNGSIONAL',
          golongan: 'III/a',
          tanggalMasuk: new Date('2022-01-01'),
          password: 'Test123!',
        });
        return toCrudStep(r, 'pegawai');
      },
      list: async () =>
        new ListPegawaiUseCase(repo).execute({ filters: { unitKerjaId: h.unitKerja.id } }),
      get: async (id) => new GetPegawaiUseCase(repo).execute({ id }),
      update: async (id) =>
        new UpdatePegawaiUseCase(repo).execute({ id, data: { namaLengkap: 'Pegawai Updated' } }),
      delete: async (id) => new DeletePegawaiUseCase(repo).execute({ id }),
      getAfterDelete: async (id) => new GetPegawaiUseCase(repo).execute({ id }),
    });
  });

  it('Jabatan', async () => {
    const repo = new PrismaJabatanRepository(prisma);
    await expectCrudCycle('Jabatan', {
      create: async () => {
        const r = await new CreateJabatanUseCase(repo).execute({
          nama: `Jabatan CRUD ${Date.now()}`,
          jenisJabatan: 'FUNGSIONAL',
        });
        return toCrudStep(r, 'jabatan');
      },
      list: async () => new ListJabatanUseCase(repo).execute({}),
      get: async (id) => new GetJabatanUseCase(repo).execute(id),
      update: async (id) =>
        new UpdateJabatanUseCase(repo).execute(id, { nama: 'Jabatan Updated' }),
      delete: async (id) => new DeleteJabatanUseCase(repo).execute(id),
      getAfterDelete: async (id) => new GetJabatanUseCase(repo).execute(id),
    });
  });

  it('Wilayah', async () => {
    const repo = new PrismaWilayahRepository(prisma);
    await expectCrudCycle('Wilayah', {
      create: async () => {
        const r = await new CreateWilayahUseCase(repo).execute({
          nama: `Wilayah CRUD ${Date.now()}`,
          jenis: 'KABUPATEN',
          kodeBps: `99${Date.now().toString().slice(-6)}`,
        });
        return toCrudStep(r, 'wilayah');
      },
      list: async () => new ListWilayahUseCase(repo).execute({ jenis: 'KABUPATEN' }),
      get: async (id) => new GetWilayahUseCase(repo).execute(id),
      update: async (id) =>
        new UpdateWilayahUseCase(repo).execute(id, { nama: 'Wilayah Updated' }),
      delete: async (id) => new DeleteWilayahUseCase(repo).execute(id),
      getAfterDelete: async (id) => new GetWilayahUseCase(repo).execute(id),
    });
  });

  it('Siklus penugasan (create, list, release — no delete)', async () => {
    const repo = new PrismaSiklusPenugasanRepository(prisma);
    const { start, end } = getWeekBounds(new Date('2026-10-05'));

    const created = await new CreateSiklusPenugasanUseCase(repo).execute({
      timId: h.tim.id,
      periodeKinerjaId: h.periode.id,
      jenis: 'MINGGUAN',
      startDate: start,
      endDate: end,
    });
    expect(created.ok, created.ok ? undefined : created.error.message).toBe(true);
    const id = created.value.siklus!.id;

    const list = await new ListSiklusPenugasanUseCase(repo).execute({ timId: h.tim.id });
    expect(list.ok).toBe(true);
    expect(list.value.data.some((s) => s.id === id)).toBe(true);

    const released = await new ReleaseSiklusPenugasanUseCase(repo).execute(id);
    expect(released.ok, released.ok ? undefined : released.error.message).toBe(true);
    expect(released.value.siklus?.status).toBe('DIRILIS');
  });

  it('Unit kerja (create + update)', async () => {
    const repo = new PrismaUnitKerjaRepository(prisma);
    const code = `UK-${Date.now().toString().slice(-8)}`;
    const created = await new CreateUnitKerjaUseCase(repo).execute({
      code,
      name: 'Unit Kerja CRUD',
    });
    expect(created.ok, created.ok ? undefined : created.error.message).toBe(true);
    const id = created.value.unitKerja!.id;

    const updated = await new UpdateUnitKerjaUseCase(repo).execute({
      id,
      data: { name: 'Unit Kerja Updated' },
    });
    expect(updated.ok, updated.ok ? undefined : updated.error.message).toBe(true);
    expect(updated.value.unitKerja?.name).toBe('Unit Kerja Updated');
  });

  it('Kategori pekerjaan (read-only list)', async () => {
    const repo = new PrismaKategoriPekerjaanRepository(prisma);
    const result = await new ListKategoriPekerjaanUseCase(repo).execute({});
    expect(result.ok).toBe(true);
    expect(result.value.data.length).toBeGreaterThan(0);
  });
});
