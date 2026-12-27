/**
 * Modul: handler scope `tim_matriks` (respons KIPAPP `/api/v1/timkerja/matriks`).
 * Satu entri = satu Tim beserta roster dan (selain level 1) rantai RK Ketua, ditulis dalam satu transaksi.
 */

import {
  timMatriksEntrySchema,
  type TimMatriksEntry,
} from '@/shared/validations/kipapp.validation';
import { singleUnits, type KipappScopeHandler } from '@/application/services/kipapp/kipapp-entry';
import {
  ensureRkKetuaChain,
  resolveOrganisasi,
  isNip18,
  resolveRegisteredPegawai,
  resolvePeriode,
  upsertAnggotaTim,
  endMissingKipappMemberships,
  upsertTim,
  type PendingMembershipChangeEvent,
  type PendingTeamChangeEvent,
} from '@/application/services/kipapp/kipapp-resolvers';
import { recordTimMembershipChange, recordTimTeamChange } from '@/application/services/sync-api/tim-membership-change-writer';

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
    // Event changes level TIM (TIM_DIUBAH) DIBUFFER di sini, bukan dicatat segera
    // di dalam upsertTim — review independen issue #58, sama persis dengan alasan
    // pendingEvents keanggotaan di bawah: mencatat segera akan mengunci kursor
    // SEBELUM roster loop sempat mengunci baris anggotanya sendiri (deadlock nyata,
    // lihat komentar `upsertTim` di kipapp-resolvers.ts).
    const pendingTeamChanges: PendingTeamChangeEvent[] = [];
    const tim = await upsertTim(
      tx,
      {
        kipappTimId: entry.timkerjaid,
        name: entry.namatim,
        fallbackName: entry.namatim.trim() || `Tim ${entry.timkerjaid}`,
        overwriteName: true,
        level: parseLevel(entry.leveltim),
        unitKerjaId: unitKerja.id,
        periodeId: periode.id,
      },
      c,
      pendingTeamChanges,
    );

    // Satu orang bisa muncul dua kali di roster dengan ID KIPAPP berbeda; ketua bila salah satunya ketua.
    const isKetuaByPegawai = new Map<string, boolean>();
    const seenRkKetua = new Set<string>();
    const unregistered = new Set<string>();
    let adaIdentitasTakJelas = false;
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
      const nip = anggota.nipbaru || anggota.niplama || '';
      const pegawai = await resolveRegisteredPegawai(
        tx,
        { kipappPegawaiId: anggota.pegawaiid, nip, nama: anggota.nama, jabatanId: jabatan?.id },
        c,
        unregistered,
      );
      if (!pegawai) {
        adaIdentitasTakJelas ||= !isNip18(nip);
        continue;
      }
      isKetuaByPegawai.set(pegawai.id, isKetuaByPegawai.get(pegawai.id) || isFlagOn(anggota.isketua));
    }
    for (const [pegawaiId, isKetua] of isKetuaByPegawai) {
      await upsertAnggotaTim(tx, tim.id, pegawaiId, isKetua, c, pendingEvents);
    }

    // Pada tim level 1, KIPAPP mengisi `rkketuaid` matriks dengan ID proyek. RK Ketua tim itu
    // dibuat dari scope `proyek`, yang membawa ID aslinya.
    // Baris anggota biasa membawa teks RK miliknya sendiri di bawah `rkketuaid`, jadi nama RK Ketua
    // hanya diambil dari baris ketua; teks anggota sekadar nama awal bila baris ketua tidak ada.
    const anggotaBerRkKetua = parseLevel(entry.leveltim) === 1
      ? []
      : [...entry.anggota].sort((a, b) => Number(isFlagOn(b.isketua)) - Number(isFlagOn(a.isketua)));
    for (const anggota of anggotaBerRkKetua) {
      for (const rk of anggota.rencanakinerja ?? []) {
        if (seenRkKetua.has(rk.rkketuaid)) continue;
        seenRkKetua.add(rk.rkketuaid);
        await ensureRkKetuaChain(
          tx,
          {
            kipappRkKetuaId: rk.rkketuaid,
            name: isFlagOn(anggota.isketua) ? rk.rencanakinerja : undefined,
            fallbackName: rk.rencanakinerja,
            timId: tim.id,
            periodeId: periode.id,
            unitKerjaId: unitKerja.id,
          },
          c,
        );
      }
    }
    // Roster kosong tidak mengakhiri siapa pun (AC12 issue #49) — `endMissingKipappMemberships`
    // dilewati, bukan di-early-return, supaya flush cursor di bawah (pendingEvents dan
    // pendingTeamChanges) tetap SATU titik SETELAH semua mutasi domain baris anggota (termasuk
    // endMissingKipappMemberships bila berjalan) — early return sebelum titik itu akan
    // melewatkan entri TIM_DIUBAH yang dibuffer di upsertTim walau roster kosong (review
    // independen, issue #58).
    // Begitu pula roster yang tidak bisa membuktikan siapa yang keluar: tidak ada anggota yang
    // dikenali, atau ada baris tanpa NIP valid yang mungkin ID kedua milik anggota sekarang.
    const alasanTidakMengakhiri =
      entry.anggota.length === 0
        ? 'kosong'
        : isKetuaByPegawai.size === 0 || adaIdentitasTakJelas
          ? 'belum lengkap dikenali'
          : undefined;
    if (!alasanTidakMengakhiri) {
      await endMissingKipappMemberships(tx, tim.id, new Set(isKetuaByPegawai.keys()), c, pendingEvents);
    }

    // Kursor changes feed baru disentuh DI SINI — setelah SEMUA mutasi domain roster tim ini
    // (upsert + akhiri) selesai, jadi setiap baris anggota tim ini sudah berhasil dikunci/ditulis
    // sebelum transaksi ini menunggu/menahan lock kursor (lihat komentar di kipapp-resolvers.ts).
    for (const event of pendingEvents) {
      await recordTimMembershipChange(tx, event);
    }
    // Perubahan level TIM (TIM_DIUBAH, dibuffer di upsertTim di atas) dicatat PALING TERAKHIR,
    // setelah pendingEvents keanggotaan — tidak ada baris AnggotaTim baru yang perlu dikunci
    // lagi setelah titik ini, jadi aman menyentuh kursor di sini (lihat komentar `upsertTim`).
    for (const event of pendingTeamChanges) {
      await recordTimTeamChange(tx, event);
    }
    return {
      unregistered,
      ...(alasanTidakMengakhiri
        ? { warnings: [`Daftar anggota tim KIPAPP ${entry.timkerjaid} ${alasanTidakMengakhiri}; keanggotaan tidak diakhiri`] }
        : {}),
    };
  },
};
