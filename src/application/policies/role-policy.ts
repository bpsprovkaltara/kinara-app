/**
 * Modul: Policy: role-policy.ts
 * Tanggung jawab: Fungsi role-check berbasis session yang reusable lintas route.
 *
 * Semua fungsi murni (tanpa database) — hanya membaca data session.
 * Parameter menerima shape minimal session agar kompatibel dengan Session next-auth
 * maupun context integrations yang belum menggunakan Session penuh.
 */

/** Shape minimal session yang dibutuhkan oleh policy ini. */
type SessionWithRole = {
  user?: { pegawai?: { role?: string } | null } | null;
} | null | undefined;

/** AUDITOR dapat membaca data yang diizinkan, tanpa mengubahnya. */
export function isAuditor(session: SessionWithRole): boolean {
  return session?.user?.pegawai?.role === 'AUDITOR';
}

/**
 * Memeriksa apakah aktor adalah KEPALA.
 * Digunakan di route IKU — hanya KEPALA yang boleh membuat/mengubah/menghapus IKU.
 */
export function isKepala(session: SessionWithRole): boolean {
  return session?.user?.pegawai?.role === 'KEPALA';
}

/**
 * Memeriksa apakah aktor adalah Kepala atau Bagian Umum.
 * Digunakan di route Pegawai, integrations kipapp, dan tim untuk operasi write.
 */
export function isKepalaOrUmum(session: SessionWithRole): boolean {
  const role = session?.user?.pegawai?.role;
  return role === 'KEPALA' || role === 'UMUM';
}

/**
 * Memeriksa apakah aktor boleh melihat daftar/detail IKU.
 * KEPALA dan UMUM dapat membaca IKU. Ketua tim aktif juga boleh, dicek terpisah
 * lewat `isKetuaOfAnyActiveTim` karena status ketua berasal dari keanggotaan tim.
 */
export function canAccessIKU(session: SessionWithRole): boolean {
  const role = session?.user?.pegawai?.role;
  return ['KEPALA', 'UMUM'].includes(role ?? '');
}

/**
 * Memeriksa apakah aktor boleh melihat daftar/detail Pegawai.
 * KEPALA dan UMUM dapat membaca data pegawai.
 */
export function canAccessPegawai(session: SessionWithRole): boolean {
  const role = session?.user?.pegawai?.role;
  return ['KEPALA', 'UMUM'].includes(role ?? '');
}

/** Shape minimal session untuk getScopedTimFilters. */
type SessionForTimScope = {
  user?: {
    pegawai?: {
      role?: string | null;
      id?: string | null;
      unitKerja?: { id?: string | null } | null;
    } | null;
  } | null;
} | null | undefined;

/**
 * Mengembalikan filter query Tim berdasarkan peran aktor.
 * - Kepala/Bagian Umum: tidak ada filter (melihat semua tim).
 * - Lainnya: filter berdasarkan pegawai yang menjadi anggota tim.
 */
export function getScopedTimFilters(session: SessionForTimScope): Record<string, string> {
  const role = session?.user?.pegawai?.role;
  if (role === 'KEPALA' || role === 'UMUM') return {};
  const pegawaiId = session?.user?.pegawai?.id;
  return { anggotaPegawaiId: (typeof pegawaiId === 'string' && pegawaiId.length > 0 ? pegawaiId : null) ?? '__no_pegawai__' };
}
