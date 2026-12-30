/**
 * Modul: autentikasi credentials bersama untuk web dan mobile.
 * Seluruh akun yang tidak layak menghasilkan kegagalan generik agar endpoint
 * tidak membocorkan keberadaan maupun status akun.
 */

import type { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { prisma } from '@/infrastructure/database/prisma/client';
import { loginSchema } from '@/shared/validations/auth.validation';
import type { PasswordHasher } from '@/core/ports/PasswordHasher';
import { LOGIN_ELIGIBLE_EMPLOYEE_STATUSES } from '@/core/policies/login-eligibility';
import type { MobileIdentity } from '@/infrastructure/auth/mobile-jwt';

// Hash bcrypt cost 10, sama dengan hasher produksi, untuk meredam account enumeration.
const DUMMY_PASSWORD_HASH = '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy';
type AuthDatabase = Pick<PrismaClient, 'user'>;

export interface AuthenticateCredentialsOptions {
  /** Tolak akun pegawai yang tertaut Menara (kebijakan `emergency_only` saat SSO aktif). */
  emergencyOnly?: boolean;
}

/** Memvalidasi credentials dan mengembalikan identitas session tanpa password. */
export async function authenticateCredentials(
  input: unknown,
  passwordHasher: PasswordHasher,
  database: AuthDatabase = prisma,
  options?: AuthenticateCredentialsOptions,
): Promise<MobileIdentity | null> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) return null;
  const email = parsed.data.email.trim().toLowerCase();
  const user = await database.user.findUnique({
    where: { email },
    include: { pegawai: { include: { unitKerja: { select: { id: true, code: true, name: true } } } } },
  });
  const blockedByEmergencyOnly = Boolean(options?.emergencyOnly && user?.pegawai?.menaraPegawaiId);
  const isEligible = Boolean(user && !user.deletedAt && user.isActive && user.pegawai && !user.pegawai.deletedAt &&
    !blockedByEmergencyOnly &&
    LOGIN_ELIGIBLE_EMPLOYEE_STATUSES.some((status) => status === user.pegawai?.status));

  // Dummy compare menyamakan jalur CPU untuk akun yang tidak ditemukan/tidak layak.
  const passwordsMatch = await passwordHasher.verify(parsed.data.password, isEligible && user ? user.password : DUMMY_PASSWORD_HASH);
  if (!isEligible || !user?.pegawai || !passwordsMatch) return null;

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    image: user.image,
    pegawai: {
      id: user.pegawai.id,
      nip: user.pegawai.nip,
      nipBps: user.pegawai.nipBps ?? null,
      kipappPegawaiId: user.pegawai.kipappPegawaiId ?? null,
      namaLengkap: user.pegawai.namaLengkap,
      jabatan: user.pegawai.jabatan,
      role: user.pegawai.role,
      unitKerja: user.pegawai.unitKerja,
    },
  };
}
