/**
 * Fixture integration M2 (aktivitas belum tertaut). Semua nama memuat penanda
 * "Test" agar `cleanupTestData` membersihkannya; periode memakai tahun acak
 * dari `createTestPeriode` sehingga tidak bentrok dengan suite lain.
 */
import type { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import {
  createTestPegawai,
  createTestPeriode,
  createTestUnitKerja,
  createTestUser,
} from '../../utils/test-helpers';
import { addTeamMembership } from '@/application/services/team-membership-writer';

let seq = 0;
function uniq(): string {
  seq += 1;
  return `${Date.now()}${seq}${Math.floor(Math.random() * 1000)}`;
}

export type M2Pegawai = {
  id: string;
  userId: string;
  role: string;
  unitKerja: { id: string; code: string; name: string };
};

export async function createM2Base(prisma: PrismaClient) {
  const unitKerja = await createTestUnitKerja(prisma, { name: 'Unit Kerja Test M2' });
  const periode = await createTestPeriode(prisma);
  return {
    unitKerja: { id: unitKerja.id, code: unitKerja.code, name: unitKerja.name },
    periode: { id: periode.id },
  };
}

export async function createM2Pegawai(
  prisma: PrismaClient,
  unitKerja: { id: string; code: string; name: string },
  role = 'PEGAWAI',
  overrides: Record<string, unknown> = {},
): Promise<M2Pegawai> {
  const key = uniq();
  const user = await createTestUser(prisma, {
    email: `test-m2-${key}@example.com`,
    name: `Test M2 ${key}`,
  });
  const pegawai = await createTestPegawai(prisma, user.id, {
    unitKerjaId: unitKerja.id,
    role,
    nip: `99${key.slice(-16).padStart(16, '0')}`,
    email: `test-m2-pegawai-${key}@example.com`,
    namaLengkap: `Test Pegawai M2 ${key}`,
    ...overrides,
  });
  return { id: pegawai.id, userId: user.id, role, unitKerja };
}

export async function createM2Tim(
  prisma: PrismaClient,
  unitKerjaId: string,
  periodeId: string,
  members: Array<{ pegawaiId: string; isKetua?: boolean }>,
) {
  const tim = await prisma.tim.create({
    data: { name: `Test Tim M2 ${uniq()}`, unitKerjaId, periodeId, isActive: true },
  });
  for (const member of members) {
    await addTeamMembership(prisma, { timId: tim.id, pegawaiId: member.pegawaiId, isKetua: member.isKetua ?? false });
  }
  return { id: tim.id };
}

/** Graf RK lengkap untuk aktivitas tertaut: IKU → RK Ketua → Proyek → RK Anggota (+ Kegiatan). */
export async function createM2RkGraph(
  prisma: PrismaClient,
  input: { timId: string; unitKerjaId: string; periodeId: string; anggotaPegawaiId: string },
) {
  const key = uniq();
  const iku = await prisma.iKU.create({
    data: {
      periodeId: input.periodeId,
      timId: input.timId,
      unitKerjaId: input.unitKerjaId,
      code: `IKU-TEST-M2-${key}`,
      name: `IKU Test M2 ${key}`,
      target: 100,
    },
  });
  const rkKetua = await prisma.rKKetua.create({
    data: {
      ikuId: iku.id,
      timId: input.timId,
      code: `RKK-TEST-M2-${key}`,
      name: `RK Ketua Test M2 ${key}`,
      status: 'DRAFT',
    },
  });
  const proyek = await prisma.proyek.create({
    data: {
      rkKetuaId: rkKetua.id,
      code: `PRJ-TEST-M2-${key}`,
      name: `Proyek Test M2 ${key}`,
      status: 'BERJALAN',
      startDate: new Date('2026-01-01'),
      endDate: new Date('2026-12-31'),
    },
  });
  const rkAnggota = await prisma.rKAnggota.create({
    data: {
      proyekId: proyek.id,
      code: `RKA-TEST-M2-${key}`,
      name: `RK Anggota Test M2 ${key}`,
      status: 'DRAFT',
      anggota: { create: { pegawaiId: input.anggotaPegawaiId } },
    },
  });
  const kegiatan = await prisma.kegiatan.create({
    data: { proyekId: proyek.id, code: `KEG-TEST-M2-${key}`, name: `Kegiatan Test M2 ${key}` },
  });
  return {
    ikuId: iku.id,
    rkKetuaId: rkKetua.id,
    proyekId: proyek.id,
    rkAnggotaId: rkAnggota.id,
    kegiatanId: kegiatan.id,
  };
}

export async function createM2Siklus(prisma: PrismaClient, timId: string, periodeId: string) {
  const siklus = await prisma.siklusPenugasan.create({
    data: {
      timId,
      periodeKinerjaId: periodeId,
      jenis: 'BULANAN',
      startDate: new Date('2026-06-01'),
      endDate: new Date('2026-06-30'),
      status: 'DRAFT',
    },
  });
  return { id: siklus.id };
}

/** Session NextAuth tiruan (bentuk sama dengan list-scope-routes-http.test.ts). */
export function sessionFor(p: M2Pegawai) {
  return {
    user: {
      id: p.userId,
      email: `${p.id}@example.com`,
      name: p.role,
      pegawai: {
        id: p.id,
        nip: '199001012020121001',
        namaLengkap: p.role,
        jabatan: 'Statistisi',
        role: p.role,
        unitKerja: p.unitKerja,
      },
    },
  };
}
