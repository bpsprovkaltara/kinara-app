/**
 * NextAuth Instance
 *
 * Main auth instance; Prisma adapter hanya untuk login Google langsung.
 */

import NextAuth from 'next-auth';
import { PrismaAdapter } from '@auth/prisma-adapter';
import { authConfig } from './auth.config';
import { prisma } from '@/infrastructure/database/prisma/client';
import { headers } from 'next/headers';
import { resolveAuthSession } from './bearer-auth';
import { guardAdapter } from './google-sign-in';
import { isAccountsSsoEnabled } from '@/shared/config/accounts-sso';
import { LOGIN_ELIGIBLE_EMPLOYEE_STATUSES } from '@/core/policies/login-eligibility';

const nextAuth = NextAuth({
  // Tanpa adapter saat SSO aktif: adapter mencari dan menautkan akun lewat email dan `sub`, padahal
  // keduanya berubah saat tautan di Accounts di-reset. Login password tidak memakai adapter.
  ...(isAccountsSsoEnabled() ? {} : { adapter: guardAdapter(PrismaAdapter(prisma as any), prisma) }),
  ...authConfig,
});

export const { handlers, signIn, signOut } = nextAuth;

/**
 * Facade auth untuk route/server component. Authorization Bearer diprioritaskan;
 * tanpa header, perilaku cookie Auth.js tetap tidak berubah.
 */
export async function auth() {
  const requestHeaders = await headers();
  const authorization = requestHeaders.get('authorization');
  const session = await resolveAuthSession(authorization, async () => nextAuth.auth());
  if (!session?.user?.id) return session;

  // Cookie dan Bearer wajib memeriksa eligibility terkini agar deaktivasi Menara
  // segera mencabut akses meskipun JWT Auth.js masih berlaku.
  const current = await prisma.user.findFirst({
    where: { id: session.user.id, deletedAt: null, isActive: true, pegawai: { deletedAt: null, status: { in: [...LOGIN_ELIGIBLE_EMPLOYEE_STATUSES] } } },
    select: { id: true, email: true, name: true, image: true, pegawai: { select: { id: true, nip: true, nipBps: true, kipappPegawaiId: true, namaLengkap: true, jabatan: true, role: true, unitKerja: { select: { id: true, code: true, name: true } } } } },
  });
  if (!current?.pegawai) return null;
  return {
    ...session,
    user: { ...current, image: current.image ?? undefined, pegawai: current.pegawai },
  };
}

export const cookieAuth = nextAuth.auth;
