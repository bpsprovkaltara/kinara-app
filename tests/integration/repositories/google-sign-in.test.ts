/**
 * Login Google terhadap PostgreSQL sungguhan: pencocokan email tanpa membedakan huruf besar,
 * eligibility sama dengan auth(), tautan akun, dan adapter yang tidak menyimpan token Google.
 */
import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { PrismaAdapter } from '@auth/prisma-adapter';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { guardAdapter, isGoogleSignInAllowed, loadSessionPegawai } from '@/infrastructure/auth/google-sign-in';
import { createOrgFixture, type OrgFixture } from '../../utils/route-harness';
import { deleteAllTestData } from '../../utils/delete-all-test-data';

const prisma = new PrismaClient();
let fx: OrgFixture;
const attempt = (email: string, providerAccountId = `sub-${email}`) => ({
  providerAccountId, email, emailVerified: true, hostedDomain: 'bps.go.id',
});

beforeAll(async () => {
  fx = await createOrgFixture(prisma, 'GoogleLogin');
});

afterAll(async () => {
  await deleteAllTestData(prisma);
  await prisma.$disconnect();
});

describe('isGoogleSignInAllowed', () => {
  it('meloloskan pegawai aktif walau kapitalisasi email berbeda', async () => {
    const user = await prisma.user.findUniqueOrThrow({ where: { id: fx.anggota.userId } });
    expect(await isGoogleSignInAllowed(prisma, attempt(user.email.toUpperCase()), 'bps.go.id')).toBe(true);
    expect(await isGoogleSignInAllowed(prisma, attempt('tidak-terdaftar@bps.go.id'), null)).toBe(false);
  });

  it('menolak user nonaktif, pegawai tidak AKTIF, dan user terhapus', async () => {
    const outsider = await prisma.user.findUniqueOrThrow({ where: { id: fx.outsider.userId } });
    await prisma.user.update({ where: { id: outsider.id }, data: { isActive: false } });
    expect(await isGoogleSignInAllowed(prisma, attempt(outsider.email), null)).toBe(false);
    await prisma.user.update({ where: { id: outsider.id }, data: { isActive: true } });
    await prisma.pegawai.update({ where: { id: fx.outsider.id }, data: { status: 'PENSIUN' } });
    expect(await isGoogleSignInAllowed(prisma, attempt(outsider.email), null)).toBe(false);
  });

  it('akun Google yang sudah tertaut dicek lewat pemilik tautannya', async () => {
    const ketua = await prisma.user.findUniqueOrThrow({ where: { id: fx.ketua.userId } });
    await prisma.account.create({ data: { userId: ketua.id, type: 'oidc', provider: 'google', providerAccountId: 'sub-ketua' } });
    expect(await isGoogleSignInAllowed(prisma, attempt('email-google-lain@gmail.com', 'sub-ketua'), null)).toBe(true);
    await prisma.user.update({ where: { id: ketua.id }, data: { deletedAt: new Date() } });
    expect(await isGoogleSignInAllowed(prisma, attempt(ketua.email, 'sub-ketua'), null)).toBe(false);
    await prisma.user.update({ where: { id: ketua.id }, data: { deletedAt: null } });
  });
});

describe('guardAdapter dengan PrismaAdapter', () => {
  it('menemukan user tanpa membedakan huruf besar, tidak membuat user, dan tidak menyimpan token', async () => {
    const adapter = guardAdapter(PrismaAdapter(prisma as never), prisma);
    const user = await prisma.user.findUniqueOrThrow({ where: { id: fx.atasan.userId } });
    expect((await adapter.getUserByEmail!(user.email.toUpperCase()))?.id).toBe(user.id);
    await expect(adapter.createUser!({ id: 'x', email: 'baru@gmail.com', emailVerified: null })).rejects.toThrow();
    expect(await prisma.user.count({ where: { email: 'baru@gmail.com' } })).toBe(0);

    await adapter.linkAccount!({
      userId: user.id, type: 'oidc', provider: 'google', providerAccountId: 'sub-atasan',
      access_token: 'at-rahasia', id_token: 'id-rahasia', token_type: 'bearer', scope: 'openid email profile',
    });
    const account = await prisma.account.findUniqueOrThrow({
      where: { provider_providerAccountId: { provider: 'google', providerAccountId: 'sub-atasan' } },
    });
    expect(account).toMatchObject({ userId: user.id, access_token: null, id_token: null, refresh_token: null, scope: 'openid email profile' });
  });

  it('loadSessionPegawai memberi shape pegawai yang sama dengan login password', async () => {
    const pegawai = await loadSessionPegawai(prisma, fx.kepala.userId);
    expect(pegawai).toMatchObject({ id: fx.kepala.id, role: 'KEPALA', unitKerja: { id: fx.unit.id } });
    expect(await loadSessionPegawai(prisma, '00000000-0000-0000-0000-000000000000')).toBeNull();
  });
});
