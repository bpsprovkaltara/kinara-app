/**
 * Modul: Layanan koneksi Google Drive per pegawai.
 * Tanggung jawab: Status, mulai/selesaikan OAuth (state + PKCE dalam cookie terenkripsi),
 *   dan pemutusan koneksi. Panggilan ke Google selalu di luar transaksi DB.
 */

import type {
  GoogleDriveConnectionStatus,
  IGoogleDriveConnectionRepository,
} from '@/core/repositories/IGoogleDriveConnectionRepository';
import {
  createOAuthState,
  createPkcePair,
  GoogleOAuthClient,
  type GoogleIdentity,
} from '@/infrastructure/google/google-oauth-client';
import { sharedAccessTokenCache, type AccessTokenCache } from '@/infrastructure/google/google-drive-evidence-storage';
import { TokenCipher } from '@/infrastructure/google/token-cipher';
import { GOOGLE_DRIVE_FILE_SCOPE } from '@/shared/config/google-drive';

export const OAUTH_STATE_COOKIE = 'kinara_gdrive_oauth';
export const OAUTH_STATE_COOKIE_PATH = '/api/v1/google-drive';
export const OAUTH_STATE_TTL_SECONDS = 600;
export const DEFAULT_RETURN_TO = '/task';

/** Hasil yang dibaca halaman lewat query `?drive=`. */
export type ConnectOutcome = 'terhubung' | 'dibatalkan' | 'izin-kurang' | 'akun-dipakai' | 'gagal';

interface OAuthStatePayload {
  state: string;
  verifier: string;
  pegawaiId: string;
  returnTo: string;
  exp: number;
}

export interface GoogleDriveStatus {
  connected: boolean;
  status: GoogleDriveConnectionStatus | null;
  googleEmail: string | null;
  connectedAt: string | null;
}

/** Hanya path relatif di Kinara; menolak `//host` dan `/\host` agar tidak jadi open redirect. */
export function safeReturnTo(value: string | null | undefined): string {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return DEFAULT_RETURN_TO;
  if (value.length > 500 || /[\r\n]/.test(value)) return DEFAULT_RETURN_TO;
  return value;
}

/** Menempelkan `drive=<hasil>` ke path tujuan tanpa merusak query yang sudah ada. */
export function withOutcome(returnTo: string, outcome: ConnectOutcome): string {
  const url = new URL(returnTo, 'http://kinara.invalid');
  url.searchParams.set('drive', outcome);
  return `${url.pathname}${url.search}${url.hash}`;
}

export interface GoogleDriveConnectionServiceDeps {
  connections: IGoogleDriveConnectionRepository;
  oauth: GoogleOAuthClient;
  cipher: TokenCipher;
  tokenCache?: AccessTokenCache;
  now?: () => number;
}

export class GoogleDriveConnectionService {
  private readonly now: () => number;
  private readonly tokenCache: AccessTokenCache;

  constructor(private readonly deps: GoogleDriveConnectionServiceDeps) {
    this.now = deps.now ?? Date.now;
    this.tokenCache = deps.tokenCache ?? sharedAccessTokenCache;
  }

  async status(pegawaiId: string): Promise<GoogleDriveStatus> {
    const connection = await this.deps.connections.findActiveByPegawai(pegawaiId);
    if (!connection) return { connected: false, status: null, googleEmail: null, connectedAt: null };
    return {
      connected: connection.status === 'ACTIVE',
      status: connection.status,
      googleEmail: connection.googleEmail,
      connectedAt: connection.connectedAt.toISOString(),
    };
  }

  startConnect(pegawaiId: string, returnTo: string | null | undefined): { authorizationUrl: string; stateCookie: string } {
    const state = createOAuthState();
    const pkce = createPkcePair();
    const payload: OAuthStatePayload = {
      state,
      verifier: pkce.verifier,
      pegawaiId,
      returnTo: safeReturnTo(returnTo),
      exp: this.now() + OAUTH_STATE_TTL_SECONDS * 1000,
    };
    return {
      authorizationUrl: this.deps.oauth.authorizationUrl({ state, codeChallenge: pkce.challenge }),
      stateCookie: this.deps.cipher.encrypt(JSON.stringify(payload), 'gdrive-oauth-state'),
    };
  }

  private readState(cookie: string | undefined, pegawaiId: string): OAuthStatePayload | null {
    if (!cookie) return null;
    const raw = this.deps.cipher.decrypt(cookie, 'gdrive-oauth-state');
    if (!raw) return null;
    try {
      const payload = JSON.parse(raw) as OAuthStatePayload;
      if (payload.pegawaiId !== pegawaiId || payload.exp <= this.now()) return null;
      return payload;
    } catch {
      return null;
    }
  }

  async completeConnect(input: {
    pegawaiId: string;
    stateCookie: string | undefined;
    state: string | null;
    code: string | null;
    error: string | null;
  }): Promise<{ redirectTo: string; outcome: ConnectOutcome }> {
    const payload = this.readState(input.stateCookie, input.pegawaiId);
    // State yang tidak cocok bisa berarti CSRF: jangan pakai kode apa pun.
    if (!payload || !input.state || payload.state !== input.state) {
      return { redirectTo: withOutcome(payload?.returnTo ?? DEFAULT_RETURN_TO, 'gagal'), outcome: 'gagal' };
    }
    const done = (outcome: ConnectOutcome) => ({ redirectTo: withOutcome(payload.returnTo, outcome), outcome });
    if (input.error) return done(input.error === 'access_denied' ? 'dibatalkan' : 'gagal');
    if (!input.code) return done('gagal');

    let tokens;
    let identity: GoogleIdentity;
    try {
      tokens = await this.deps.oauth.exchangeCode(input.code, payload.verifier);
      identity = this.deps.oauth.parseIdToken(tokens.idToken ?? '');
    } catch {
      return done('gagal');
    }
    const granted = tokens.scope.split(/\s+/);
    if (!granted.includes(GOOGLE_DRIVE_FILE_SCOPE) || !tokens.refreshToken) {
      // Pegawai bisa menghapus centang Drive di layar persetujuan; cabut sisa izin agar bersih.
      await this.revokeUnlessHeld(identity.sub, tokens.refreshToken ?? tokens.accessToken);
      return done(granted.includes(GOOGLE_DRIVE_FILE_SCOPE) ? 'gagal' : 'izin-kurang');
    }

    const replaced = await this.deps.connections.replaceActive({
      pegawaiId: input.pegawaiId,
      googleSub: identity.sub,
      googleEmail: identity.email,
      refreshTokenEncrypted: this.deps.cipher.encrypt(tokens.refreshToken, 'gdrive-refresh-token'),
      scope: tokens.scope,
    });
    // Token baru dibuang tanpa revoke: mencabutnya ikut memutus koneksi pegawai yang memegang akun ini.
    if (!replaced) return done('akun-dipakai');
    const { previous } = replaced;
    if (previous?.refreshTokenEncrypted && previous.googleSub !== identity.sub) {
      const old = this.deps.cipher.decrypt(previous.refreshTokenEncrypted, 'gdrive-refresh-token');
      if (old) await this.revokeUnlessHeld(previous.googleSub, old);
    }
    return done('terhubung');
  }

  /** Google mencabut seluruh izin akun, bukan satu token; lewati bila akunnya masih dipegang koneksi aktif. */
  private async revokeUnlessHeld(googleSub: string, token: string): Promise<void> {
    if (!(await this.deps.connections.findHolderOfAccount(googleSub))) await this.deps.oauth.revoke(token);
  }

  async disconnect(pegawaiId: string): Promise<boolean> {
    const connection = await this.deps.connections.findActiveByPegawai(pegawaiId);
    if (!connection) return false;
    const token = connection.refreshTokenEncrypted
      ? this.deps.cipher.decrypt(connection.refreshTokenEncrypted, 'gdrive-refresh-token')
      : null;
    if (token) await this.deps.oauth.revoke(token);
    await this.deps.connections.revoke(connection.id);
    this.tokenCache.delete(connection.id);
    return true;
  }

  /** Memutus koneksi semua pegawai yang tidak lagi boleh masuk; satu kegagalan tidak menahan yang lain. */
  async disconnectIneligible(): Promise<{ failed: number }> {
    let failed = 0;
    for (const pegawaiId of await this.deps.connections.findIneligiblePegawaiIds()) {
      try {
        await this.disconnect(pegawaiId);
      } catch {
        failed += 1;
      }
    }
    return { failed };
  }
}
