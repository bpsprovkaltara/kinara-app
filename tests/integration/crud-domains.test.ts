/**
 * CRUD smoke tests — domain yang belum punya tes terpisah
 */
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { PrismaClient } from "@/infrastructure/database/prisma/generated-client";
import { createTestHierarchy, cleanupTestData } from "../utils/test-helpers";

import { PrismaIKURepository } from "@/infrastructure/database/repositories/PrismaIKURepository";
import { PrismaRKKetuaRepository } from "@/infrastructure/database/repositories/PrismaRKKetuaRepository";
import { PrismaRKAnggotaRepository } from "@/infrastructure/database/repositories/PrismaRKAnggotaRepository";
import { PrismaKegiatanRepository } from "@/infrastructure/database/repositories/PrismaKegiatanRepository";
import { PrismaAktivitasRepository } from "@/infrastructure/database/repositories/PrismaAktivitasRepository";
import { PrismaBahanRepository } from "@/infrastructure/database/repositories/PrismaBahanRepository";

import { CreateIKUUseCase } from "@/core/use-cases/iku/CreateIKU";
import { ListIKUUseCase } from "@/core/use-cases/iku/ListIKU";
import { GetIKUUseCase } from "@/core/use-cases/iku/GetIKU";
import { UpdateIKUUseCase } from "@/core/use-cases/iku/UpdateIKU";
import { DeleteIKUUseCase } from "@/core/use-cases/iku/DeleteIKU";

import { CreateRKKetuaUseCase } from "@/core/use-cases/rk-ketua/CreateRKKetua";
import { ListRKKetuaUseCase } from "@/core/use-cases/rk-ketua/ListRKKetua";
import { GetRKKetuaUseCase } from "@/core/use-cases/rk-ketua/GetRKKetua";
import { UpdateRKKetuaUseCase } from "@/core/use-cases/rk-ketua/UpdateRKKetua";
import { DeleteRKKetuaUseCase } from "@/core/use-cases/rk-ketua/DeleteRKKetua";

import { CreateRKAnggotaUseCase } from "@/core/use-cases/rk-anggota/CreateRKAnggota";
import { ListRKAnggotaUseCase } from "@/core/use-cases/rk-anggota/ListRKAnggota";
import { GetRKAnggotaUseCase } from "@/core/use-cases/rk-anggota/GetRKAnggota";
import { UpdateRKAnggotaUseCase } from "@/core/use-cases/rk-anggota/UpdateRKAnggota";
import { DeleteRKAnggotaUseCase } from "@/core/use-cases/rk-anggota/DeleteRKAnggota";

import { CreateKegiatanUseCase } from "@/core/use-cases/kegiatan/CreateKegiatan";
import { ListKegiatanUseCase } from "@/core/use-cases/kegiatan/ListKegiatan";
import { GetKegiatanUseCase } from "@/core/use-cases/kegiatan/GetKegiatan";
import { UpdateKegiatanUseCase } from "@/core/use-cases/kegiatan/UpdateKegiatan";
import { DeleteKegiatanUseCase } from "@/core/use-cases/kegiatan/DeleteKegiatan";

import { CreateAktivitasUseCase } from "@/core/use-cases/aktivitas/CreateAktivitas";
import { ListAktivitasUseCase } from "@/core/use-cases/aktivitas/ListAktivitas";
import { GetAktivitasUseCase } from "@/core/use-cases/aktivitas/GetAktivitas";
import { UpdateAktivitasUseCase } from "@/core/use-cases/aktivitas/UpdateAktivitas";
import { DeleteAktivitasUseCase } from "@/core/use-cases/aktivitas/DeleteAktivitas";

import { CreateBahanUseCase } from "@/core/use-cases/bahan/CreateBahan";
import { ListBahanUseCase } from "@/core/use-cases/bahan/ListBahan";
import { GetBahanUseCase } from "@/core/use-cases/bahan/GetBahan";
import { UpdateBahanUseCase } from "@/core/use-cases/bahan/UpdateBahan";
import { DeleteBahanUseCase } from "@/core/use-cases/bahan/DeleteBahan";

const prisma = new PrismaClient();
let h: Awaited<ReturnType<typeof createTestHierarchy>>;

describe("CRUD — IKU", () => {
  beforeAll(async () => {
    await cleanupTestData(prisma);
    h = await createTestHierarchy(prisma);
  });

  afterAll(async () => {
    await cleanupTestData(prisma);
    await prisma.$disconnect();
  });

  it("create, list, get, update, delete", async () => {
    const repo = new PrismaIKURepository(prisma);
    const created = await new CreateIKUUseCase(repo).execute({
      periodeId: h.periode.id,
      timId: h.tim.id,
      code: "IKU-CRUD",
      name: "IKU CRUD Test",
      target: 80,
    });
    expect(created.success).toBe(true);
    const id = created.iku!.id;

    expect(
      (await new ListIKUUseCase(repo).execute({ filters: { periodeId: h.periode.id } }))
        .success,
    ).toBe(true);
    expect((await new GetIKUUseCase(repo).execute({ id })).success).toBe(true);
    expect(
      (await new UpdateIKUUseCase(repo).execute({ id, data: { name: "IKU Updated" } }))
        .success,
    ).toBe(true);
    expect((await new DeleteIKUUseCase(repo).execute({ id })).success).toBe(true);
  });
});

describe("CRUD — RK Ketua", () => {
  beforeAll(async () => {
    await cleanupTestData(prisma);
    h = await createTestHierarchy(prisma);
  });

  afterAll(async () => {
    await cleanupTestData(prisma);
  });

  it("create, list, get, update, delete", async () => {
    const repo = new PrismaRKKetuaRepository(prisma);
    const created = await new CreateRKKetuaUseCase(repo).execute({
      ikuId: h.iku.id,
      timId: h.tim.id,
      code: "RKK-CRUD",
      name: "RK Ketua CRUD",
    });
    expect(created.success).toBe(true);
    const id = created.rkKetua!.id;

    expect(
      (await new ListRKKetuaUseCase(repo).execute({ filters: { ikuId: h.iku.id } })).success,
    ).toBe(true);
    expect((await new GetRKKetuaUseCase(repo).execute({ id })).success).toBe(true);
    expect(
      (await new UpdateRKKetuaUseCase(repo).execute({ id, data: { name: "RK Updated" } }))
        .success,
    ).toBe(true);
    expect((await new DeleteRKKetuaUseCase(repo).execute({ id })).success).toBe(true);
  });
});

describe("CRUD — RK Anggota", () => {
  beforeAll(async () => {
    await cleanupTestData(prisma);
    h = await createTestHierarchy(prisma);
  });

  afterAll(async () => {
    await cleanupTestData(prisma);
  });

  it("create, list, get, update, delete", async () => {
    const repo = new PrismaRKAnggotaRepository(prisma);
    const created = await new CreateRKAnggotaUseCase(repo).execute({
      proyekId: h.proyek.id,
      code: "RKA-CRUD",
      name: "RK Anggota CRUD",
      pegawaiIds: [h.pegawai.id],
    });
    expect(created.success).toBe(true);
    const id = created.rkAnggota!.id;

    expect(
      (await new ListRKAnggotaUseCase(repo).execute({ filters: { proyekId: h.proyek.id } }))
        .success,
    ).toBe(true);
    expect((await new GetRKAnggotaUseCase(repo).execute({ id })).success).toBe(true);
    expect(
      (await new UpdateRKAnggotaUseCase(repo).execute({ id, data: { name: "RKA Updated" } }))
        .success,
    ).toBe(true);
    expect((await new DeleteRKAnggotaUseCase(repo).execute({ id })).success).toBe(true);
  });
});

describe("CRUD — Kegiatan", () => {
  beforeAll(async () => {
    await cleanupTestData(prisma);
    h = await createTestHierarchy(prisma);
  });

  afterAll(async () => {
    await cleanupTestData(prisma);
  });

  it("create, list, get, update, delete", async () => {
    const repo = new PrismaKegiatanRepository(prisma);
    const created = await new CreateKegiatanUseCase(repo).execute({
      proyekId: h.proyek.id,
      code: "KEG-CRUD",
      name: "Kegiatan CRUD",
    });
    expect(created.success).toBe(true);
    const id = created.kegiatan!.id;

    expect(
      (await new ListKegiatanUseCase(repo).execute({ filters: { proyekId: h.proyek.id } }))
        .success,
    ).toBe(true);
    expect((await new GetKegiatanUseCase(repo).execute({ id })).success).toBe(true);
    expect(
      (await new UpdateKegiatanUseCase(repo).execute({ id, data: { name: "Keg Updated" } }))
        .success,
    ).toBe(true);
    expect((await new DeleteKegiatanUseCase(repo).execute({ id })).success).toBe(true);
  });
});

describe("CRUD — Aktivitas", () => {
  beforeAll(async () => {
    await cleanupTestData(prisma);
    h = await createTestHierarchy(prisma);
  });

  afterAll(async () => {
    await cleanupTestData(prisma);
  });

  it("create, list, get, update, delete", async () => {
    const kegRepo = new PrismaKegiatanRepository(prisma);
    const rkRepo = new PrismaRKAnggotaRepository(prisma);
    const aktRepo = new PrismaAktivitasRepository(prisma);

    const keg = await new CreateKegiatanUseCase(kegRepo).execute({
      proyekId: h.proyek.id,
      code: "KEG-AKT",
      name: "Kegiatan Aktivitas",
    });
    const rk = await new CreateRKAnggotaUseCase(rkRepo).execute({
      proyekId: h.proyek.id,
      code: "RKA-AKT",
      name: "RK Akt",
      pegawaiIds: [h.pegawai.id],
    });

    const created = await new CreateAktivitasUseCase(aktRepo).execute({
      rkAnggotaId: rk.rkAnggota!.id,
      kegiatanId: keg.kegiatan!.id,
      code: "AKT-CRUD",
      name: "Aktivitas CRUD",
      status: "TODO",
    });
    expect(created.success).toBe(true);
    const id = created.aktivitas!.id;

    expect(
      (await new ListAktivitasUseCase(aktRepo).execute({ filters: { kegiatanId: keg.kegiatan!.id } }))
        .success,
    ).toBe(true);
    expect((await new GetAktivitasUseCase(aktRepo).execute({ id })).success).toBe(true);
    expect(
      (await new UpdateAktivitasUseCase(aktRepo).execute({ id, data: { name: "Akt Updated" } }))
        .success,
    ).toBe(true);
    expect((await new DeleteAktivitasUseCase(aktRepo).execute({ id })).success).toBe(true);
  });
});

describe("CRUD — Bahan", () => {
  beforeAll(async () => {
    await cleanupTestData(prisma);
    h = await createTestHierarchy(prisma);
  });

  afterAll(async () => {
    await cleanupTestData(prisma);
  });

  it("create, list, get, update, delete", async () => {
    const repo = new PrismaBahanRepository(prisma);
    const created = await new CreateBahanUseCase(repo).execute({
      unitKerjaId: h.unitKerja.id,
      judul: "Bahan CRUD",
      url: "https://example.com/doc",
      tags: ["template"],
    });
    expect(created.success).toBe(true);
    const id = created.bahan!.id;

    expect(
      (await new ListBahanUseCase(repo).execute({ unitKerjaId: h.unitKerja.id })).success,
    ).toBe(true);
    expect((await new GetBahanUseCase(repo).execute(id)).success).toBe(true);
    expect(
      (await new UpdateBahanUseCase(repo).execute(id, { judul: "Bahan Updated" })).success,
    ).toBe(true);
    expect((await new DeleteBahanUseCase(repo).execute(id)).success).toBe(true);
  });
});
