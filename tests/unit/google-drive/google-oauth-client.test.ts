import { describe, expect, it } from 'bun:test';
import { createHash } from 'node:crypto';
import {
  createOAuthState,
  createPkcePair,
  GOOGLE_REVOKE_URL,
  GOOGLE_TOKEN_URL,
  GoogleOAuthClient,
  GoogleOAuthError,
} from '@/infrastructure/google/google-oauth-client';
import { idToken, jsonResponse, queueFetch } from './fake-fetch';

const CONFIG = { clientId: 'client-id', clientSecret: 'secret', redirectUri: 'https://kinara.test/api/v1/google-drive/callback' };

describe('GoogleOAuthClient', () => {
  it('membangun URL persetujuan drive.file dengan PKCE S256 dan offline consent', () => {
    const pkce = createPkcePair();
    expect(createHash('sha256').update(pkce.verifier).digest('base64url')).toBe(pkce.challenge);
    expect(createOAuthState()).not.toBe(createOAuthState());

    const url = new URL(new GoogleOAuthClient(CONFIG).authorizationUrl({ state: 'st', codeChallenge: pkce.challenge }));
    expect(url.origin + url.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth');
    expect(url.searchParams.get('scope')).toBe('openid email https://www.googleapis.com/auth/drive.file');
    expect(url.searchParams.get('access_type')).toBe('offline');
    expect(url.searchParams.get('prompt')).toBe('consent');
    expect(url.searchParams.get('code_challenge_method')).toBe('S256');
    expect(url.searchParams.get('redirect_uri')).toBe(CONFIG.redirectUri);
    expect(url.searchParams.get('state')).toBe('st');
  });

  it('menukar kode dengan verifier dan membaca token', async () => {
    const { fetchImpl, calls } = queueFetch([
      jsonResponse({ access_token: 'at', expires_in: 3599, refresh_token: 'rt', scope: 'openid email', id_token: 'id' }),
    ]);
    const tokens = await new GoogleOAuthClient(CONFIG, fetchImpl).exchangeCode('kode', 'verifier');
    expect(tokens).toEqual({ accessToken: 'at', expiresInSeconds: 3599, refreshToken: 'rt', scope: 'openid email', idToken: 'id' });
    expect(calls[0].url).toBe(GOOGLE_TOKEN_URL);
    const form = new URLSearchParams(String(calls[0].body));
    expect(form.get('code_verifier')).toBe('verifier');
    expect(form.get('grant_type')).toBe('authorization_code');
  });

  it('menandai kegagalan tukar kode dan refresh dengan kode error Google', async () => {
    const { fetchImpl } = queueFetch([
      jsonResponse({ error: 'invalid_request' }, 400),
      jsonResponse({ error: 'invalid_grant' }, 400),
      new Response('bukan json', { status: 500 }),
    ]);
    const client = new GoogleOAuthClient(CONFIG, fetchImpl);
    await expect(client.exchangeCode('x', 'y')).rejects.toMatchObject({ code: 'invalid_request' });
    await expect(client.refreshAccessToken('rt')).rejects.toMatchObject({ code: 'invalid_grant' });
    await expect(client.refreshAccessToken('rt')).rejects.toBeInstanceOf(GoogleOAuthError);
  });

  it('memperbarui access token dan memakai default masa berlaku', async () => {
    const { fetchImpl, calls } = queueFetch([jsonResponse({ access_token: 'baru' })]);
    await expect(new GoogleOAuthClient(CONFIG, fetchImpl).refreshAccessToken('rt'))
      .resolves.toEqual({ accessToken: 'baru', expiresInSeconds: 3600 });
    expect(new URLSearchParams(String(calls[0].body)).get('grant_type')).toBe('refresh_token');
  });

  it('revoke bersifat best effort', async () => {
    const { fetchImpl, calls } = queueFetch([jsonResponse({}), jsonResponse({ error: 'invalid_token' }, 400)]);
    const client = new GoogleOAuthClient(CONFIG, fetchImpl);
    expect(await client.revoke('rt')).toBe(true);
    expect(await client.revoke('rt')).toBe(false);
    expect(await client.revoke('rt')).toBe(false); // fetch melempar karena antrean habis
    expect(calls[0].url).toBe(GOOGLE_REVOKE_URL);
  });

  it('membaca ID token hanya untuk audiens dan issuer yang benar', () => {
    const client = new GoogleOAuthClient(CONFIG);
    const base = { aud: 'client-id', iss: 'https://accounts.google.com', sub: '123', email: 'a@bps.go.id', email_verified: true };
    expect(client.parseIdToken(idToken(base))).toEqual({ sub: '123', email: 'a@bps.go.id' });
    expect(client.parseIdToken(idToken({ ...base, email_verified: false }))).toEqual({ sub: '123', email: null });
    for (const bad of [{ ...base, aud: 'lain' }, { ...base, iss: 'https://evil' }, { ...base, sub: '' }]) {
      expect(() => client.parseIdToken(idToken(bad))).toThrow('invalid_id_token');
    }
    expect(() => client.parseIdToken('rusak')).toThrow('invalid_id_token');
    expect(() => client.parseIdToken('a.!!!.c')).toThrow('invalid_id_token');
  });
});
