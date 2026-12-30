import { describe, expect, it, vi } from 'bun:test';

process.env.AUTH_GOOGLE_ID = 'google-client';
process.env.AUTH_GOOGLE_SECRET = 'google-secret';
process.env.ALLOWED_GOOGLE_HD = 'BPS.go.id';

const db = {
  account: { findUnique: vi.fn() },
  user: { findFirst: vi.fn() },
};
vi.mock('@/infrastructure/database/prisma/client', () => ({ prisma: db }));

const { authConfig } = await import('@/infrastructure/auth/auth.config');

type SignIn = NonNullable<NonNullable<typeof authConfig.callbacks>['signIn']>;
type Jwt = NonNullable<NonNullable<typeof authConfig.callbacks>['jwt']>;
const signIn = (args: Record<string, unknown>) => (authConfig.callbacks!.signIn as SignIn)(args as never);
const jwt = (args: Record<string, unknown>) => (authConfig.callbacks!.jwt as Jwt)(args as never);
const googleAccount = { provider: 'google', providerAccountId: 'sub-1', type: 'oidc' };
const profile = { email: 'Pegawai@bps.go.id', email_verified: true, hd: 'bps.go.id' };

describe('authConfig Google provider', () => {
  it('tanpa ACCOUNTS_SSO_ENABLED tidak mendaftarkan Accounts dan sesi tetap 30 hari', () => {
    expect(authConfig.providers.map((p) => (p as { id?: string }).id)).toEqual(['credentials', 'google']);
    expect(authConfig.session?.maxAge).toBe(30 * 24 * 60 * 60);
  });

  it('mendaftarkan Google dengan scope login saja, pilih akun, dan petunjuk domain', () => {
    const google = authConfig.providers.find((p) => (p as { id?: string }).id === 'google') as unknown as {
      options: { clientId: string; allowDangerousEmailAccountLinking: boolean; authorization: { params: Record<string, string> } };
    };
    expect(google.options.clientId).toBe('google-client');
    expect(google.options.allowDangerousEmailAccountLinking).toBe(true);
    expect(google.options.authorization.params).toEqual({ scope: 'openid email profile', prompt: 'select_account', hd: 'bps.go.id' });
  });

  it('meloloskan credentials dan menolak Google tanpa profil, email tak terverifikasi, atau domain lain', async () => {
    expect(await signIn({ account: { provider: 'credentials' } })).toBe(true);
    expect(await signIn({ account: googleAccount })).toBe(false);
    expect(await signIn({ account: googleAccount, profile: { ...profile, email_verified: false } })).toBe(false);
    expect(await signIn({ account: googleAccount, profile: { ...profile, hd: 'gmail.com' } })).toBe(false);
    expect(await signIn({ account: googleAccount, profile: { ...profile, hd: undefined } })).toBe(false);
    expect(db.user.findFirst).not.toHaveBeenCalled();
  });

  it('hanya meloloskan user Kinara yang layak, lewat tautan akun atau email', async () => {
    db.account.findUnique.mockResolvedValueOnce(null);
    db.user.findFirst.mockResolvedValueOnce({ id: 'user-1' });
    expect(await signIn({ account: googleAccount, profile })).toBe(true);
    expect(db.user.findFirst.mock.calls.at(-1)![0].where).toMatchObject({
      email: { equals: 'Pegawai@bps.go.id', mode: 'insensitive' }, isActive: true, pegawai: { status: { in: ['AKTIF', 'CUTI'] }, deletedAt: null },
    });

    db.account.findUnique.mockResolvedValueOnce({ userId: 'user-linked' });
    db.user.findFirst.mockResolvedValueOnce(null);
    expect(await signIn({ account: googleAccount, profile })).toBe(false);
    expect(db.user.findFirst.mock.calls.at(-1)![0].where).toMatchObject({ id: 'user-linked', isActive: true });
  });

  it('jwt memuat pegawai untuk user dari Google dan mempertahankan pegawai dari password', async () => {
    const pegawai = { id: 'pg-1', nip: '1', namaLengkap: 'A', jabatan: 'Pranata', role: 'PEGAWAI' };
    expect(await jwt({ token: {}, user: { id: 'user-1', pegawai } })).toMatchObject({ id: 'user-1', pegawai });

    db.user.findFirst.mockResolvedValueOnce({ pegawai });
    expect(await jwt({ token: {}, user: { id: 'user-2' } })).toMatchObject({ id: 'user-2', pegawai });
    db.user.findFirst.mockResolvedValueOnce(null);
    expect((await jwt({ token: {}, user: { id: 'user-3' } })).pegawai).toBeUndefined();
    expect(await jwt({ token: { id: 'tetap' } })).toEqual({ id: 'tetap' });
  });
});
