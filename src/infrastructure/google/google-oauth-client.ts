/**
 * Modul: Klien OAuth Google untuk koneksi Google Drive.
 * Tanggung jawab: URL otorisasi (PKCE), tukar kode, refresh, dan revoke token.
 *   Terpisah dari login Auth.js: alur ini hanya meminta scope drive.file.
 */

import { createHash, randomBytes } from 'node:crypto';
import { GOOGLE_DRIVE_SCOPES, type GoogleDriveConfig } from '@/shared/config/google-drive';

export const GOOGLE_AUTHORIZE_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
export const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
export const GOOGLE_REVOKE_URL = 'https://oauth2.googleapis.com/revoke';
const GOOGLE_ISSUERS = new Set(['https://accounts.google.com', 'accounts.google.com']);

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export class GoogleOAuthError extends Error {
  constructor(readonly code: string, message = code) {
    super(message);
    this.name = 'GoogleOAuthError';
  }
}

export interface ExchangedTokens {
  accessToken: string;
  expiresInSeconds: number;
  refreshToken: string | null;
  scope: string;
  idToken: string | null;
}

export interface GoogleIdentity {
  sub: string;
  email: string | null;
}

/** Pasangan PKCE: verifier disimpan di cookie, challenge dikirim ke Google. */
export function createPkcePair(): { verifier: string; challenge: string } {
  const verifier = randomBytes(32).toString('base64url');
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  return { verifier, challenge };
}

export function createOAuthState(): string {
  return randomBytes(24).toString('base64url');
}

async function readJson(response: Response): Promise<Record<string, unknown>> {
  try {
    return (await response.json()) as Record<string, unknown>;
  } catch {
    return {};
  }
}

export class GoogleOAuthClient {
  constructor(
    private readonly config: Pick<GoogleDriveConfig, 'clientId' | 'clientSecret' | 'redirectUri'>,
    private readonly fetchImpl: FetchLike = (input, init) => fetch(input, init),
  ) {}

  authorizationUrl(input: { state: string; codeChallenge: string }): string {
    const url = new URL(GOOGLE_AUTHORIZE_URL);
    url.search = new URLSearchParams({
      client_id: this.config.clientId,
      redirect_uri: this.config.redirectUri,
      response_type: 'code',
      scope: GOOGLE_DRIVE_SCOPES.join(' '),
      // offline + consent: Google hanya memberi refresh token pada persetujuan baru.
      access_type: 'offline',
      prompt: 'consent',
      include_granted_scopes: 'false',
      state: input.state,
      code_challenge: input.codeChallenge,
      code_challenge_method: 'S256',
    }).toString();
    return url.toString();
  }

  private async postForm(url: string, body: Record<string, string>, signal?: AbortSignal): Promise<Response> {
    return this.fetchImpl(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(body).toString(),
      signal,
    });
  }

  async exchangeCode(code: string, codeVerifier: string): Promise<ExchangedTokens> {
    const response = await this.postForm(GOOGLE_TOKEN_URL, {
      code,
      code_verifier: codeVerifier,
      client_id: this.config.clientId,
      client_secret: this.config.clientSecret,
      redirect_uri: this.config.redirectUri,
      grant_type: 'authorization_code',
    });
    const json = await readJson(response);
    if (!response.ok || typeof json.access_token !== 'string') {
      throw new GoogleOAuthError(typeof json.error === 'string' ? json.error : 'token_exchange_failed');
    }
    return {
      accessToken: json.access_token,
      expiresInSeconds: typeof json.expires_in === 'number' ? json.expires_in : 3600,
      refreshToken: typeof json.refresh_token === 'string' ? json.refresh_token : null,
      scope: typeof json.scope === 'string' ? json.scope : '',
      idToken: typeof json.id_token === 'string' ? json.id_token : null,
    };
  }

  /** Melempar GoogleOAuthError('invalid_grant') bila izin dicabut atau kedaluwarsa. */
  async refreshAccessToken(refreshToken: string): Promise<{ accessToken: string; expiresInSeconds: number }> {
    const response = await this.postForm(GOOGLE_TOKEN_URL, {
      refresh_token: refreshToken,
      client_id: this.config.clientId,
      client_secret: this.config.clientSecret,
      grant_type: 'refresh_token',
    });
    const json = await readJson(response);
    if (!response.ok || typeof json.access_token !== 'string') {
      throw new GoogleOAuthError(typeof json.error === 'string' ? json.error : 'token_refresh_failed');
    }
    return {
      accessToken: json.access_token,
      expiresInSeconds: typeof json.expires_in === 'number' ? json.expires_in : 3600,
    };
  }

  /** Revoke bersifat best effort: token yang sudah tidak berlaku tetap dianggap selesai. */
  async revoke(token: string): Promise<boolean> {
    try {
      const response = await this.postForm(GOOGLE_REVOKE_URL, { token }, AbortSignal.timeout(5000));
      return response.ok;
    } catch {
      return false;
    }
  }

  /**
   * Membaca klaim ID token yang diterima langsung dari endpoint token Google lewat TLS
   * (OIDC Core 3.1.3.7 mengizinkan tanpa verifikasi tanda tangan); audiens dan issuer tetap dicek.
   */
  parseIdToken(idToken: string): GoogleIdentity {
    const payload = idToken.split('.')[1];
    if (!payload) throw new GoogleOAuthError('invalid_id_token');
    let claims: Record<string, unknown>;
    try {
      claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as Record<string, unknown>;
    } catch {
      throw new GoogleOAuthError('invalid_id_token');
    }
    if (claims.aud !== this.config.clientId || !GOOGLE_ISSUERS.has(String(claims.iss))) {
      throw new GoogleOAuthError('invalid_id_token');
    }
    if (typeof claims.sub !== 'string' || !claims.sub) throw new GoogleOAuthError('invalid_id_token');
    const email = typeof claims.email === 'string' && claims.email_verified === true ? claims.email : null;
    return { sub: claims.sub, email };
  }
}
