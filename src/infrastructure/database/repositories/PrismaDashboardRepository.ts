/**
 * Modul: Repository: PrismaDashboardRepository
 * Tanggung jawab: Implementasi Prisma untuk IDashboardRepository.
 *   Memindahkan semua query raw Prisma dari route dashboard/metrics ke layer
 *   infrastruktur, VERBATIM — tidak ada perubahan logika query.
 */

import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import type {
  IDashboardRepository,
  DashboardScope,
  DashboardProjectRow,
  DashboardActivityGroupRow,
  DashboardIkuRow,
  DashboardTeamRow,
  DashboardRecentActivityRow,
  DashboardPegawaiRow,
  DashboardLeaderboardRow,
  DashboardActivityStatusRow,
} from '@/core/repositories/IDashboardRepository';

/**
 * Role dengan scope data org-wide pada dashboard. AUDITOR adalah oversight
 * read-only — memperoleh kumpulan data seluruh organisasi seperti PPK,
 * tanpa hak write apa pun (lihat role-policy).
 */
function isOrgWideRole(role?: string | null): boolean {
  return role === 'PPK' || role === 'AUDITOR';
}

export class PrismaDashboardRepository implements IDashboardRepository {
  constructor(private prisma: PrismaClient) {}

  /**
   * Ambil proyek berdasarkan scope role.
   * PPK: semua proyek aktif. Pegawai: proyek yang melibatkan dirinya.
   */
  async findScopedProjects(scope: DashboardScope): Promise<DashboardProjectRow[]> {
    const isPegawaiOnly = !isOrgWideRole(scope.role);
    const pegawaiId = scope.pegawaiId;

    const rows = await this.prisma.proyek.findMany({
      where: isPegawaiOnly ? {
        OR: [
          { pics: { some: { pegawaiId } } },
          { rkAnggota: { some: { anggota: { some: { pegawaiId } } } } },
          { rkKetua: { tim: { anggota: { some: { pegawaiId } } } } }
        ],
        deletedAt: null
      } : { deletedAt: null },
      select: {
        id: true,
        name: true,
        code: true,
        status: true,
        endDate: true,
        pics: {
          select: {
            isPrimary: true,
            pegawai: { select: { namaLengkap: true } },
          },
          orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
        },
        rkKetua: {
          select: {
            ikuId: true,
            timId: true,
            tim: { select: { name: true } },
          }
        },
        rkAnggota: {
          where: { deletedAt: null },
          select: { id: true },
        },
      }
    });

    // Cast status ke string agar kompatibel dengan interface
    return rows as unknown as DashboardProjectRow[];
  }

  /**
   * GroupBy aktivitas per rkAnggotaId dan status.
   * Mengembalikan [] bila ids kosong (identik dengan perilaku route lama).
   */
  async groupActivityStatusByRkAnggota(
    rkAnggotaIds: string[],
  ): Promise<DashboardActivityGroupRow[]> {
    if (rkAnggotaIds.length === 0) return [];

    const rows = await this.prisma.aktivitas.groupBy({
      by: ['rkAnggotaId', 'status'],
      where: {
        rkAnggotaId: { in: rkAnggotaIds },
        deletedAt: null,
      },
      _count: { _all: true },
    });

    return rows as unknown as DashboardActivityGroupRow[];
  }

  /**
   * Ambil IKU berdasarkan scope role.
   * PPK: semua IKU. Pegawai: IKU di tim yang diikuti.
   */
  async findScopedIkus(scope: DashboardScope): Promise<DashboardIkuRow[]> {
    const isPegawaiOnly = !isOrgWideRole(scope.role);
    const pegawaiId = scope.pegawaiId;

    const rows = await this.prisma.iKU.findMany({
      where: isPegawaiOnly ? {
        rkKetua: { some: { tim: { anggota: { some: { pegawaiId } } } } },
        deletedAt: null
      } : { deletedAt: null },
      select: {
        id: true,
        code: true,
        name: true,
        target: true,
        rkKetua: {
          where: { deletedAt: null },
          select: { id: true },
        }
      }
    });

    return rows as unknown as DashboardIkuRow[];
  }

  /**
   * Ambil tim beserta anggota berdasarkan scope role.
   * PPK: semua tim. Pegawai: tim yang diikuti.
   */
  async findScopedTeams(scope: DashboardScope): Promise<DashboardTeamRow[]> {
    const isPegawaiOnly = !isOrgWideRole(scope.role);
    const pegawaiId = scope.pegawaiId;

    const rows = await this.prisma.tim.findMany({
      where: isPegawaiOnly ? {
        anggota: { some: { pegawaiId } },
        deletedAt: null
      } : { deletedAt: null },
      select: {
        id: true,
        name: true,
        anggota: {
          where: { deletedAt: null },
          select: {
            pegawaiId: true,
            isKetua: true,
            pegawai: { select: { namaLengkap: true } },
          },
        }
      }
    });

    return rows as unknown as DashboardTeamRow[];
  }

  /**
   * Ambil 4 aktivitas terbaru berdasarkan scope role, urut updatedAt desc.
   */
  async findRecentActivities(scope: DashboardScope): Promise<DashboardRecentActivityRow[]> {
    const isPegawaiOnly = !isOrgWideRole(scope.role);
    const pegawaiId = scope.pegawaiId;

    const rows = await this.prisma.aktivitas.findMany({
      where: isPegawaiOnly ? {
        rkAnggota: {
          anggota: { some: { pegawaiId } },
        },
        deletedAt: null,
      } : { deletedAt: null },
      orderBy: { updatedAt: 'desc' },
      take: 4,
      select: {
        id: true,
        name: true,
        status: true,
        completedAt: true,
        dueDate: true,
      },
    });

    return rows as unknown as DashboardRecentActivityRow[];
  }

  /**
   * Ambil semua pegawai aktif beserta keanggotaan RKAnggota dan Tim.
   * Dipakai untuk membentuk leaderboard.
   */
  async findActivePegawaiWithMembership(): Promise<DashboardPegawaiRow[]> {
    const rows = await this.prisma.pegawai.findMany({
      where: { deletedAt: null, status: 'AKTIF' },
      select: {
        id: true,
        namaLengkap: true,
        status: true,
        anggotaRKAnggota: {
          where: { deletedAt: null },
          select: { rkAnggotaId: true },
        },
        anggotaTim: {
          where: { deletedAt: null },
          select: {
            tim: { select: { name: true } },
          },
        }
      }
    });

    return rows as unknown as DashboardPegawaiRow[];
  }

  /**
   * Ambil N pegawai teratas leaderboard — agregasi achievement/rkCount dihitung
   * di SQL, menggantikan fetch seluruh pegawai + agregasi JS + slice top-5.
   *
   * Replikasi persis semantik JS lama:
   * - kandidat: pegawai aktif (deleted_at IS NULL, status = 'AKTIF')
   * - rkCount: baris anggota_rk_anggota aktif milik pegawai
   * - total/done: aktivitas aktif yang terikat ke rkAnggota keanggotaan tersebut
   * - achievement = ROUND(100*done/total), 0 bila total 0 (round positif sama
   *   antara Math.round JS dan ROUND PostgreSQL)
   * - team: nama tim dari keanggotaan tim aktif pertama, fallback 'Tanpa Tim'
   *
   * Tie-break (achievement dan completed_count sama): p.id — sort JS lama
   * stabil terhadap urutan findMany yang tidak terdefinisi, sehingga tie tidak
   * dapat direproduksi deterministik; id dipilih agar hasil query stabil.
   * Cast ::int dipakai agar $queryRaw mengembalikan number (bukan BigInt/Decimal).
   * Nama tabel/kolom mengikuti @map di schema.prisma.
   */
  async findTopPegawaiLeaderboard(limit: number): Promise<DashboardLeaderboardRow[]> {
    const rows = await this.prisma.$queryRaw<Array<{
      id: string;
      name: string;
      team: string;
      status: string;
      rk_count: number;
      completed_count: number;
      total_count: number;
      achievement: number;
    }>>`
      SELECT
        p.id,
        p.nama_lengkap AS name,
        COALESCE(tf.team_name, 'Tanpa Tim') AS team,
        p.status::text AS status,
        COALESCE(rk.rk_count, 0)::int AS rk_count,
        COALESCE(ac.done_count, 0)::int AS completed_count,
        COALESCE(ac.total_count, 0)::int AS total_count,
        CASE WHEN COALESCE(ac.total_count, 0) > 0
          THEN ROUND(100.0 * COALESCE(ac.done_count, 0) / ac.total_count)::int
          ELSE 0
        END::int AS achievement
      FROM pegawai p
      LEFT JOIN (
        SELECT arka.pegawai_id, COUNT(*)::int AS rk_count
        FROM anggota_rk_anggota arka
        WHERE arka.deleted_at IS NULL
        GROUP BY arka.pegawai_id
      ) rk ON rk.pegawai_id = p.id
      LEFT JOIN (
        SELECT arka.pegawai_id,
               COUNT(*)::int AS total_count,
               COUNT(*) FILTER (WHERE a.status = 'DONE')::int AS done_count
        FROM anggota_rk_anggota arka
        JOIN aktivitas a
          ON a.rk_anggota_id = arka.rk_anggota_id
          AND a.deleted_at IS NULL
        WHERE arka.deleted_at IS NULL
        GROUP BY arka.pegawai_id
      ) ac ON ac.pegawai_id = p.id
      LEFT JOIN LATERAL (
        SELECT t.name AS team_name
        FROM anggota_tim at2
        JOIN tim t ON t.id = at2.tim_id
        WHERE at2.pegawai_id = p.id
          AND at2.deleted_at IS NULL
        LIMIT 1
      ) tf ON true
      WHERE p.deleted_at IS NULL
        AND p.status = 'AKTIF'
      ORDER BY achievement DESC, completed_count DESC, p.id
      LIMIT ${limit}
    `;

    return rows.map(toLeaderboardRow);
  }

  /**
   * Ambil entri leaderboard satu pegawai by id (detail viewer) — query sama
   * dengan findTopPegawaiLeaderboard tanpa LIMIT. Null bila tidak aktif.
   */
  async findPegawaiLeaderboardEntry(pegawaiId: string): Promise<DashboardLeaderboardRow | null> {
    const rows = await this.prisma.$queryRaw<Array<{
      id: string;
      name: string;
      team: string;
      status: string;
      rk_count: number;
      completed_count: number;
      total_count: number;
      achievement: number;
    }>>`
      SELECT
        p.id,
        p.nama_lengkap AS name,
        COALESCE(tf.team_name, 'Tanpa Tim') AS team,
        p.status::text AS status,
        COALESCE(rk.rk_count, 0)::int AS rk_count,
        COALESCE(ac.done_count, 0)::int AS completed_count,
        COALESCE(ac.total_count, 0)::int AS total_count,
        CASE WHEN COALESCE(ac.total_count, 0) > 0
          THEN ROUND(100.0 * COALESCE(ac.done_count, 0) / ac.total_count)::int
          ELSE 0
        END::int AS achievement
      FROM pegawai p
      LEFT JOIN (
        SELECT arka.pegawai_id, COUNT(*)::int AS rk_count
        FROM anggota_rk_anggota arka
        WHERE arka.deleted_at IS NULL
        GROUP BY arka.pegawai_id
      ) rk ON rk.pegawai_id = p.id
      LEFT JOIN (
        SELECT arka.pegawai_id,
               COUNT(*)::int AS total_count,
               COUNT(*) FILTER (WHERE a.status = 'DONE')::int AS done_count
        FROM anggota_rk_anggota arka
        JOIN aktivitas a
          ON a.rk_anggota_id = arka.rk_anggota_id
          AND a.deleted_at IS NULL
        WHERE arka.deleted_at IS NULL
        GROUP BY arka.pegawai_id
      ) ac ON ac.pegawai_id = p.id
      LEFT JOIN LATERAL (
        SELECT t.name AS team_name
        FROM anggota_tim at2
        JOIN tim t ON t.id = at2.tim_id
        WHERE at2.pegawai_id = p.id
          AND at2.deleted_at IS NULL
        LIMIT 1
      ) tf ON true
      WHERE p.deleted_at IS NULL
        AND p.status = 'AKTIF'
        AND p.id = ${pegawaiId}
    `;

    return rows[0] ? toLeaderboardRow(rows[0]) : null;
  }

  /**
   * Hitung statistik HR global: total pegawai, pegawai aktif, total tim,
   * jumlah pegawai unik yang terlibat di tim.
   * involvedPegawai dihitung di database lewat COUNT(DISTINCT) — tidak lagi
   * mem-fetch satu row per anggota tim hanya untuk `.length`.
   */
  async getHrCounts(): Promise<{
    totalPegawai: number;
    activePegawai: number;
    totalTim: number;
    involvedPegawai: number;
  }> {
    // Nama tabel/kolom mengikuti @map di schema.prisma: anggota_tim(pegawai_id, deleted_at).
    const [totalPegawai, activePegawai, totalTim, involvedRows] = await Promise.all([
      this.prisma.pegawai.count({ where: { deletedAt: null } }),
      this.prisma.pegawai.count({ where: { deletedAt: null, status: 'AKTIF' } }),
      this.prisma.tim.count({ where: { deletedAt: null } }),
      this.prisma.$queryRaw<Array<{ count: bigint }>>`
        SELECT COUNT(DISTINCT pegawai_id) AS count
        FROM anggota_tim
        WHERE deleted_at IS NULL
      `,
    ]);

    return {
      totalPegawai,
      activePegawai,
      totalTim,
      involvedPegawai: Number(involvedRows[0].count),
    };
  }

  /**
   * Hitung metrik spesifik unit kerja: jumlah pegawai, proyek, proyek berjalan,
   * dan distribusi status aktivitas.
   * Dipanggil hanya bila unitKerjaId truthy.
   */
  async getUnitRawMetrics(unitKerjaId: string): Promise<{
    unitPegawaiCount: number;
    unitProyekCount: number;
    unitProyekBerjalan: number;
    unitActivityRows: DashboardActivityStatusRow[];
  }> {
    const [unitPegawaiCount, unitProyekCount, unitProyekBerjalan, unitActivityRows] =
      await Promise.all([
        this.prisma.pegawai.count({
          where: { unitKerjaId, deletedAt: null }
        }),
        this.prisma.proyek.count({
          where: {
            OR: [
              { pics: { some: { pegawai: { unitKerjaId } } } },
              { rkKetua: { tim: { anggota: { some: { pegawai: { unitKerjaId } } } } } }
            ],
            deletedAt: null
          }
        }),
        this.prisma.proyek.count({
          where: {
            OR: [
              { pics: { some: { pegawai: { unitKerjaId } } } },
              { rkKetua: { tim: { anggota: { some: { pegawai: { unitKerjaId } } } } } }
            ],
            status: 'BERJALAN',
            deletedAt: null
          }
        }),
        this.prisma.aktivitas.groupBy({
          by: ['status'],
          where: {
            rkAnggota: {
              proyek: {
                OR: [
                  { pics: { some: { pegawai: { unitKerjaId } } } },
                  { rkKetua: { tim: { anggota: { some: { pegawai: { unitKerjaId } } } } } },
                ],
              },
            },
            deletedAt: null,
          },
          _count: { _all: true },
        }),
      ]);

    return {
      unitPegawaiCount,
      unitProyekCount,
      unitProyekBerjalan,
      unitActivityRows: unitActivityRows as unknown as DashboardActivityStatusRow[],
    };
  }

  /**
   * Hitung total RKAnggota untuk daftar proyek ketua.
   * Mengembalikan 0 bila projectIds kosong.
   */
  async countRkAnggotaForProjects(projectIds: string[]): Promise<number> {
    if (projectIds.length === 0) return 0;

    return this.prisma.rKAnggota.count({
      where: {
        proyekId: { in: projectIds },
        deletedAt: null
      }
    });
  }
}

/** Map baris raw snake_case leaderboard ke DashboardLeaderboardRow. */
function toLeaderboardRow(r: {
  id: string;
  name: string;
  team: string;
  status: string;
  rk_count: number;
  completed_count: number;
  total_count: number;
  achievement: number;
}): DashboardLeaderboardRow {
  return {
    id: r.id,
    name: r.name,
    team: r.team,
    status: r.status,
    rkCount: r.rk_count,
    completedCount: r.completed_count,
    totalCount: r.total_count,
    achievement: r.achievement,
  };
}
