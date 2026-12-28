/**
 * Modul: Konstanta: role.constants.ts
 * Tanggung jawab: Label tampilan untuk `OrganizationRole`.
 *
 * Kode role berbasis fungsi dan sama di semua satker. Label yang tampil
 * mengikuti jenis satker, karena jabatan yang setara bernama berbeda:
 * Bagian Umum di BPS Provinsi, Subbagian Umum di BPS Kabupaten/Kota.
 * Ketua Tim bukan role: statusnya dibaca dari `AnggotaTim.isKetua` (ADR 0010).
 * Super Admin adalah role teknis pengelola aplikasi, bukan jabatan BPS (ADR 0013).
 */

export const ORGANIZATION_ROLES = ["SUPER_ADMIN", "KEPALA", "UMUM", "PEGAWAI", "AUDITOR"] as const;

export type OrganizationRoleCode = (typeof ORGANIZATION_ROLES)[number];

export type JenisSatkerCode = "PROVINSI" | "KABKOTA";

const ROLE_LABELS: Record<OrganizationRoleCode, Record<JenisSatkerCode | "NETRAL", string>> = {
  SUPER_ADMIN: { PROVINSI: "Super Admin", KABKOTA: "Super Admin", NETRAL: "Super Admin" },
  KEPALA: {
    PROVINSI: "Kepala BPS Provinsi",
    KABKOTA: "Kepala BPS Kabupaten/Kota",
    NETRAL: "Kepala BPS",
  },
  UMUM: {
    PROVINSI: "Bagian Umum",
    KABKOTA: "Subbagian Umum",
    NETRAL: "Bagian/Subbagian Umum",
  },
  PEGAWAI: { PROVINSI: "Pegawai", KABKOTA: "Pegawai", NETRAL: "Pegawai" },
  AUDITOR: { PROVINSI: "Auditor", KABKOTA: "Auditor", NETRAL: "Auditor" },
};

/** Super Admin: semua hak Kepala dan Bagian Umum, di semua satker (ADR 0013). */
export function isSuperAdminRole(role: string | null | undefined): boolean {
  return role === "SUPER_ADMIN";
}

/** Role yang memegang hak Kepala. */
export function hasKepalaRights(role: string | null | undefined): boolean {
  return role === "KEPALA" || isSuperAdminRole(role);
}

/** Role pengelola organisasi: Kepala, Bagian Umum, dan Super Admin. */
export function isAdminRole(role: string | null | undefined): boolean {
  return role === "UMUM" || hasKepalaRights(role);
}

function isRoleCode(role: string): role is OrganizationRoleCode {
  return (ORGANIZATION_ROLES as readonly string[]).includes(role);
}

/**
 * Label role untuk ditampilkan. Tanpa jenis satker, label netral yang berlaku
 * di provinsi maupun kabupaten/kota dipakai. Kode tak dikenal dikembalikan apa adanya.
 */
export function roleLabel(role: string | null | undefined, jenisSatker?: string | null): string {
  if (!role) return "";
  if (!isRoleCode(role)) return role;
  const satker: JenisSatkerCode | "NETRAL" =
    jenisSatker === "PROVINSI" || jenisSatker === "KABKOTA" ? jenisSatker : "NETRAL";
  return ROLE_LABELS[role][satker];
}

/**
 * Opsi select role, labelnya disesuaikan dengan jenis satker bila diketahui.
 * Super Admin hanya ditawarkan kepada Super Admin; server tetap menolak yang lain.
 */
export function getRoleOptions(
  jenisSatker?: string | null,
  actorRole?: string | null,
): Array<{ value: OrganizationRoleCode; label: string }> {
  const roles = ORGANIZATION_ROLES.filter((value) => !isSuperAdminRole(value) || isSuperAdminRole(actorRole));
  return roles.map((value) => ({ value, label: roleLabel(value, jenisSatker) }));
}
