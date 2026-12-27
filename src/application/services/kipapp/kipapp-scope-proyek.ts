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
  resolveRegisteredPegawai,
  resolvePeriode,
  upsertProyek,
  upsertProyekPic,
  upsertTim,
  type PendingTeamChangeEvent,
} from '@/application/services/kipapp/kipapp-resolvers';
import { isFlagOn } from '@/application/services/kipapp/kipapp-scope-tim-matriks';
import { recordTimTeamChange } from '@/application/services/sync-api/tim-membership-change-writer';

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
    // Event TIM_DIUBAH DIBUFFER (bukan dicatat segera) seperti
    // `kipapp-scope-tim-matriks.ts` — dibuffer, dialirkan lagi di BAWAH,
    // SETELAH ensureRkKetuaChain/upsertProyek/upsertProyekPic (lihat alasan
    // flush-paling-terakhir di komentar modul `tim-membership-change-writer.ts`:
    // sejak P1 issue #58, `recordTimTeamChange` mengunci kursor singleton
    // SEBELUM membaca keanggotaan — mengunci lebih awal daripada baris model
    // lain yang masih akan ditulis transaksi ini (RKKetua/Proyek/ProyekPIC)
    // adalah inversi urutan lock yang sama persis dengan pola berbahaya yang
    // sudah dihindari untuk AnggotaTim; flush di urutan TERAKHIR membuat
    // kursor hanya tersentuh setelah SEMUA baris lain di transaksi ini
    // berhasil dikunci/ditulis, scope apa pun yang ditulis entri itu).
    const pendingTeamChanges: PendingTeamChangeEvent[] = [];
    const tim = await upsertTim(
      tx,
      {
        kipappTimId: entry.timkerjaid,
        name: entry.namatim,
        fallbackName: `Tim ${entry.timkerjaid}`,
        // Nama tim dimiliki daftar resmi. Proyek hanya mengisi nama tim yang baru.
        overwriteName: false,
        unitKerjaId: unitKerja.id,
        periodeId: periode.id,
      },
      c,
      pendingTeamChanges,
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

    // Satu orang bisa muncul dua kali dengan ID KIPAPP berbeda; admin bila salah satu barisnya admin.
    const isAdminByPegawai = new Map<string, boolean>();
    const unregistered = new Set<string>();
    for (const anggota of entry.anggota) {
      const pegawai = await resolveRegisteredPegawai(tx, { kipappPegawaiId: anggota.pegawaiid, nip: anggota.nipbaru || '', nama: anggota.nama }, c, unregistered);
      if (!pegawai) continue;
      isAdminByPegawai.set(pegawai.id, isAdminByPegawai.get(pegawai.id) || isFlagOn(anggota.isadmin));
    }
    // KIPAPP boleh punya beberapa admin per proyek, Kinara hanya satu PIC utama: pertahankan yang
    // sekarang selama masih admin, selain itu admin pertama menurut urutan KIPAPP. Tanpa admin,
    // KIPAPP tidak menyatakan apa pun soal PIC, jadi pilihan di Kinara dibiarkan.
    const adminIds = [...isAdminByPegawai].flatMap(([id, isAdmin]) => (isAdmin ? [id] : []));
    const current = await tx.proyekPIC.findFirst({ where: { proyekId: proyek.id, isPrimary: true, ...(adminIds.length > 0 ? { pegawaiId: { in: adminIds } } : {}) } });
    const primaryId = current?.pegawaiId ?? adminIds[0];
    for (const pegawaiId of isAdminByPegawai.keys()) {
      await upsertProyekPic(tx, proyek.id, pegawaiId, pegawaiId === primaryId, c);
    }

    // Kursor disentuh DI SINI — setelah SEMUA mutasi domain entri ini selesai
    // (RKKetua, Proyek, ProyekPIC), konsisten dengan `kipapp-scope-tim-matriks.ts`.
    for (const event of pendingTeamChanges) {
      await recordTimTeamChange(tx, event);
    }
    return { unregistered };
  },
};
