/**
 * Modul: ringkasan tim yang sama untuk snapshot dan feed changes Sync API
 * (issue #96) — satu bentuk, supaya konsumen tidak menangani dua varian.
 */

export interface TimSummarySource {
  id: string;
  name: string;
  kipappTimId: string | null;
  deletedAt: Date | null;
  unitKerja: { id: string; name: string; code: string; menaraUnitKerjaId: string | null } | null;
  periode: { id: string; name: string; year: number; startDate: Date; endDate: Date } | null;
}

/** Tanggal-saja (kolom `@db.Date`) sebagai `YYYY-MM-DD`. */
function dateOnly(value: Date): string {
  return value.toISOString().slice(0, 10);
}

/** `include` Prisma yang dibutuhkan `serializeTimSummary`. */
export const TIM_SUMMARY_INCLUDE = { unitKerja: true, periode: true } as const;

export function serializeTimSummary(tim: TimSummarySource) {
  return {
    id: tim.id,
    name: tim.name,
    kipappTimId: tim.kipappTimId,
    // `id` unit kerja adalah UUID Kinara; `menaraUnitKerjaId` untuk mencocokkan ke Menara.
    unitKerja: tim.unitKerja
      ? {
          id: tim.unitKerja.id,
          name: tim.unitKerja.name,
          code: tim.unitKerja.code,
          menaraUnitKerjaId: tim.unitKerja.menaraUnitKerjaId,
        }
      : null,
    periode: tim.periode
      ? {
          id: tim.periode.id,
          name: tim.periode.name,
          year: tim.periode.year,
          startDate: dateOnly(tim.periode.startDate),
          endDate: dateOnly(tim.periode.endDate),
        }
      : null,
    deletedAt: tim.deletedAt ? tim.deletedAt.toISOString() : null,
  };
}
