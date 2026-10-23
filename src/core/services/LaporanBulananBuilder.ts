/**
 * Modul: Service: LaporanBulananBuilder.ts
 * Tanggung jawab: Bangun snapshot laporan bulanan dengan mengagregasi data aktivitas
 *   dalam rentang bulan tertentu — scope TIM atau PEGAWAI.
 *
 * Semua query melewati Prisma (via PrismaClient), namun service ini tetap berada
 * di core/services karena tidak mengimpor apa pun dari infrastructure layer —
 * hanya menerima PrismaClient melalui constructor injection.
 */

import type { PrismaClient } from '@/infrastructure/database/prisma/generated-client';

export interface ProyekProgress {
  proyekId: string;
  proyekCode: string;
  proyekName: string;
  totalAktivitas: number;
  aktivitasSelesai: number;
  persenPenyelesaian: number;
}

export interface RKKetuaBreakdown {
  rkKetuaId: string;
  rkKetuaCode: string;
  rkKetuaName: string;
  proyekList: ProyekProgress[];
}

export interface IKUBreakdown {
  ikuId: string;
  ikuCode: string;
  ikuName: string;
  rkKetuaList: RKKetuaBreakdown[];
}

export interface AnggotaCapaian {
  pegawaiId: string;
  namaLengkap: string;
  nip: string;
  totalAktivitas: number;
  aktivitasSelesai: number;
  persenPenyelesaian: number;
}

export interface LaporanTimSnapshot {
  scope: 'TIM';
  timId: string;
  timName: string;
  tahun: number;
  bulan: number;
  generatedAt: string;
  siklusPenugasanId?: string | null;
  ringkasan: {
    totalAktivitas: number;
    aktivitasSelesai: number;
    persenPenyelesaian: number;
    totalProyek: number;
    breakdownStatus: Record<string, number>;
  };
  ikuBreakdown: IKUBreakdown[];
  anggotaCapaian: AnggotaCapaian[];
}

export interface LaporanPegawaiSnapshot {
  scope: 'PEGAWAI';
  pegawaiId: string;
  namaLengkap: string;
  nip: string;
  tahun: number;
  bulan: number;
  generatedAt: string;
  siklusPenugasanId?: string | null;
  ringkasan: {
    totalAktivitas: number;
    aktivitasSelesai: number;
    persenPenyelesaian: number;
    breakdownStatus: Record<string, number>;
  };
  aktivitasList: Array<{
    aktivitasId: string;
    code: string;
    name: string;
    status: string;
    dueDate?: string | null;
    completedAt?: string | null;
    tepakWaktu: boolean | null;
    rkAnggotaName: string;
    proyekName: string;
  }>;
}

export type LaporanSnapshot = LaporanTimSnapshot | LaporanPegawaiSnapshot;

/**
 * Query builder ini memfilter relasi `rkAnggota`, sehingga baris tanpa RK tidak
 * pernah muncul; guard ini hanya menyempitkan tipe sejak `rkAnggotaId` nullable (M2).
 */
function hasRkAnggota<T extends { rkAnggota: unknown }>(
  row: T,
): row is T & { rkAnggota: NonNullable<T['rkAnggota']> } {
  return row.rkAnggota !== null && row.rkAnggota !== undefined;
}

/** Builder laporan bulanan: orkestrasi query dan penyusunan snapshot. */
export class LaporanBulananBuilder {
  constructor(private prisma: PrismaClient) {}

  /**
   * Hitung rentang tanggal inklusif untuk tahun + bulan tertentu.
   */
  private bulanRange(tahun: number, bulan: number): { startDate: Date; endDate: Date } {
    const startDate = new Date(tahun, bulan - 1, 1);
    // Akhiri di batas eksak hari terakhir agar aktivitas pada tanggal tersebut ikut dihitung.
    const endDate = new Date(tahun, bulan, 0, 23, 59, 59, 999);
    return { startDate, endDate };
  }

  /**
   * Bangun snapshot untuk laporan scope TIM.
   */
  async buildTimSnapshot(
    timId: string,
    tahun: number,
    bulan: number,
    siklusPenugasanId?: string | null,
  ): Promise<{
    snapshot: Record<string, unknown>;
    totalAktivitas: number;
    aktivitasSelesai: number;
    persenPenyelesaian: number;
    totalProyek: number;
    judul: string;
  }> {
    const { startDate, endDate } = this.bulanRange(tahun, bulan);

    const tim = await this.prisma.tim.findUnique({
      where: { id: timId },
      select: { id: true, name: true },
    });
    if (!tim) throw new Error(`Tim ${timId} tidak ditemukan`);

    // Ambil semua aktivitas untuk tim ini dalam bulan yang diminta
    const aktivitasRows = (await this.prisma.aktivitas.findMany({
      where: {
        deletedAt: null,
        rkAnggota: {
          deletedAt: null,
          proyek: {
            deletedAt: null,
            rkKetua: { timId, deletedAt: null },
          },
        },
        OR: [
          { dueDate: { gte: startDate, lte: endDate } },
          { dueDate: null, createdAt: { gte: startDate, lte: endDate } },
        ],
      },
      select: {
        id: true,
        status: true,
        rkAnggota: {
          select: {
            id: true,
            proyek: {
              select: {
                id: true,
                code: true,
                name: true,
                rkKetua: {
                  select: {
                    id: true,
                    code: true,
                    name: true,
                    iku: { select: { id: true, code: true, name: true } },
                  },
                },
              },
            },
          },
        },
      },
    })).filter(hasRkAnggota);

    // Hitung ringkasan global
    let totalAktivitas = 0;
    let aktivitasSelesai = 0;
    const breakdownStatus: Record<string, number> = {};
    const proyekIds = new Set<string>();

    // Susun breakdown IKU → RKKetua → Proyek
    const ikuMap = new Map<string, IKUBreakdown>();
    const rkKetuaMap = new Map<string, RKKetuaBreakdown>();
    const proyekAktivitas = new Map<string, { total: number; done: number }>();

    for (const akt of aktivitasRows) {
      totalAktivitas++;
      if (akt.status === 'DONE') aktivitasSelesai++;
      breakdownStatus[akt.status] = (breakdownStatus[akt.status] ?? 0) + 1;

      const proyek = akt.rkAnggota.proyek;
      const rkKetua = proyek.rkKetua;
      const iku = rkKetua.iku;

      proyekIds.add(proyek.id);

      // Perbarui hitungan per proyek
      const prev = proyekAktivitas.get(proyek.id) ?? { total: 0, done: 0 };
      proyekAktivitas.set(proyek.id, {
        total: prev.total + 1,
        done: prev.done + (akt.status === 'DONE' ? 1 : 0),
      });

      // Susun IKU map
      if (!ikuMap.has(iku.id)) {
        ikuMap.set(iku.id, {
          ikuId: iku.id,
          ikuCode: iku.code,
          ikuName: iku.name,
          rkKetuaList: [],
        });
      }

      // Susun RKKetua map
      if (!rkKetuaMap.has(rkKetua.id)) {
        const rkBreakdown: RKKetuaBreakdown = {
          rkKetuaId: rkKetua.id,
          rkKetuaCode: rkKetua.code,
          rkKetuaName: rkKetua.name,
          proyekList: [],
        };
        rkKetuaMap.set(rkKetua.id, rkBreakdown);
        ikuMap.get(iku.id)!.rkKetuaList.push(rkBreakdown);
      }
    }

    // Bangun proyekList per RKKetua dari data proyek yang sudah dikumpulkan
    const proyekData = new Map<string, { code: string; name: string; rkKetuaId: string }>();
    for (const akt of aktivitasRows) {
      const proyek = akt.rkAnggota.proyek;
      if (!proyekData.has(proyek.id)) {
        proyekData.set(proyek.id, {
          code: proyek.code,
          name: proyek.name,
          rkKetuaId: proyek.rkKetua.id,
        });
      }
    }

    for (const [proyekId, pd] of proyekData) {
      const stats = proyekAktivitas.get(proyekId) ?? { total: 0, done: 0 };
      const rkk = rkKetuaMap.get(pd.rkKetuaId);
      if (rkk && !rkk.proyekList.find((p) => p.proyekId === proyekId)) {
        rkk.proyekList.push({
          proyekId,
          proyekCode: pd.code,
          proyekName: pd.name,
          totalAktivitas: stats.total,
          aktivitasSelesai: stats.done,
          persenPenyelesaian:
            stats.total > 0 ? Math.round((stats.done / stats.total) * 100 * 100) / 100 : 0,
        });
      }
    }

    const totalProyek = proyekIds.size;
    const persenPenyelesaian =
      totalAktivitas > 0 ? Math.round((aktivitasSelesai / totalAktivitas) * 100 * 100) / 100 : 0;

    // Capaian per anggota tim
    const anggotaRows = await this.prisma.anggotaTim.findMany({
      where: { timId, deletedAt: null },
      select: {
        pegawaiId: true,
        pegawai: {
          select: { id: true, namaLengkap: true, nip: true },
        },
      },
    });

    const anggotaCapaian: AnggotaCapaian[] = await Promise.all(
      anggotaRows.map(async (row) => {
        const pegawaiAktivitas = await this.prisma.aktivitas.findMany({
          where: {
            deletedAt: null,
            rkAnggota: {
              deletedAt: null,
              anggota: { some: { pegawaiId: row.pegawaiId, deletedAt: null } },
              proyek: { rkKetua: { timId, deletedAt: null } },
            },
            OR: [
              { dueDate: { gte: startDate, lte: endDate } },
              { dueDate: null, createdAt: { gte: startDate, lte: endDate } },
            ],
          },
          select: { status: true },
        });
        const total = pegawaiAktivitas.length;
        const done = pegawaiAktivitas.filter((a) => a.status === 'DONE').length;
        return {
          pegawaiId: row.pegawai.id,
          namaLengkap: row.pegawai.namaLengkap,
          nip: row.pegawai.nip,
          totalAktivitas: total,
          aktivitasSelesai: done,
          persenPenyelesaian: total > 0 ? Math.round((done / total) * 100 * 100) / 100 : 0,
        };
      }),
    );

    const namaBulan = new Date(tahun, bulan - 1, 1).toLocaleString('id-ID', { month: 'long' });
    const judul = `Laporan Bulanan ${tim.name} — ${namaBulan} ${tahun}`;

    const snapshot: LaporanTimSnapshot = {
      scope: 'TIM',
      timId: tim.id,
      timName: tim.name,
      tahun,
      bulan,
      generatedAt: new Date().toISOString(),
      siklusPenugasanId: siklusPenugasanId ?? null,
      ringkasan: {
        totalAktivitas,
        aktivitasSelesai,
        persenPenyelesaian,
        totalProyek,
        breakdownStatus,
      },
      ikuBreakdown: Array.from(ikuMap.values()),
      anggotaCapaian,
    };

    return {
      snapshot: snapshot as unknown as Record<string, unknown>,
      totalAktivitas,
      aktivitasSelesai,
      persenPenyelesaian,
      totalProyek,
      judul,
    };
  }

  /**
   * Bangun snapshot untuk laporan scope PEGAWAI.
   */
  async buildPegawaiSnapshot(
    pegawaiId: string,
    tahun: number,
    bulan: number,
    siklusPenugasanId?: string | null,
  ): Promise<{
    snapshot: Record<string, unknown>;
    totalAktivitas: number;
    aktivitasSelesai: number;
    persenPenyelesaian: number;
    totalProyek: number;
    judul: string;
  }> {
    const { startDate, endDate } = this.bulanRange(tahun, bulan);

    const pegawai = await this.prisma.pegawai.findUnique({
      where: { id: pegawaiId },
      select: { id: true, namaLengkap: true, nip: true },
    });
    if (!pegawai) throw new Error(`Pegawai ${pegawaiId} tidak ditemukan`);

    const aktivitasRows = (await this.prisma.aktivitas.findMany({
      where: {
        deletedAt: null,
        rkAnggota: {
          deletedAt: null,
          anggota: { some: { pegawaiId, deletedAt: null } },
        },
        OR: [
          { dueDate: { gte: startDate, lte: endDate } },
          { dueDate: null, createdAt: { gte: startDate, lte: endDate } },
        ],
      },
      select: {
        id: true,
        code: true,
        name: true,
        status: true,
        dueDate: true,
        completedAt: true,
        rkAnggota: {
          select: {
            name: true,
            proyek: {
              select: { id: true, name: true },
            },
          },
        },
      },
      orderBy: [{ dueDate: 'asc' }, { createdAt: 'asc' }],
    })).filter(hasRkAnggota);

    let totalAktivitas = 0;
    let aktivitasSelesai = 0;
    const breakdownStatus: Record<string, number> = {};
    const proyekIds = new Set<string>();

    const aktivitasList = aktivitasRows.map((akt) => {
      totalAktivitas++;
      if (akt.status === 'DONE') aktivitasSelesai++;
      breakdownStatus[akt.status] = (breakdownStatus[akt.status] ?? 0) + 1;
      proyekIds.add(akt.rkAnggota.proyek.id);

      let tepakWaktu: boolean | null = null;
      if (akt.status === 'DONE' && akt.completedAt && akt.dueDate) {
        tepakWaktu = akt.completedAt <= akt.dueDate;
      }

      return {
        aktivitasId: akt.id,
        code: akt.code,
        name: akt.name,
        status: akt.status,
        dueDate: akt.dueDate?.toISOString().slice(0, 10) ?? null,
        completedAt: akt.completedAt?.toISOString() ?? null,
        tepakWaktu,
        rkAnggotaName: akt.rkAnggota.name,
        proyekName: akt.rkAnggota.proyek.name,
      };
    });

    const persenPenyelesaian =
      totalAktivitas > 0 ? Math.round((aktivitasSelesai / totalAktivitas) * 100 * 100) / 100 : 0;

    const namaBulan = new Date(tahun, bulan - 1, 1).toLocaleString('id-ID', { month: 'long' });
    const judul = `Laporan Bulanan ${pegawai.namaLengkap} — ${namaBulan} ${tahun}`;

    const snapshot: LaporanPegawaiSnapshot = {
      scope: 'PEGAWAI',
      pegawaiId: pegawai.id,
      namaLengkap: pegawai.namaLengkap,
      nip: pegawai.nip,
      tahun,
      bulan,
      generatedAt: new Date().toISOString(),
      siklusPenugasanId: siklusPenugasanId ?? null,
      ringkasan: {
        totalAktivitas,
        aktivitasSelesai,
        persenPenyelesaian,
        breakdownStatus,
      },
      aktivitasList,
    };

    return {
      snapshot: snapshot as unknown as Record<string, unknown>,
      totalAktivitas,
      aktivitasSelesai,
      persenPenyelesaian,
      totalProyek: proyekIds.size,
      judul,
    };
  }
}
