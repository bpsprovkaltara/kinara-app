/**
 * Akun uji seragam (TESTING.md workspace §4): satu akun per OrganizationRole
 * plus akun negatif `nonaktif`, `tanpaunit`, dan `pegawai2` (role PEGAWAI di
 * unit lain). Sumber tunggal untuk seed dev (`prisma/seed.ts`), seed test
 * (`tests/global-setup.ts`), dan E2E. Semua data fiktif.
 */
import type { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { BunPasswordHasher } from '@/infrastructure/auth/BunPasswordHasher';

const passwordHasher = new BunPasswordHasher();

/** Bukan rahasia: sandi bersama semua akun uji. */
export const TEST_PASSWORD = process.env.TEST_PASSWORD || 'Test1234!';

type Role = 'SUPER_ADMIN' | 'KEPALA' | 'UMUM' | 'PEGAWAI' | 'AUDITOR';

export interface TestAccountFixture {
  key: string;
  email: string;
  name: string;
  /** `null`: akun tanpa data Pegawai, jadi tanpa unit kerja. */
  role: Role | null;
  unit: 'A' | 'B';
  nip: string;
  active: boolean;
}

export const TEST_UNITS = {
  A: { name: 'Unit Uji A', code: 'UJI-A', slug: 'uji-a' },
  B: { name: 'Unit Uji B', code: 'UJI-B', slug: 'uji-b' },
} as const;

const ROLE_ACCOUNTS: Array<[key: string, role: Role, name: string]> = [
  ['kepala', 'KEPALA', 'Uji Kepala'],
  ['umum', 'UMUM', 'Uji Bagian Umum'],
  // Atasan langsung (Pegawai.atasanId) pegawai lain; bukan role tersendiri.
  ['atasan', 'PEGAWAI', 'Uji Atasan'],
  ['pegawai', 'PEGAWAI', 'Uji Pegawai'],
  ['auditor', 'AUDITOR', 'Uji Auditor'],
  // Paling akhir agar NIP akun lain tidak bergeser.
  ['superadmin', 'SUPER_ADMIN', 'Uji Super Admin'],
];

// NIP 18 digit yang jelas palsu: tanggal lahir 1900-01-01, urutan per akun.
const fakeNip = (seq: number) => `190001012000011${String(seq).padStart(3, '0')}`;

export const TEST_ACCOUNTS: TestAccountFixture[] = [
  ...ROLE_ACCOUNTS.map(([key, role, name], index) => ({
    key,
    email: `${key}@test.local`,
    name,
    role,
    unit: 'A' as const,
    nip: fakeNip(index + 1),
    active: true,
  })),
  { key: 'nonaktif', email: 'nonaktif@test.local', name: 'Uji Nonaktif', role: 'PEGAWAI', unit: 'A', nip: fakeNip(901), active: false },
  { key: 'tanpaunit', email: 'tanpaunit@test.local', name: 'Uji Tanpa Unit', role: null, unit: 'A', nip: fakeNip(902), active: true },
  { key: 'pegawai2', email: 'pegawai2@test.local', name: 'Uji Pegawai 2', role: 'PEGAWAI', unit: 'B', nip: fakeNip(903), active: true },
];

/** Upsert unit uji dan akun uji; aman dijalankan berulang. */
export async function seedTestAccounts(prisma: PrismaClient) {
  const unitIds = {} as Record<keyof typeof TEST_UNITS, string>;
  for (const [key, unit] of Object.entries(TEST_UNITS) as Array<[keyof typeof TEST_UNITS, (typeof TEST_UNITS)['A' | 'B']]>) {
    const row = await prisma.unitKerja.upsert({
      where: { slug: unit.slug },
      update: { name: unit.name, code: unit.code, deletedAt: null },
      create: { ...unit },
    });
    unitIds[key] = row.id;
  }

  // Satu hash untuk semua akun: sandinya sama, bcrypt mahal.
  const password = await passwordHasher.hash(TEST_PASSWORD);
  const atasanEmail = 'atasan@test.local';
  let atasanPegawaiId: string | null = null;

  // Atasan diproses sebelum pegawai karena urutan ROLE_ACCOUNTS.
  for (const account of TEST_ACCOUNTS) {
    const user = await prisma.user.upsert({
      where: { email: account.email },
      update: { password, name: account.name, isActive: account.active, deletedAt: null },
      create: { email: account.email, password, name: account.name, isActive: account.active, emailVerified: new Date() },
    });
    if (!account.role) {
      await prisma.pegawai.deleteMany({ where: { userId: user.id } });
      continue;
    }

    const data = {
      unitKerjaId: unitIds[account.unit],
      role: account.role,
      nip: account.nip,
      namaLengkap: account.name,
      email: account.email,
      jabatan: `Jabatan ${account.name}`,
      jenisJabatan: 'PELAKSANA' as const,
      golongan: 'III/a',
      tanggalMasuk: new Date('2020-01-01T00:00:00.000Z'),
      status: account.active ? ('AKTIF' as const) : ('NON_AKTIF' as const),
      atasanId: account.role === 'PEGAWAI' && account.unit === 'A' && account.email !== atasanEmail ? atasanPegawaiId : null,
      deletedAt: null,
    };
    const pegawai: { id: string } = await prisma.pegawai.upsert({
      where: { userId: user.id },
      update: data,
      create: { userId: user.id, ...data },
    });
    if (account.email === atasanEmail) atasanPegawaiId = pegawai.id;
  }
}
