/**
 * Test Helpers
 *
 * Utilities for creating test data and mocks.
 */

import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { hash } from "bcryptjs";

/**
 * Create test user
 */
export const createTestUser = async (prisma: PrismaClient, overrides = {}) => {
  const hashedPassword = await hash("Test123!", 10);

  return prisma.user.create({
    data: {
      email: `test-${Date.now()}-${Math.floor(Math.random() * 1000)}@example.com`,
      name: "Test User",
      password: hashedPassword,
      isActive: true,
      ...overrides,
    },
  });
};

/**
 * Create test unit kerja
 */
export const createTestUnitKerja = async (
  prisma: PrismaClient,
  overrides = {},
) => {
  return prisma.unitKerja.create({
    data: {
      code: "UK-TEST",
      name: "Unit Kerja Test",
      ...overrides,
    },
  });
};

/**
 * Create test pegawai
 */
export const createTestPegawai = async (
  prisma: PrismaClient,
  userId?: string,
  overrides: Record<string, any> = {},
) => {
  let currentUserId = userId;
  if (!currentUserId) {
    const user = await createTestUser(prisma);
    currentUserId = user.id;
  }

  let unitKerjaId = overrides.unitKerjaId;
  if (!unitKerjaId) {
    const unitKerja = await createTestUnitKerja(prisma);
    unitKerjaId = unitKerja.id;
  }

  const { unitKerjaId: _, ...rest } = overrides;

  return prisma.pegawai.create({
    data: {
      userId: currentUserId,
      unitKerjaId,
      role: "PEGAWAI",
      nip: `19${Date.now().toString().padStart(16, "0")}`,
      namaLengkap: "Test Pegawai",
      email: `test-pegawai-${Date.now()}@example.com`,
      jabatan: "Kepala",
      jenisJabatan: "JPT",
      golongan: "IV/a",
      tanggalMasuk: new Date("2020-01-01"),
      status: "AKTIF",
      ...rest,
    },
  });
};

/**
 * Create test tim
 */
export const createTestTim = async (
  prisma: PrismaClient,
  overrides = {},
) => {
  return prisma.tim.create({
    data: {
      name: "Test Tim",
      description: "Test team description",
      isActive: true,
      ...overrides,
    },
  });
};

/**
 * Create test periode kinerja
 */
export const createTestPeriode = async (
  prisma: PrismaClient,
  overrides = {},
) => {
  return prisma.periodeKinerja.create({
    data: {
      name: "Tahun 2026",
      year: 2026,
      jenis: "TAHUNAN",
      status: "AKTIF",
      isActive: true,
      startDate: new Date("2026-01-01"),
      endDate: new Date("2026-12-31"),
      ...overrides,
    },
  });
};

/**
 * Create complete test hierarchy
 * Returns: { user, pegawai, tim, periode, unitKerja, iku, rkKetua, proyek }
 */
export const createTestHierarchy = async (prisma: PrismaClient) => {
  const user = await createTestUser(prisma);
  const unitKerja = await createTestUnitKerja(prisma);

  const pegawai = await createTestPegawai(prisma, user.id, {
    unitKerjaId: unitKerja.id,
    role: "PPK",
  });

  const tim = await createTestTim(prisma);

  // Add pegawai to tim as ketua
  await prisma.anggotaTim.create({
    data: {
      timId: tim.id,
      pegawaiId: pegawai.id,
      isKetua: true,
    },
  });

  const periode = await createTestPeriode(prisma);

  const iku = await prisma.iKU.create({
    data: {
      periodeId: periode.id,
      timId: tim.id,
      code: "IKU-TEST-01",
      name: "Test IKU",
      target: 100,
      sortOrder: 1,
    },
  });

  const rkKetua = await prisma.rKKetua.create({
    data: {
      ikuId: iku.id,
      timId: tim.id,
      code: "RKK-TEST-01",
      name: "Test RK Ketua",
      status: "DRAFT",
    },
  });

  const proyek = await prisma.proyek.create({
    data: {
      rkKetuaId: rkKetua.id,
      code: "PRJ-TEST-01",
      name: "Test Proyek",
      description: "Test project description",
      status: "DRAFT",
      startDate: new Date("2026-01-01"),
      endDate: new Date("2026-12-31"),
      pics: {
        create: { pegawaiId: pegawai.id, isPrimary: true },
      },
    },
    include: { pics: true },
  });

  return {
    user,
    pegawai,
    tim,
    periode,
    unitKerja,
    iku,
    rkKetua,
    proyek,
  };
};

/**
 * Cleanup test data
 */
export const cleanupTestData = async (prisma: PrismaClient) => {
  await prisma.$transaction([
    prisma.aktivitasLampiran.deleteMany(),
    prisma.aktivitas.deleteMany(),
    prisma.siklusPenugasan.deleteMany(),
    prisma.proyekBahan.deleteMany(),
    prisma.kegiatanBahan.deleteMany(),
    prisma.kegiatan.deleteMany(),
    prisma.anggotaRKAnggota.deleteMany(),
    prisma.rKAnggota.deleteMany(),
    prisma.proyekPIC.deleteMany(),
    prisma.proyek.deleteMany(),
    prisma.rKKetua.deleteMany(),
    prisma.iKU.deleteMany(),
    prisma.periodeKinerja.deleteMany(),
    prisma.anggotaTim.deleteMany(),
    prisma.tim.deleteMany(),
    prisma.bahan.deleteMany(),
    prisma.jabatan.deleteMany(),
    prisma.wilayah.deleteMany(),
    prisma.pegawai.deleteMany(),
    prisma.unitKerja.deleteMany(),
    prisma.user.deleteMany(),
  ]);
};
