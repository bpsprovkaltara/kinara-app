/**
 * Integration test — race generateNextCode pada create paralel (plan 011).
 *
 * Membuktikan code-gen + insert atomik dalam $transaction + retry P2002:
 * dua create bersamaan pada parent sama (2 ronde, 4 create) menghasilkan
 * kode unik tanpa kegagalan, untuk template Aktivitas (punya ForTx bawaan)
 * dan Kegiatan (template generik hasil plan).
 */
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { PrismaClient } from "@/infrastructure/database/prisma/generated-client";
import { createTestHierarchy, cleanupTestData } from "../utils/test-helpers";

import { PrismaAktivitasRepository } from "@/infrastructure/database/repositories/PrismaAktivitasRepository";
import { PrismaKegiatanRepository } from "@/infrastructure/database/repositories/PrismaKegiatanRepository";

const prisma = new PrismaClient();
let h: Awaited<ReturnType<typeof createTestHierarchy>>;
let rkAnggotaId: string;

describe("codegen race — create paralel menghasilkan kode unik", () => {
  beforeAll(async () => {
    await cleanupTestData(prisma);
    h = await createTestHierarchy(prisma);
    // RK anggota fixture; code non-numerik agar generateNextCode mulai dari -01.
    const rk = await prisma.rKAnggota.create({
      data: {
        proyekId: h.proyek.id,
        code: "RKA-RACE-SEED",
        name: "Race RKAnggota Test",
        status: "DRAFT",
        anggota: { create: { pegawaiId: h.pegawai.id } },
      },
    });
    rkAnggotaId = rk.id;
  });

  afterAll(async () => {
    await cleanupTestData(prisma);
    await prisma.$disconnect();
  });

  it("aktivitas: 4 create paralel (2 ronde) pada rkAnggota sama — semua sukses, kode unik", async () => {
    const repo = new PrismaAktivitasRepository(prisma);
    const payload = { rkAnggotaId, name: "Race Aktivitas Test" };

    const [a1, a2] = await Promise.all([repo.create(payload), repo.create(payload)]);
    const [a3, a4] = await Promise.all([repo.create(payload), repo.create(payload)]);

    const codes = [a1.code, a2.code, a3.code, a4.code];
    expect(new Set(codes).size).toBe(4);
    for (const c of codes) expect(c).toMatch(/^AKT-\d+$/);
  });

  it("kegiatan: 4 create paralel (2 ronde) pada proyek sama — semua sukses, kode unik", async () => {
    const repo = new PrismaKegiatanRepository(prisma);
    const payload = { proyekId: h.proyek.id, name: "Race Kegiatan Test" };

    const [k1, k2] = await Promise.all([repo.create(payload), repo.create(payload)]);
    const [k3, k4] = await Promise.all([repo.create(payload), repo.create(payload)]);

    const codes = [k1.code, k2.code, k3.code, k4.code];
    expect(new Set(codes).size).toBe(4);
    for (const c of codes) expect(c).toMatch(/^KEG-\d+$/);
  });
});
