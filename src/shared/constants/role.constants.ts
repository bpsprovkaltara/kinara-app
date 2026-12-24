/**
 * Modul: Konstanta: role.constants.ts
 * Tanggung jawab: Label tampilan untuk `OrganizationRole`.
 *
 * Kode role berbasis fungsi dan sama di semua satker. Label yang tampil
 * mengikuti jenis satker, karena jabatan yang setara bernama berbeda:
 * Bagian Umum di BPS Provinsi, Subbagian Umum di BPS Kabupaten/Kota.
 */

export const ORGANIZATION_ROLES = ["KEPALA", "UMUM", "ATASAN", "PEGAWAI", "AUDITOR"] as const;

export type OrganizationRoleCode = (typeof ORGANIZATION_ROLES)[number];

export type JenisSatkerCode = "PROVINSI" | "KABKOTA";

const ROLE_LABELS: Record<OrganizationRoleCode, Record<JenisSatkerCode | "NETRAL", string>> = {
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
  ATASAN: { PROVINSI: "Atasan", KABKOTA: "Atasan", NETRAL: "Atasan" },
  PEGAWAI: { PROVINSI: "Pegawai", KABKOTA: "Pegawai", NETRAL: "Pegawai" },
  AUDITOR: { PROVINSI: "Auditor", KABKOTA: "Auditor", NETRAL: "Auditor" },
};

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

/** Opsi select role, labelnya disesuaikan dengan jenis satker bila diketahui. */
export function getRoleOptions(jenisSatker?: string | null): Array<{ value: OrganizationRoleCode; label: string }> {
  return ORGANIZATION_ROLES.map((value) => ({ value, label: roleLabel(value, jenisSatker) }));
}
