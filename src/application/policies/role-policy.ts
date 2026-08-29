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

/**
 * Memeriksa apakah aktor adalah PPK.
 * Digunakan di route IKU — hanya PPK yang boleh membuat/mengubah/menghapus IKU.
 */
export function isPPK(session: SessionWithRole): boolean {
  return session?.user?.pegawai?.role === 'PPK';
}

/**
 * Memeriksa apakah aktor adalah PPK atau ADMIN_HR.
 * Digunakan di route Pegawai, integrations kipapp, dan tim untuk operasi write.
 */
export function isAdminOrHR(session: SessionWithRole): boolean {
  const role = session?.user?.pegawai?.role;
  return role === 'PPK' || role === 'ADMIN_HR';
}

/**
 * Memeriksa apakah aktor adalah AUDITOR.
 * AUDITOR adalah oversight read-only lintas organisasi — tidak memiliki
 * write pada entity mana pun.
 */
export function isAuditor(session: SessionWithRole): boolean {
  return session?.user?.pegawai?.role === 'AUDITOR';
}

/**
 * Memeriksa apakah aktor boleh melihat daftar/detail IKU.
 * PPK, ADMIN_HR, ATASAN, dan AUDITOR (oversight) dapat membaca IKU.
 */
export function canAccessIKU(session: SessionWithRole): boolean {
  const role = session?.user?.pegawai?.role;
  return ['PPK', 'ADMIN_HR', 'ATASAN', 'AUDITOR'].includes(role ?? '');
}

/**
 * Memeriksa apakah aktor boleh melihat daftar/detail Pegawai.
 * PPK, ADMIN_HR, ATASAN, dan AUDITOR (oversight) dapat membaca data pegawai.
 */
export function canAccessPegawai(session: SessionWithRole): boolean {
  const role = session?.user?.pegawai?.role;
  return ['PPK', 'ADMIN_HR', 'ATASAN', 'AUDITOR'].includes(role ?? '');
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
 * - PPK/ADMIN_HR: tidak ada filter (melihat semua tim).
 * - ATASAN: filter berdasarkan unit kerja.
 * - Lainnya: filter berdasarkan pegawai yang menjadi anggota tim.
 */
export function getScopedTimFilters(session: SessionForTimScope): Record<string, string> {
  const role = session?.user?.pegawai?.role;
  if (role === 'PPK' || role === 'ADMIN_HR') return {};
  // AUDITOR: oversight read-only — melihat seluruh tim organisasi.
  if (role === 'AUDITOR') return {};
  if (role === 'ATASAN') {
    return { unitKerjaId: session?.user?.pegawai?.unitKerja?.id ?? '__no_unit_kerja__' };
  }
  const pegawaiId = session?.user?.pegawai?.id;
  return { anggotaPegawaiId: (typeof pegawaiId === 'string' && pegawaiId.length > 0 ? pegawaiId : null) ?? '__no_pegawai__' };
}
