/**
 * Test Helpers
 *
 * Utilities for creating test data and mocks.
 */

import { PrismaClient } from '@prisma/client';
import { hash } from 'bcryptjs';

/**
 * Create test user
 */
export const createTestUser = async (prisma: PrismaClient, overrides = {}) => {
  const hashedPassword = await hash('Test123!', 10);

  return prisma.user.create({
    data: {
      email: 'test@example.com',
      name: 'Test User',
      password: hashedPassword,
      isActive: true,
      ...overrides,
    },
  });
};

/**
 * Create test organization
 */
export const createTestOrganization = async (prisma: PrismaClient, overrides = {}) => {
  return prisma.organization.create({
    data: {
      name: 'Test Organization',
      slug: 'test-org',
      timezone: 'Asia/Jakarta',
      ...overrides,
    },
  });
};

/**
 * Create test pegawai
 */
export const createTestPegawai = async (
  prisma: PrismaClient,
  userId: string,
  orgId: string,
  overrides = {}
) => {
  const unitKerja = await prisma.unitKerja.create({
    data: {
      organizationId: orgId,
      code: 'UK-TEST',
      name: 'Unit Kerja Test',
      level: 1,
    },
  });

  return prisma.pegawai.create({
    data: {
      userId,
      organizationId: orgId,
      unitKerjaId: unitKerja.id,
      nip: '199999999999999999',
      namaLengkap: 'Test Pegawai',
      email: 'test-pegawai@example.com',
      jabatan: 'Kepala',
      jenisJabatan: 'JPT',
      golongan: 'IV/a',
      tanggalMasuk: new Date('2020-01-01'),
      status: 'AKTIF',
      ...overrides,
    },
  });
};

/**
 * Create test tim
 */
export const createTestTim = async (
  prisma: PrismaClient,
  orgId: string,
  overrides = {}
) => {
  return prisma.tim.create({
    data: {
      organizationId: orgId,
      name: 'Test Tim',
      description: 'Test team description',
      isActive: true,
      ...overrides,
    },
  });
};

/**
 * Create test RK JPT
 */
export const createTestRKJPT = async (
  prisma: PrismaClient,
  pegawaiId: string,
  orgId: string,
  periodeId: string,
  unitKerjaId: string,
  overrides = {}
) => {
  return prisma.rKJPT.create({
    data: {
      pegawaiId,
      organizationId: orgId,
      periodeId,
      unitKerjaId,
      code: 'RKJPT-TEST-01',
      name: 'Test RK JPT',
      ...overrides,
    },
  });
};

/**
 * Create test IKI JPT
 */
export const createTestIKIJPT = async (
  prisma: PrismaClient,
  rkJptId: string,
  orgId: string,
  periodeId: string,
  overrides = {}
) => {
  return prisma.iKIJPT.create({
    data: {
      rkJptId,
      organizationId: orgId,
      periodeId,
      code: 'IKIJPT-TEST-01',
      name: 'Test IKI JPT',
      description: 'Test IKI JPT description',
      target: 100,
      ...overrides,
    },
  });
};

/**
 * Create test periode kinerja
 */
export const createTestPeriode = async (
  prisma: PrismaClient,
  orgId: string,
  overrides = {}
) => {
  return prisma.periodeKinerja.create({
    data: {
      organizationId: orgId,
      name: 'Tahun 2026',
      year: 2026,
      jenis: 'TAHUNAN',
      status: 'AKTIF',
      isActive: true,
      startDate: new Date('2026-01-01'),
      endDate: new Date('2026-12-31'),
      ...overrides,
    },
  });
};

/**
 * Create complete test hierarchy
 * Returns: { user, org, pegawai, tim, periode, unitKerja, rkJpt, ikiJpt, rkKetua, proyek }
 */
export const createTestHierarchy = async (prisma: PrismaClient) => {
  const user = await createTestUser(prisma);
  const org = await createTestOrganization(prisma);

  // Create organization member
  await prisma.organizationMember.create({
    data: {
      userId: user.id,
      organizationId: org.id,
      role: 'PPK',
      isActive: true,
    },
  });

  const pegawai = await createTestPegawai(prisma, user.id, org.id);
  const tim = await createTestTim(prisma, org.id);

  // Add pegawai to tim as ketua
  await prisma.anggotaTim.create({
    data: {
      timId: tim.id,
      pegawaiId: pegawai.id,
      isKetua: true,
    },
  });

  const periode = await createTestPeriode(prisma, org.id);

  // Get unit kerja (created by createTestPegawai)
  const unitKerja = await prisma.unitKerja.findFirst({
    where: { organizationId: org.id },
  });

  const rkJpt = await createTestRKJPT(prisma, pegawai.id, org.id, periode.id, unitKerja!.id);
  const ikiJpt = await createTestIKIJPT(prisma, rkJpt.id, org.id, periode.id);

  const rkKetua = await prisma.rKKetua.create({
    data: {
      ikiJptId: ikiJpt.id,
      timId: tim.id,
      code: 'RKK-TEST-01',
      name: 'Test RK Ketua',
      status: 'DRAFT',
    },
  });

  const proyek = await prisma.proyek.create({
    data: {
      rkKetuaId: rkKetua.id,
      picId: pegawai.id,
      code: 'PRJ-TEST-01',
      name: 'Test Proyek',
      description: 'Test project description',
      status: 'DRAFT',
      startDate: new Date('2026-01-01'),
      endDate: new Date('2026-12-31'),
    },
  });

  return {
    user,
    org,
    pegawai,
    tim,
    periode,
    unitKerja: unitKerja!,
    rkJpt,
    ikiJpt,
    rkKetua,
    proyek,
  };
};

/**
 * Cleanup test data
 */
export const cleanupTestData = async (prisma: PrismaClient) => {
  await prisma.$transaction([
    prisma.taskItem.deleteMany(),
    prisma.iKIAnggota.deleteMany(),
    prisma.rKAnggota.deleteMany(),
    prisma.proyek.deleteMany(),
    prisma.rKKetua.deleteMany(),
    prisma.iKIJPT.deleteMany(),
    prisma.rKJPT.deleteMany(),
    prisma.periodeKinerja.deleteMany(),
    prisma.anggotaTim.deleteMany(),
    prisma.tim.deleteMany(),
    prisma.pegawai.deleteMany(),
    prisma.unitKerja.deleteMany(),
    prisma.organizationMember.deleteMany(),
    prisma.organization.deleteMany(),
    prisma.user.deleteMany(),
  ]);
};
