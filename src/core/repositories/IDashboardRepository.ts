/**
 * Modul: Repository interface: IDashboardRepository
 * Tanggung jawab: Kontrak query read-model dashboard — bebas framework,
 *   hanya mendefinisikan shape data dan operasi query agregat.
 */

// ---------------------------------------------------------------------------
// Scope
// ---------------------------------------------------------------------------

/** Scope otorisasi yang menentukan filter query dashboard. */
export interface DashboardScope {
  role: string | undefined;
  pegawaiId: string | undefined;
  unitKerjaId: string | null;
}

// ---------------------------------------------------------------------------
// Row types (shape passthrough hasil select Prisma)
// ---------------------------------------------------------------------------

/** Baris proyek hasil findScopedProjects. */
export interface DashboardProjectRow {
  id: string;
  name: string;
  code: string;
  status: string;
  endDate: Date | null;
  pics: {
    isPrimary: boolean;
    pegawai: { namaLengkap: string };
  }[];
  rkKetua: {
    ikuId: string;
    timId: string | null;
    tim: { name: string } | null;
  } | null;
  rkAnggota: { id: string }[];
}

/** Baris groupBy aktivitas per rkAnggotaId (dipakai project & leaderboard). */
export interface DashboardActivityGroupRow {
  rkAnggotaId: string;
  status: string;
  _count: { _all: number };
}

/** Baris IKU hasil findScopedIkus. */
export interface DashboardIkuRow {
  id: string;
  code: string;
  name: string;
  target: unknown; // Decimal dari Prisma, dikonversi Number() di use case
  rkKetua: { id: string }[];
}

/** Baris tim hasil findScopedTeams. */
export interface DashboardTeamRow {
  id: string;
  name: string;
  anggota: {
    pegawaiId: string;
    isKetua: boolean;
    pegawai: { namaLengkap: string };
  }[];
}

/** Baris aktivitas recent (4 terakhir). */
export interface DashboardRecentActivityRow {
  id: string;
  name: string;
  status: string;
  completedAt: Date | null;
  dueDate: Date | null;
}

/** Baris pegawai aktif dengan relasi keanggotaan (leaderboard). */
export interface DashboardPegawaiRow {
  id: string;
  namaLengkap: string;
  status: string;
  anggotaRKAnggota: { rkAnggotaId: string }[];
  anggotaTim: {
    tim: { name: string };
  }[];
}

/**
 * Baris leaderboard dengan agregat aktivitas yang dihitung di SQL.
 * Semantik identik dengan agregasi JS lama: achievement = round(done/total*100)
 * (0 bila total 0), rkCount = keanggotaan RKAnggota aktif, team = tim pertama
 * atau 'Tanpa Tim'.
 */
export interface DashboardLeaderboardRow {
  id: string;
  name: string;
  team: string;
  status: string;
  rkCount: number;
  completedCount: number;
  totalCount: number;
  achievement: number;
}

/** Baris groupBy aktivitas per status (unit kerja). */
export interface DashboardActivityStatusRow {
  status: string;
  _count: { _all: number };
}

// ---------------------------------------------------------------------------
// Interface
// ---------------------------------------------------------------------------

/**
 * Kontrak repository read-model dashboard.
 * Setiap method mewakili satu atau beberapa query Prisma yang dipindahkan
 * dari route ke lapisan infrastruktur.
 */
export interface IDashboardRepository {
  /** Ambil daftar proyek berdasarkan scope role (PPK vs pegawai). */
  findScopedProjects(scope: DashboardScope): Promise<DashboardProjectRow[]>;

  /**
   * Hitung jumlah aktivitas per rkAnggotaId dan status (groupBy).
   * Mengembalikan array kosong bila ids kosong.
   */
  groupActivityStatusByRkAnggota(
    rkAnggotaIds: string[],
  ): Promise<DashboardActivityGroupRow[]>;

  /** Ambil daftar IKU berdasarkan scope role. */
  findScopedIkus(scope: DashboardScope): Promise<DashboardIkuRow[]>;

  /** Ambil daftar tim beserta anggota berdasarkan scope role. */
  findScopedTeams(scope: DashboardScope): Promise<DashboardTeamRow[]>;

  /** Ambil 4 aktivitas terbaru berdasarkan scope role (urut updatedAt desc). */
  findRecentActivities(
    scope: DashboardScope,
  ): Promise<DashboardRecentActivityRow[]>;

  /** Ambil semua pegawai aktif beserta keanggotaan RKAnggota dan Tim (leaderboard). */
  findActivePegawaiWithMembership(): Promise<DashboardPegawaiRow[]>;

  /**
   * Ambil N pegawai teratas leaderboard dengan agregat dihitung di SQL.
   * Ranking setara sort JS lama: achievement desc, completedCount desc.
   */
  findTopPegawaiLeaderboard(limit: number): Promise<DashboardLeaderboardRow[]>;

  /**
   * Ambil entri leaderboard satu pegawai berdasarkan id (detail viewer).
   * Mengembalikan null bila pegawai tidak ditemukan / tidak aktif.
   */
  findPegawaiLeaderboardEntry(pegawaiId: string): Promise<DashboardLeaderboardRow | null>;

  /**
   * Hitung statistik HR global (4 count).
   * totalPegawai, activePegawai, totalTim, involvedPegawai (unik pegawai di anggotaTim).
   */
  getHrCounts(): Promise<{
    totalPegawai: number;
    activePegawai: number;
    totalTim: number;
    involvedPegawai: number;
  }>;

  /**
   * Hitung metrik spesifik unit kerja (4 query).
   * Dipanggil hanya bila unitKerjaId truthy.
   */
  getUnitRawMetrics(unitKerjaId: string): Promise<{
    unitPegawaiCount: number;
    unitProyekCount: number;
    unitProyekBerjalan: number;
    unitActivityRows: DashboardActivityStatusRow[];
  }>;

  /**
   * Hitung total RKAnggota untuk daftar proyek.
   * Mengembalikan 0 bila projectIds kosong.
   */
  countRkAnggotaForProjects(projectIds: string[]): Promise<number>;
}
