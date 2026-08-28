/**
 * Modul: Port database core.
 * Tanggung jawab: Kontrak struktural minimal untuk query lintas-agregat yang
 *   dibutuhkan use case core — TANPA impor Prisma/infrastructure.
 *
 * Trade-off SENGATJA: parameter `args: unknown` melepaskan type-safety payload
 * Prisma di dalam core. Keamanan tipe query dijaga di boundary composition
 * (adapter) dan test; menyalin tipe payload Prisma lengkap ke sini justru
 * membocorkan infrastructure ke core.
 */

/** Baris user + pegawai hasil query autentikasi credentials. */
export interface UserAuthRecord {
  id: string;
  email: string;
  password: string;
  name: string;
  image: string | null;
  isActive: boolean;
  deletedAt: Date | null;
  pegawai: {
    id: string;
    nip: string;
    namaLengkap: string;
    jabatan: string;
    role: string;
    status: string;
    deletedAt: Date | null;
    unitKerja: { id: string; code: string; name: string };
  } | null;
}

/** Port reader user untuk autentikasi credentials. */
export interface UserAuthReader {
  user: {
    findUnique(args: unknown): Promise<UserAuthRecord | null>;
  };
}

/** Baris user + pegawai untuk profil bootstrap mobile (GET /api/v1/auth/me). */
export interface AuthProfileRecord {
  id: string;
  email: string;
  name: string;
  image: string | null;
  pegawai: {
    id: string;
    nip: string;
    namaLengkap: string;
    jabatan: string;
    role: string;
    unitKerja: { id: string; code: string; name: string };
  } | null;
}

/** Port reader profil user untuk use case GetAuthProfile. */
export interface UserProfileReader {
  user: {
    findFirst(args: unknown): Promise<AuthProfileRecord | null>;
  };
}

/** Port reader membership anggota tim untuk otorisasi penugasan-target. */
export interface AnggotaTimReader {
  anggotaTim: {
    findFirst(args: unknown): Promise<{ id: string } | null>;
  };
}

/** Port reader hierarki tim (induk) untuk validasi CreatePenugasanTarget. */
export interface TimIndukReader {
  tim: {
    findUnique(args: unknown): Promise<{ id: string; indukTimId: string | null } | null>;
  };
}

/** Dependency db use case penugasan-target (validasi ketua tim). */
export type PenugasanTargetDb = AnggotaTimReader;

/** Dependency db CreatePenugasanTarget (validasi ketua + hierarki induk tim). */
export type CreatePenugasanTargetDb = AnggotaTimReader & TimIndukReader;

/**
 * Baris aktivitas + join rkAnggota/proyek/rkKetua/iku untuk snapshot laporan.
 * Superset dari field yang dipakai scope TIM maupun PEGAWAI karena payload
 * select tiap query berbeda.
 */
export interface AktivitasLaporanRow {
  id: string;
  code: string;
  name: string;
  status: string;
  dueDate: Date | null;
  completedAt: Date | null;
  rkAnggota: {
    id: string;
    name: string;
    proyek: {
      id: string;
      code: string;
      name: string;
      rkKetua: {
        id: string;
        code: string;
        name: string;
        iku: { id: string; code: string; name: string };
      };
    };
  };
}

/** Baris anggota tim + pegawai untuk capaian laporan bulanan. */
export interface AnggotaTimLaporanRow {
  pegawaiId: string;
  pegawai: { id: string; namaLengkap: string; nip: string };
}

/** Port db untuk LaporanBulananBuilder dan auto-generate saat close siklus. */
export interface LaporanBulananDb {
  tim: {
    findUnique(args: unknown): Promise<{ id: string; name: string } | null>;
  };
  pegawai: {
    findUnique(args: unknown): Promise<{ id: string; namaLengkap: string; nip: string } | null>;
  };
  aktivitas: {
    findMany(args: unknown): Promise<AktivitasLaporanRow[]>;
  };
  anggotaTim: {
    findMany(args: unknown): Promise<AnggotaTimLaporanRow[]>;
  };
}
