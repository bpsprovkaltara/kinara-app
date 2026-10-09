/**
 * Modul: handler scope `rk_proyek` (respons KIPAPP `/api/v1/rk/proyek`).
 * Sumber tunggal RKAnggota + AnggotaRKAnggota: satu RK per `rkproyekid` (spec M1 §4.2).
 */

import { rkProyekEntrySchema, type RkProyekEntry } from '@/shared/validations/kipapp.validation';
import { foldDuplicateIds, type KipappScopeHandler } from '@/application/services/kipapp/kipapp-entry';
import { upsertRkFromRow } from '@/application/services/kipapp/kipapp-rk-anggota';

/** `legacy` terisi bila Proyek×Pegawai masih punya RK kasar importer lama (Task 10). */
export type RkProyekUnit = {
  rows: RkProyekEntry[];
  legacy?: { kipappProyekId: string; kipappPegawaiId: string };
};

export const rkProyekHandler: KipappScopeHandler<RkProyekEntry, RkProyekUnit> = {
  schema: rkProyekEntrySchema,

  async prepareUnits(_prisma, valid) {
    const folded = foldDuplicateIds(valid, (row) => row.rkproyekid);
    return {
      units: folded.units.map((unit) => ({ entries: unit.entries, externalId: unit.externalId, value: { rows: [unit.value] } })),
      errors: folded.errors,
    };
  },

  async apply(tx, unit, c) {
    for (const row of unit.rows) await upsertRkFromRow(tx, row, c);
  },
};
