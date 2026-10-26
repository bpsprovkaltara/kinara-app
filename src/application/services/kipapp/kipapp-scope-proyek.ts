/**
 * Modul: handler scope `proyek` (respons KIPAPP `/api/v1/proyek`).
 * Bertanggung jawab atas Proyek + ProyekPIC saja. RKAnggota sengaja tidak dibuat:
 * sumber tunggalnya scope `rk_proyek` dengan granularitas per RK (spec M1 §4.2).
 */

import { proyekEntrySchema, type ProyekEntry } from '@/shared/validations/kipapp.validation';
import { KipappEntryError, singleUnits, type KipappScopeHandler } from '@/application/services/kipapp/kipapp-entry';
import {
  ensureRkKetuaChain,
  resolveOrganisasi,
  resolvePegawai,
  resolvePeriode,
  upsertProyek,
  upsertProyekPic,
  upsertTim,
} from '@/application/services/kipapp/kipapp-resolvers';
import { isFlagOn } from '@/application/services/kipapp/kipapp-scope-tim-matriks';

export const proyekHandler: KipappScopeHandler<ProyekEntry, ProyekEntry> = {
  schema: proyekEntrySchema,

  async prepareUnits(_prisma, valid) {
    return { units: singleUnits(valid, (entry) => entry.proyekid), errors: [] };
  },

  async apply(tx, entry, c) {
    if (!entry.timkerjaid) {
      throw new KipappEntryError('PARENT_MISSING', `Proyek KIPAPP ${entry.proyekid} tidak membawa timkerjaid; proyek tanpa tim di luar scope M1`);
    }
    const periode = await resolvePeriode(tx, entry, c);
    const { unitKerja } = await resolveOrganisasi(tx, entry, c);
    const tim = await upsertTim(
      tx,
      {
        kipappTimId: entry.timkerjaid,
        name: entry.namatim,
        fallbackName: `Tim ${entry.timkerjaid}`,
        unitKerjaId: unitKerja.id,
        periodeId: periode.id,
      },
      c,
    );
    const rkKetua = await ensureRkKetuaChain(
      tx,
      {
        kipappRkKetuaId: entry.rkketuaid,
        name: entry.rencanakinerjaketua,
        fallbackName: entry.namatim ?? `RK ${entry.rkketuaid}`,
        timId: tim.id,
        periodeId: periode.id,
        unitKerjaId: unitKerja.id,
      },
      c,
    );
    const proyek = await upsertProyek(tx, { kipappProyekId: entry.proyekid, name: entry.namaproyek, rkKetuaId: rkKetua.id }, c);

    for (const anggota of entry.anggota) {
      const pegawai = await resolvePegawai(tx, { kipappPegawaiId: anggota.pegawaiid, nip: anggota.nipbaru || '' }, c);
      await upsertProyekPic(tx, proyek.id, pegawai.id, isFlagOn(anggota.isadmin), c);
    }
  },
};
