/**
 * Modul: handler scope `tim_matriks` (respons KIPAPP `/api/v1/timkerja/matriks`).
 * Satu entri = satu Tim beserta roster dan rantai RK Ketua, ditulis dalam satu transaksi.
 */

import {
  timMatriksEntrySchema,
  type TimMatriksEntry,
} from '@/shared/validations/kipapp.validation';
import { singleUnits, type KipappScopeHandler } from '@/application/services/kipapp/kipapp-entry';
import {
  ensureRkKetuaChain,
  resolveOrganisasi,
  resolvePegawai,
  resolvePeriode,
  upsertAnggotaTim,
  endMissingKipappMemberships,
  upsertTim,
  type PendingMembershipChangeEvent,
} from '@/application/services/kipapp/kipapp-resolvers';
import { recordTimMembershipChange } from '@/application/services/sync-api/tim-membership-change-writer';

export function parseLevel(value: unknown): number | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  const n = Number(value);
  // Kolom level bertipe int4: nilai pecahan/di luar rentang tidak boleh sampai ke Prisma.
  return Number.isInteger(n) && n >= -2147483648 && n <= 2147483647 ? n : undefined;
}

export function isFlagOn(value: number | boolean | undefined): boolean {
  return value === 1 || value === true;
}

export const timMatriksHandler: KipappScopeHandler<TimMatriksEntry, TimMatriksEntry> = {
  schema: timMatriksEntrySchema,

  async prepareUnits(_prisma, valid) {
    return { units: singleUnits(valid, (entry) => entry.timkerjaid), errors: [] };
  },

  async apply(tx, entry, c) {
    const periode = await resolvePeriode(tx, entry, c);
    const { unitKerja } = await resolveOrganisasi(tx, entry, c);
    const tim = await upsertTim(
      tx,
      {
        kipappTimId: entry.timkerjaid,
        name: entry.namatim,
        fallbackName: entry.namatim,
        level: parseLevel(entry.leveltim),
        unitKerjaId: unitKerja.id,
        periodeId: periode.id,
      },
      c,
    );

    const presentPegawaiIds = new Set<string>();
    const seenRkKetua = new Set<string>();
    // Event changes keanggotaan DIBUFFER di sini, bukan dicatat segera per anggota — review P2
    // issue #57 (lihat komentar `upsertAnggotaTim` di kipapp-resolvers.ts): mencatat segera akan
    // mengunci kursor singleton sejak anggota pertama, padahal loop di bawah masih perlu
    // mengunci baris anggota lain, berisiko deadlock nyata dengan transaksi jalur manual yang
    // selalu mengunci baris membership dulu baru kursor.
    const pendingEvents: PendingMembershipChangeEvent[] = [];
    for (const anggota of entry.anggota) {
      const jabatan = anggota.jabatanid
        ? await tx.jabatan.findFirst({ where: { kipappJabatanId: anggota.jabatanid } })
        : null;
      const pegawai = await resolvePegawai(
        tx,
        { kipappPegawaiId: anggota.pegawaiid, nip: anggota.nipbaru || anggota.niplama || '', jabatanId: jabatan?.id },
        c,
      );
      presentPegawaiIds.add(pegawai.id);
      await upsertAnggotaTim(tx, tim.id, pegawai.id, isFlagOn(anggota.isketua), c, pendingEvents);

      for (const rk of anggota.rencanakinerja ?? []) {
        if (seenRkKetua.has(rk.rkketuaid)) continue;
        seenRkKetua.add(rk.rkketuaid);
        await ensureRkKetuaChain(
          tx,
          {
            kipappRkKetuaId: rk.rkketuaid,
            name: rk.rencanakinerja,
            fallbackName: rk.rencanakinerja,
            timId: tim.id,
            periodeId: periode.id,
            unitKerjaId: unitKerja.id,
          },
          c,
        );
      }
    }
    if (entry.anggota.length === 0) {
      return { warnings: [`Daftar anggota tim KIPAPP ${entry.timkerjaid} kosong; keanggotaan tidak diakhiri`] };
    }
    await endMissingKipappMemberships(tx, tim.id, presentPegawaiIds, c, pendingEvents);

    // Kursor changes feed baru disentuh DI SINI — setelah SEMUA mutasi domain roster tim ini
    // (upsert + akhiri) selesai, jadi setiap baris anggota tim ini sudah berhasil dikunci/ditulis
    // sebelum transaksi ini menunggu/menahan lock kursor (lihat komentar di kipapp-resolvers.ts).
    for (const event of pendingEvents) {
      await recordTimMembershipChange(tx, event);
    }
  },
};
