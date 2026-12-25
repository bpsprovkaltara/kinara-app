import { describe, expect, it, vi } from 'bun:test';
import { getGoogleSignInConfig, guardAdapter } from '@/infrastructure/auth/google-sign-in';
import { googleSignInErrorMessage } from '@/presentation/components/auth/google-sign-in-message';

describe('getGoogleSignInConfig', () => {
  it('mati tanpa client ID atau secret, dan menormalkan domain', () => {
    expect(getGoogleSignInConfig({})).toBeNull();
    expect(getGoogleSignInConfig({ AUTH_GOOGLE_ID: 'id' })).toBeNull();
    expect(getGoogleSignInConfig({ AUTH_GOOGLE_ID: 'id', AUTH_GOOGLE_SECRET: ' s ' })).toEqual({ clientId: 'id', clientSecret: 's', allowedDomain: null });
    expect(getGoogleSignInConfig({ AUTH_GOOGLE_ID: 'id', AUTH_GOOGLE_SECRET: 's', ALLOWED_GOOGLE_HD: ' BPS.go.id ' })?.allowedDomain).toBe('bps.go.id');
  });
});

describe('guardAdapter', () => {
  const base = { linkAccount: vi.fn(async () => undefined), getUser: vi.fn() };

  it('mencocokkan email tanpa membedakan huruf besar dan menolak pembuatan user', async () => {
    const db = { user: { findFirst: vi.fn().mockResolvedValue({ id: 'u1', email: 'a@bps.go.id' }) } };
    const adapter = guardAdapter(base as never, db as never);
    expect(await adapter.getUserByEmail!('A@BPS.go.id')).toMatchObject({ id: 'u1' });
    expect(db.user.findFirst.mock.calls[0][0].where).toEqual({ email: { equals: 'A@BPS.go.id', mode: 'insensitive' }, deletedAt: null });
    db.user.findFirst.mockResolvedValueOnce(null);
    expect(await adapter.getUserByEmail!('x@y')).toBeNull();
    await expect(adapter.createUser!({} as never)).rejects.toThrow('tidak membuat akun');
    expect(adapter.getUser).toBe(base.getUser);
  });

  it('menautkan akun tanpa menyimpan token Google', async () => {
    const adapter = guardAdapter(base as never, { user: { findFirst: vi.fn() } } as never);
    await adapter.linkAccount!({
      userId: 'u1', type: 'oidc', provider: 'google', providerAccountId: 'sub',
      access_token: 'at', id_token: 'id', refresh_token: 'rt', expires_at: 1, session_state: 's', scope: 'openid',
    } as never);
    expect(base.linkAccount).toHaveBeenCalledWith(expect.objectContaining({
      userId: 'u1', provider: 'google', providerAccountId: 'sub', scope: 'openid',
      access_token: undefined, id_token: undefined, refresh_token: undefined, expires_at: undefined, session_state: undefined,
    }));
  });
});

describe('googleSignInErrorMessage', () => {
  it('menjelaskan akun yang belum terdaftar dan galat lain', () => {
    expect(googleSignInErrorMessage(null)).toBe('');
    expect(googleSignInErrorMessage('AccessDenied')).toContain('belum terdaftar');
    expect(googleSignInErrorMessage('OAuthCallbackError')).toContain('Login Google gagal');
  });
});
