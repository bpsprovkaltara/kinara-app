/**
 * Modul: handler scope `rk_proyek` (respons KIPAPP `/api/v1/rk/proyek`).
 * Sumber tunggal RKAnggota + AnggotaRKAnggota: satu RK per `rkproyekid` (spec M1 §4.2).
 */

import { rkProyekEntrySchema, type RkProyekEntry } from '@/shared/validations/kipapp.validation';
import { foldDuplicateIds, type EntryUnit, type KipappScopeHandler } from '@/application/services/kipapp/kipapp-entry';
import { applyLegacyGroup, findLegacyRk } from '@/application/services/kipapp/kipapp-legacy-cutover';
import { upsertRkFromRow } from '@/application/services/kipapp/kipapp-rk-anggota';

/** `legacy` terisi bila Proyek×Pegawai masih punya RK kasar importer lama (Task 10). */
export type RkProyekUnit = {
  rows: RkProyekEntry[];
  legacy?: { kipappProyekId: string; kipappPegawaiId: string };
};

export const rkProyekHandler: KipappScopeHandler<RkProyekEntry, RkProyekUnit> = {
  schema: rkProyekEntrySchema,

  async prepareUnits(prisma, valid) {
    const folded = foldDuplicateIds(valid, (row) => row.rkproyekid);
    const units: EntryUnit<RkProyekUnit>[] = [];
    // Kelompok Proyek×Pegawai yang masih punya RK kasar lama diproses atomik sebagai satu unit (spec §4.5).
    const legacyByPair = new Map<string, EntryUnit<RkProyekUnit> | null>();
    for (const unit of folded.units) {
      const row = unit.value;
      const pair = `${row.proyekid}:${row.pegawaiid}`;
      if (!legacyByPair.has(pair)) {
        const legacy = await findLegacyRk(prisma, row.proyekid, row.pegawaiid, row.nipbaru);
        const group: EntryUnit<RkProyekUnit> | null = legacy
          ? { entries: [], externalId: `legacy:${legacy.id}`, value: { rows: [], legacy: { kipappProyekId: row.proyekid, kipappPegawaiId: row.pegawaiid } } }
          : null;
        legacyByPair.set(pair, group);
        if (group) units.push(group);
      }
      const group = legacyByPair.get(pair);
      if (group) {
        group.entries.push(...unit.entries);
        group.value.rows.push(row);
        continue;
      }
      units.push({ entries: unit.entries, externalId: unit.externalId, value: { rows: [row] } });
    }
    return { units, errors: folded.errors };
  },

  async apply(tx, unit, c) {
    if (unit.legacy) {
      await applyLegacyGroup(tx, { ...unit.legacy, rows: unit.rows }, c);
      return;
    }
    for (const row of unit.rows) await upsertRkFromRow(tx, row, c);
  },
};
