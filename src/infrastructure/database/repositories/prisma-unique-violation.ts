/**
 * Modul: Helper pelanggaran unique constraint kode aktif
 * Tanggung jawab: Mengidentifikasi error Prisma P2002 yang berasal dari partial
 *   unique index kode aktif (`*_code_active_key` / `*_kode_active_key`) agar
 *   pemanggil dapat me-retry race generateNextCode secara aman.
 *
 * Hanya pelanggaran pada index kode aktif yang terdeteksi true. P2002 dari
 * constraint/relasi lain (mis. keunikan relasi anggota tim) tetap dilempar
 * agar tidak ditelan loop retry.
 */
import { Prisma } from '@/infrastructure/database/prisma/generated-client';

/**
 * True bila error adalah P2002 (pelanggaran unique) pada index kode aktif.
 * Prisma dapat melaporkan meta.target sebagai nama index (string) atau
 * daftar field; kedua bentuk ditangani.
 */
export function isUniqueCodeViolation(error: unknown): boolean {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) return false;
  if (error.code !== 'P2002') return false;

  const target = (error.meta as { target?: unknown } | undefined)?.target;

  if (typeof target === 'string') {
    return /_co?de_active_key$/.test(target);
  }

  if (Array.isArray(target)) {
    return target.some(
      (t) =>
        (typeof t === 'string' && /_co?de_active_key$/.test(t)) ||
        t === 'code' ||
        t === 'kode',
    );
  }

  return false;
}
