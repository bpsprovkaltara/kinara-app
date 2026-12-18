/**
 * Integrasi akun uji seragam: seed idempoten dan login lewat use case
 * credentials yang sama dengan web/mobile.
 */
import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { authenticateCredentials } from '@/core/use-cases/auth/AuthenticateCredentials';
import { BunPasswordHasher } from '@/infrastructure/auth/BunPasswordHasher';
import { seedTestAccounts, TEST_ACCOUNTS, TEST_PASSWORD, TEST_UNITS } from '../../../prisma/seeds/test-accounts';
import { deleteAllTestData } from '../../utils/delete-all-test-data';

const prisma = new PrismaClient();
const emails = TEST_ACCOUNTS.map((account) => account.email);
const login = (email: string) => authenticateCredentials({ email, password: TEST_PASSWORD }, new BunPasswordHasher(), prisma);

beforeAll(async () => {
  await deleteAllTestData(prisma);
});

afterAll(async () => {
  await deleteAllTestData(prisma);
  await prisma.$disconnect();
});

describe('seedTestAccounts', () => {
  it('dua kali dijalankan tidak membuat duplikat', async () => {
    await seedTestAccounts(prisma);
    await seedTestAccounts(prisma);
    expect(await prisma.user.count({ where: { email: { in: emails } } })).toBe(TEST_ACCOUNTS.length);
    expect(await prisma.pegawai.count({ where: { email: { in: emails } } })).toBe(TEST_ACCOUNTS.length - 1);
    const slugs = Object.values(TEST_UNITS).map((unit) => unit.slug);
    expect(await prisma.unitKerja.count({ where: { slug: { in: slugs } } })).toBe(slugs.length);
  });

  it('setiap akun role bisa login dengan TEST_PASSWORD', async () => {
    for (const account of TEST_ACCOUNTS.filter((row) => row.active && row.role)) {
      expect((await login(account.email))?.pegawai.role, account.email).toBe(account.role);
    }
  });

  it('nonaktif dan tanpaunit ditolak, pegawai2 di unit lain', async () => {
    expect(await login('nonaktif@test.local')).toBeNull();
    expect(await login('tanpaunit@test.local')).toBeNull();
    const pegawai = await login('pegawai@test.local');
    const pegawai2 = await login('pegawai2@test.local');
    expect(pegawai2?.pegawai.role).toBe('PEGAWAI');
    expect(pegawai2?.pegawai.unitKerja.id).not.toBe(pegawai?.pegawai.unitKerja.id);
  });
});
