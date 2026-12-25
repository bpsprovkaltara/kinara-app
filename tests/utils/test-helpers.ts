/**
 * Test Helpers
 *
 * Utilities for creating test data and mocks.
 */

import { Prisma, PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { BunPasswordHasher } from '@/infrastructure/auth/BunPasswordHasher';
import { addTeamMembership } from '@/application/services/team-membership-writer';

const passwordHasher = new BunPasswordHasher();

type TestPrismaClient = PrismaClient | Prisma.TransactionClient;

const TEST_TEXT_MARKERS = ["TEST", "Test", "HTTP", "Scope", "Uji"];

const testUserWhere = {
  OR: [
    { email: { startsWith: "test-" } },
    { email: { startsWith: "scope-" } },
    { email: { startsWith: "crud-" } },
    { email: { contains: "@test." } },
    { name: { startsWith: "Test " } },
    { name: { startsWith: "Scope " } },
  ],
};

const testUnitKerjaWhere = {
  OR: [
    { code: { startsWith: "UK-TEST" } },
    { code: { startsWith: "SCOPE-" } },
    ...TEST_TEXT_MARKERS.map((marker) => ({ name: { contains: marker } })),
  ],
};

const testPegawaiWhere = {
  OR: [
    { email: { startsWith: "test-" } },
    { email: { startsWith: "scope-" } },
    { email: { startsWith: "crud-" } },
    { email: { contains: "@test." } },
    { nip: { startsWith: "99" } },
    ...TEST_TEXT_MARKERS.map((marker) => ({ namaLengkap: { contains: marker } })),
    { user: testUserWhere },
    { unitKerja: testUnitKerjaWhere },
  ],
};

const testTimWhere = {
  OR: [
    ...TEST_TEXT_MARKERS.map((marker) => ({ name: { contains: marker } })),
    { unitKerja: testUnitKerjaWhere },
  ],
};

const testPeriodeWhere = {
  OR: TEST_TEXT_MARKERS.map((marker) => ({ name: { contains: marker } })),
};

const testIKUWhere = {
  OR: [
    ...TEST_TEXT_MARKERS.map((marker) => ({ code: { contains: marker } })),
    ...TEST_TEXT_MARKERS.map((marker) => ({ name: { contains: marker } })),
    { tim: testTimWhere },
    { periode: testPeriodeWhere },
    { unitKerja: testUnitKerjaWhere },
  ],
};

const testRKKetuaWhere = {
  OR: [
    ...TEST_TEXT_MARKERS.map((marker) => ({ code: { contains: marker } })),
    ...TEST_TEXT_MARKERS.map((marker) => ({ name: { contains: marker } })),
    { iku: testIKUWhere },
    { tim: testTimWhere },
  ],
};

const testProyekWhere = {
  OR: [
    ...TEST_TEXT_MARKERS.map((marker) => ({ code: { contains: marker } })),
    ...TEST_TEXT_MARKERS.map((marker) => ({ name: { contains: marker } })),
    { rkKetua: testRKKetuaWhere },
  ],
};

const testRKAnggotaWhere = {
  OR: [
    ...TEST_TEXT_MARKERS.map((marker) => ({ code: { contains: marker } })),
    ...TEST_TEXT_MARKERS.map((marker) => ({ name: { contains: marker } })),
    { proyek: testProyekWhere },
  ],
};

const testKegiatanWhere = {
  OR: [
    ...TEST_TEXT_MARKERS.map((marker) => ({ code: { contains: marker } })),
    ...TEST_TEXT_MARKERS.map((marker) => ({ name: { contains: marker } })),
    { proyek: testProyekWhere },
  ],
};

const testSiklusPenugasanWhere = {
  OR: [
    { tim: testTimWhere },
    { periodeKinerja: testPeriodeWhere },
  ],
};

const testAktivitasWhere = {
  OR: [
    ...TEST_TEXT_MARKERS.map((marker) => ({ code: { contains: marker } })),
    ...TEST_TEXT_MARKERS.map((marker) => ({ name: { contains: marker } })),
    { rkAnggota: testRKAnggotaWhere },
    { kegiatan: testKegiatanWhere },
    { siklus: testSiklusPenugasanWhere },
    // Aktivitas belum tertaut (M2) tidak punya RK; temukan lewat pemiliknya.
    { pegawai: testPegawaiWhere },
  ],
};

const testBahanWhere = {
  OR: [
    ...TEST_TEXT_MARKERS.map((marker) => ({ judul: { contains: marker } })),
    { unitKerja: testUnitKerjaWhere },
  ],
};

/**
 * Create test user
 */
export const createTestUser = async (prisma: PrismaClient, overrides = {}) => {
  const hashedPassword = await passwordHasher.hash("Test123!");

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
      // Partial unique index menuntut fixture aktif memiliki kode berbeda.
      code: `UK-TEST-${Date.now()}-${Math.floor(Math.random() * 1_000_000)}`,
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
  // Date.now() saja bentrok bila dua pegawai dibuat paralel dalam milidetik yang sama.
  const unique = `${Date.now()}${Math.floor(Math.random() * 1_000_000)}`;

  return prisma.pegawai.create({
    data: {
      userId: currentUserId,
      unitKerjaId,
      role: "PEGAWAI",
      nip: `19${unique.padStart(16, "0")}`,
      namaLengkap: "Test Pegawai",
      email: `test-pegawai-${unique}@example.com`,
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
  const fixtureYear = 100_000 + Math.floor(Math.random() * 1_000_000_000);
  return prisma.periodeKinerja.create({
    data: {
      name: `Test Tahun ${fixtureYear}`,
      // Nilai unik menjaga isolasi fixture setelah partial unique index aktif.
      year: fixtureYear,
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
    role: "KEPALA",
  });

  const tim = await createTestTim(prisma);

  // Add pegawai to tim as ketua
  await addTeamMembership(prisma, {
    timId: tim.id,
    pegawaiId: pegawai.id,
    isKetua: true,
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
 * Membersihkan data buatan test saja, tanpa menyentuh seed atau data manual.
 */
export const cleanupTestData = async (prisma: TestPrismaClient) => {
  const operations = [
    prisma.aktivitasLampiran.deleteMany({ where: { aktivitas: testAktivitasWhere } }),
    prisma.aktivitas.deleteMany({ where: testAktivitasWhere }),
    prisma.siklusPenugasan.deleteMany({ where: testSiklusPenugasanWhere }),
    prisma.timBahan.deleteMany({
      where: { OR: [{ tim: testTimWhere }, { bahan: testBahanWhere }] },
    }),
    prisma.proyekBahan.deleteMany({
      where: { OR: [{ proyek: testProyekWhere }, { bahan: testBahanWhere }] },
    }),
    prisma.kegiatanBahan.deleteMany({
      where: { OR: [{ kegiatan: testKegiatanWhere }, { bahan: testBahanWhere }] },
    }),
    prisma.kegiatan.deleteMany({ where: testKegiatanWhere }),
    prisma.anggotaRKAnggota.deleteMany({
      where: { OR: [{ rkAnggota: testRKAnggotaWhere }, { pegawai: testPegawaiWhere }] },
    }),
    prisma.rKAnggota.deleteMany({ where: testRKAnggotaWhere }),
    prisma.proyekPIC.deleteMany({
      where: { OR: [{ proyek: testProyekWhere }, { pegawai: testPegawaiWhere }] },
    }),
    prisma.proyek.deleteMany({ where: testProyekWhere }),
    prisma.rKKetua.deleteMany({ where: testRKKetuaWhere }),
    prisma.iKU.deleteMany({ where: testIKUWhere }),
    prisma.periodeKinerja.deleteMany({ where: testPeriodeWhere }),
    prisma.anggotaTim.deleteMany({
      where: { OR: [{ tim: testTimWhere }, { pegawai: testPegawaiWhere }] },
    }),
    prisma.tim.deleteMany({ where: testTimWhere }),
    prisma.bahan.deleteMany({ where: testBahanWhere }),
    prisma.pegawai.deleteMany({ where: testPegawaiWhere }),
    prisma.unitKerja.deleteMany({ where: testUnitKerjaWhere }),
    prisma.user.deleteMany({ where: testUserWhere }),
  ];

  if ("$transaction" in prisma) {
    await prisma.$transaction(operations);
    return;
  }

  await Promise.all(operations);
};

const testLaporanBulananWhere = {
  OR: [
    { tim: testTimWhere },
    { pegawai: testPegawaiWhere },
    { periode: testPeriodeWhere },
  ],
};

/**
 * Membersihkan data laporan bulanan test.
 * Dipanggil terpisah karena tabel ini baru (memerlukan migrasi teraplikasi).
 */
export const cleanupLaporanBulananTestData = async (prisma: PrismaClient) => {
  try {
    await (prisma as any).laporanBulanan.deleteMany({ where: testLaporanBulananWhere });
  } catch {
    // Tabel belum ada jika migrasi belum diterapkan — abaikan
  }
};
