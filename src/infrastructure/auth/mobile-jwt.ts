/**
 * Modul: JWT mobile Kinara.
 * Tanggung jawab: Menandatangani dan memverifikasi JWS HS256 tanpa membawa
 * ketergantungan pada format JWT internal Auth.js.
 */

import type { SessionPegawai } from '@/types/next-auth';
import { AppError } from '@/application/errors/AppError';

const ISSUER = 'kinara';
const AUDIENCE = 'kinara-mobile';
const DEFAULT_TTL_SECONDS = 30 * 24 * 60 * 60;
const MAX_TOKEN_LENGTH = 8_192;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu;

export interface MobileIdentity {
  id: string;
  email: string;
  name: string;
  image?: string | null;
  pegawai: SessionPegawai;
}

export interface MobileTokenPayload extends MobileIdentity {
  sub: string;
  iss: string;
  aud: string;
  jti: string;
  iat: number;
  exp: number;
}

interface TokenOptions {
  secret?: string;
  now?: Date;
  expiresInSeconds?: number;
  issuer?: string;
  audience?: string;
}

function encodeJson(value: unknown): string {
  return encodeBytes(new TextEncoder().encode(JSON.stringify(value)));
}

function encodeBytes(value: Uint8Array): string {
  let binary = '';
  for (const byte of value) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/u, '');
}

function decodeBytes(value: string): Uint8Array {
  const normalized = value.replaceAll('-', '+').replaceAll('_', '/');
  const binary = atob(normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '='));
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

function decodeJson<T>(value: string): T {
  return JSON.parse(new TextDecoder().decode(decodeBytes(value))) as T;
}

function resolveSecret(explicit?: string): string {
  const secret = explicit ?? process.env.AUTH_SECRET;
  if (!secret) throw new Error('AUTH_SECRET belum dikonfigurasi');
  if (new TextEncoder().encode(secret).byteLength < 32) throw new Error('AUTH_SECRET minimal 32 byte');
  return secret;
}

async function signature(input: string, secret: string): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(input)));
}

function signaturesMatch(actual: Uint8Array, expected: Uint8Array): boolean {
  if (actual.length !== expected.length) return false;
  let difference = 0;
  for (let index = 0; index < actual.length; index += 1) difference |= actual[index] ^ expected[index];
  return difference === 0;
}

// Token Bearer invalid dipetakan ke AUTHENTICATION_ERROR (401) oleh boundary HTTP.
function invalidToken(): AppError {
  return new AppError('AUTHENTICATION_ERROR', 'Token Bearer tidak valid');
}

/** Membuat token mobile 30 hari dengan issuer dan audience yang tidak dapat diubah client. */
export async function signMobileToken(identity: MobileIdentity, options: TokenOptions = {}) {
  const now = options.now ?? new Date();
  const iat = Math.floor(now.getTime() / 1000);
  const exp = iat + (options.expiresInSeconds ?? DEFAULT_TTL_SECONDS);
  const payload: MobileTokenPayload = {
    ...identity,
    sub: identity.id,
    iss: options.issuer ?? ISSUER,
    aud: options.audience ?? AUDIENCE,
    jti: crypto.randomUUID(),
    iat,
    exp,
  };
  const encodedHeader = encodeJson({ alg: 'HS256', typ: 'JWT' });
  const encodedPayload = encodeJson(payload);
  const signingInput = `${encodedHeader}.${encodedPayload}`;
  const tokenSignature = encodeBytes(await signature(signingInput, resolveSecret(options.secret)));

  return { token: `${signingInput}.${tokenSignature}`, expiresAt: new Date(exp * 1000).toISOString() };
}

/** Memverifikasi algoritme, signature, issuer, audience, dan waktu kedaluwarsa. */
export async function verifyMobileToken(token: string, options: TokenOptions = {}): Promise<MobileTokenPayload> {
  try {
    if (token.length > MAX_TOKEN_LENGTH) throw invalidToken();
    const [encodedHeader, encodedPayload, encodedSignature, extra] = token.split('.');
    if (!encodedHeader || !encodedPayload || !encodedSignature || extra) throw invalidToken();
    const header = decodeJson<{ alg?: string; typ?: string }>(encodedHeader);
    if (header.alg !== 'HS256' || header.typ !== 'JWT') throw invalidToken();

    const actual = decodeBytes(encodedSignature);
    const expected = await signature(`${encodedHeader}.${encodedPayload}`, resolveSecret(options.secret));
    if (!signaturesMatch(actual, expected)) throw invalidToken();

    const payload = decodeJson<MobileTokenPayload>(encodedPayload);
    const now = Math.floor((options.now ?? new Date()).getTime() / 1000);
    if (payload.iss !== ISSUER || payload.aud !== AUDIENCE || !Number.isSafeInteger(payload.exp) || !Number.isSafeInteger(payload.iat)) throw invalidToken();
    if (payload.exp <= now || payload.iat > now + 60 || payload.exp <= payload.iat || payload.exp - payload.iat > DEFAULT_TTL_SECONDS) throw invalidToken();
    if (typeof payload.sub !== 'string' || typeof payload.id !== 'string' || payload.id !== payload.sub) throw invalidToken();
    if (typeof payload.email !== 'string' || typeof payload.name !== 'string' || typeof payload.jti !== 'string' || !UUID_PATTERN.test(payload.jti)) throw invalidToken();
    if (!payload.email || !payload.name || typeof payload.pegawai?.id !== 'string' || typeof payload.pegawai.nip !== 'string' || typeof payload.pegawai.namaLengkap !== 'string' || typeof payload.pegawai.jabatan !== 'string' || typeof payload.pegawai.role !== 'string') throw invalidToken();
    return payload;
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('AUTH_SECRET')) throw error;
    throw invalidToken();
  }
}
