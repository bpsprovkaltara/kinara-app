/**
 * Modul: autentikasi credentials bersama untuk web dan mobile.
 * Seluruh akun yang tidak layak menghasilkan kegagalan generik agar endpoint
 * tidak membocorkan keberadaan maupun status akun.
 */

import { loginSchema } from '@/shared/validations/auth.validation';
import { verifyPassword } from '@/shared/utils/password';
import type { UserAuthReader } from '@/core/ports/database';
import type { AuthIdentity } from '@/core/ports/auth';

// Hash bcrypt cost 10, sama dengan hashPassword(), untuk meredam account enumeration.
const DUMMY_PASSWORD_HASH = '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy';

/** Memvalidasi credentials dan mengembalikan identitas session tanpa password.
 *  Database di-inject composition root — core tidak memegang prisma singleton. */
export async function authenticateCredentials(input: unknown, database: UserAuthReader): Promise<AuthIdentity | null> {
  // NextAuth Credentials mengirim seluruh body callback (csrfToken, callbackUrl,
  // json, …). Ambil hanya email/password agar .strict() di loginSchema tidak
  // menolak login web yang sah.
  const raw = (input ?? {}) as Record<string, unknown>;
  const parsed = loginSchema.safeParse({
    email: raw.email,
    password: raw.password,
  });
  if (!parsed.success) return null;
  const email = parsed.data.email.trim().toLowerCase();
  const user = await database.user.findUnique({
    where: { email },
    include: { pegawai: { include: { unitKerja: { select: { id: true, code: true, name: true } } } } },
  });
  const isEligible = Boolean(user && !user.deletedAt && user.isActive && user.pegawai && !user.pegawai.deletedAt && user.pegawai.status === 'AKTIF');

  // Dummy compare menyamakan jalur CPU untuk akun yang tidak ditemukan/tidak layak.
  const passwordsMatch = await verifyPassword(parsed.data.password, isEligible && user ? user.password : DUMMY_PASSWORD_HASH);
  if (!isEligible || !user?.pegawai || !passwordsMatch) return null;

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    image: user.image,
    pegawai: {
      id: user.pegawai.id,
      nip: user.pegawai.nip,
      namaLengkap: user.pegawai.namaLengkap,
      jabatan: user.pegawai.jabatan,
      role: user.pegawai.role,
      unitKerja: user.pegawai.unitKerja,
    },
  };
}
