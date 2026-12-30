/**
 * Modul: Masuk lewat SSO Accounts (OpenID Connect).
 * Tanggung jawab: Provider Auth.js, verifikasi ID token, dan pencarian akun Kinara dari klaim
 *   `menara_id`. Email, nama, dan `sub` dari Accounts tidak pernah dipakai untuk mencocokkan akun.
 */

import { createRemoteJWKSet, jwksCache, jwtVerify, type JWKSCacheInput } from 'jose';
import type { User } from 'next-auth';
import type { OIDCConfig } from 'next-auth/providers';
import type { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { ELIGIBLE, SESSION_PEGAWAI_SELECT } from './google-sign-in';

const issuer = () => `${process.env.ACCOUNTS_URL}/api/auth`;

/** Provider OIDC Accounts sesuai kontrak SSO lintas aplikasi. */
export function accountsProvider(): OIDCConfig<Record<string, unknown>> {
  return {
    id: 'accounts',
    name: 'Accounts',
    type: 'oidc',
    issuer: issuer(),
    clientId: process.env.ACCOUNTS_CLIENT_ID,
    clientSecret: process.env.ACCOUNTS_CLIENT_SECRET,
    // Bawaan Auth.js hanya `pkce`.
    checks: ['pkce', 'state', 'nonce'],
    // Klaim profil sengaja dibuang; callback `signIn` mengisi pengguna dari database.
    profile: () => ({}) as User,
  };
}

// Hanya hasilnya yang dibagi, bukan permintaan yang sedang berjalan.
const cachedJwks: JWKSCacheInput = {};

/**
 * Klaim `menara_id` dari ID token yang tanda tangannya sah, atau `null` bila klaimnya tidak ada.
 * Auth.js sudah memeriksa `nonce`, tetapi tidak memeriksa tanda tangan ID token.
 */
export async function verifiedMenaraId(idToken: string): Promise<string | null> {
  const jwks = createRemoteJWKSet(new URL(`${issuer()}/jwks`), { [jwksCache]: cachedJwks });
  const { payload } = await jwtVerify(idToken, jwks, {
    issuer: issuer(),
    audience: process.env.ACCOUNTS_CLIENT_ID,
    algorithms: ['RS256'],
  });
  return typeof payload.menara_id === 'string' && payload.menara_id ? payload.menara_id : null;
}

/** Akun Kinara yang layak masuk milik pegawai Menara ini; syaratnya sama dengan facade `auth()`. */
export function findEligibleUserByMenaraId(db: Pick<PrismaClient, 'user'>, menaraPegawaiId: string) {
  return db.user.findFirst({
    where: { ...ELIGIBLE, pegawai: { ...ELIGIBLE.pegawai, menaraPegawaiId } },
    select: { id: true, email: true, name: true, image: true, pegawai: { select: SESSION_PEGAWAI_SELECT } },
  });
}
