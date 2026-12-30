/**
 * Modul: Login Google untuk pegawai yang sudah ada di Kinara.
 * Tanggung jawab: Feature switch, aturan boleh-masuk (email terverifikasi, domain opsional,
 *   eligibility sama dengan `auth()`), dan pengaman adapter agar OAuth tidak pernah membuat akun.
 *   Peran tetap dari `Pegawai.role`; login password tidak berubah.
 */

import type { Adapter, AdapterUser } from 'next-auth/adapters';
import type { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import type { SessionPegawai } from '@/types/next-auth';
import { LOGIN_ELIGIBLE_EMPLOYEE_STATUSES } from '@/core/policies/login-eligibility';

type Env = Record<string, string | undefined>;
type AuthDb = Pick<PrismaClient, 'user' | 'account'>;

export interface GoogleSignInConfig {
  clientId: string;
  clientSecret: string;
  /** Domain Google Workspace wajib (klaim `hd`), atau `null` bila tidak dibatasi. */
  allowedDomain: string | null;
}

/** Hidup hanya bila client ID dan secret Google untuk login terisi. */
export function getGoogleSignInConfig(env: Env = process.env): GoogleSignInConfig | null {
  const clientId = env.AUTH_GOOGLE_ID?.trim();
  const clientSecret = env.AUTH_GOOGLE_SECRET?.trim();
  if (!clientId || !clientSecret) return null;
  return { clientId, clientSecret, allowedDomain: env.ALLOWED_GOOGLE_HD?.trim().toLowerCase() || null };
}

/** Syarat yang sama dengan facade `auth()`: user aktif dan pegawai layak, keduanya tidak terhapus. */
export const ELIGIBLE = { deletedAt: null, isActive: true, pegawai: { deletedAt: null, status: { in: [...LOGIN_ELIGIBLE_EMPLOYEE_STATUSES] } } };

export interface GoogleSignInAttempt {
  providerAccountId: string;
  email: string | null | undefined;
  emailVerified: unknown;
  hostedDomain: string | null | undefined;
}

/**
 * Menentukan apakah login Google boleh dilanjutkan. Akun Google yang sudah tertaut dicek lewat
 * pemilik tautannya; akun baru hanya boleh bila email-nya milik user Kinara yang layak.
 */
export async function isGoogleSignInAllowed(
  db: AuthDb,
  attempt: GoogleSignInAttempt,
  allowedDomain: string | null,
): Promise<boolean> {
  if (attempt.emailVerified !== true || !attempt.email) return false;
  // Petunjuk `hd` di URL bisa diubah pengguna; hanya klaim di ID token yang dipercaya.
  if (allowedDomain && attempt.hostedDomain?.toLowerCase() !== allowedDomain) return false;

  const linked = await db.account.findUnique({
    where: { provider_providerAccountId: { provider: 'google', providerAccountId: attempt.providerAccountId } },
    select: { userId: true },
  });
  const user = await db.user.findFirst({
    where: linked
      ? { id: linked.userId, ...ELIGIBLE }
      : { email: { equals: attempt.email, mode: 'insensitive' }, ...ELIGIBLE },
    select: { id: true },
  });
  return user !== null;
}

/** Kolom pegawai yang dibawa JWT dan session. */
export const SESSION_PEGAWAI_SELECT = {
  id: true, nip: true, nipBps: true, kipappPegawaiId: true, namaLengkap: true, jabatan: true, role: true,
  unitKerja: { select: { id: true, code: true, name: true } },
} as const;

/** Shape pegawai untuk JWT, sama dengan hasil login password. */
export async function loadSessionPegawai(db: Pick<PrismaClient, 'user'>, userId: string): Promise<SessionPegawai | null> {
  const user = await db.user.findFirst({
    where: { id: userId, ...ELIGIBLE },
    select: { pegawai: { select: SESSION_PEGAWAI_SELECT } },
  });
  return user?.pegawai ?? null;
}

/**
 * Pengaman adapter: email dicocokkan tanpa membedakan huruf besar (agar akun Menara dengan
 * kapitalisasi berbeda tetap tertaut, bukan dibuat ganda), dan pembuatan user lewat OAuth ditolak.
 */
export function guardAdapter(adapter: Adapter, db: Pick<PrismaClient, 'user'>): Adapter {
  return {
    ...adapter,
    async getUserByEmail(email: string) {
      const user = await db.user.findFirst({
        where: { email: { equals: email, mode: 'insensitive' }, deletedAt: null },
        select: { id: true, email: true, emailVerified: true, name: true, image: true },
      });
      return (user as AdapterUser | null) ?? null;
    },
    async createUser() {
      throw new Error('Kinara tidak membuat akun dari login Google');
    },
    // Login hanya butuh identitas; token Google tidak disimpan di tabel accounts.
    async linkAccount(account) {
      await adapter.linkAccount?.({
        ...account,
        access_token: undefined,
        refresh_token: undefined,
        id_token: undefined,
        expires_at: undefined,
        session_state: undefined,
      });
    },
  };
}
