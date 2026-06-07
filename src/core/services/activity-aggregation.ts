/**
 * Modul: Service: activity-aggregation.ts
 * Tanggung jawab: Helper murni agregasi status aktivitas — bebas framework,
 *   dapat dipakai use case manapun (laporan, dashboard, dsb.).
 */

export interface ActivitySummary {
  total: number;
  done: number;
}

export interface ActivityStatusCountRow {
  status: string;
  _count: {
    _all: number;
  };
}

export interface ActivityStatusCountByRkAnggotaRow extends ActivityStatusCountRow {
  rkAnggotaId: string;
}

/**
 * Hitung ringkasan total & done dari baris groupBy status.
 * @param rows Hasil groupBy aktivitas berisi status dan _count._all.
 * @returns ActivitySummary { total, done }.
 */
export function summarizeActivityStatusCounts(
  rows: ActivityStatusCountRow[],
): ActivitySummary {
  return rows.reduce<ActivitySummary>(
    (summary, row) => ({
      total: summary.total + row._count._all,
      done: summary.done + (row.status === 'DONE' ? row._count._all : 0),
    }),
    { total: 0, done: 0 },
  );
}

/**
 * Kelompokkan ringkasan aktivitas per rkAnggotaId.
 * @param rows Baris groupBy status dan rkAnggotaId.
 * @returns Map dari rkAnggotaId ke ActivitySummary.
 */
export function summarizeActivityStatusCountsByRkAnggota(
  rows: ActivityStatusCountByRkAnggotaRow[],
): Map<string, ActivitySummary> {
  return rows.reduce((summaryByRkAnggota, row) => {
    const current = summaryByRkAnggota.get(row.rkAnggotaId) ?? { total: 0, done: 0 };

    summaryByRkAnggota.set(row.rkAnggotaId, {
      total: current.total + row._count._all,
      done: current.done + (row.status === 'DONE' ? row._count._all : 0),
    });

    return summaryByRkAnggota;
  }, new Map<string, ActivitySummary>());
}

/**
 * Jumlahkan summary dari beberapa rkAnggotaId sekaligus.
 * @param rkAnggotaIds Daftar ID RKAnggota.
 * @param summaryByRkAnggota Map hasil summarizeActivityStatusCountsByRkAnggota.
 * @returns ActivitySummary { total, done } gabungan.
 */
export function sumActivitySummaries(
  rkAnggotaIds: string[],
  summaryByRkAnggota: Map<string, ActivitySummary>,
): ActivitySummary {
  return rkAnggotaIds.reduce<ActivitySummary>(
    (summary, rkAnggotaId) => {
      const current = summaryByRkAnggota.get(rkAnggotaId);

      return {
        total: summary.total + (current?.total ?? 0),
        done: summary.done + (current?.done ?? 0),
      };
    },
    { total: 0, done: 0 },
  );
}
