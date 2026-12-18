# Sync API tim

Konsumen (pertama-tama Menara) menarik keanggotaan tim Kinara dengan kunci API.
Token login web/mobile **tidak** diterima.

## Membuat klien

```bash
bun run sync:create-client -- --name menara --scope tim:read
```

Kunci tampil sekali dan disimpan sebagai hash SHA-256. Nama klien yang sudah ada ditolak.

## Snapshot

`GET /api/v1/sync/tim/keanggotaan/snapshot`

Header: `Authorization: Bearer knr_…`

Query:

- `limit` (1–200, bawaan 100)
- `after` (UUID keyset, opsional)
- `snapshotCursor` (wajib di halaman berikutnya; nilai dari halaman pertama)

Contoh payload: `tests/fixtures/sync/tim-keanggotaan-snapshot.example.json`.
Skema: `SyncTimMembershipSnapshotSchema`.

Keanggotaan yang dikembalikan adalah yang aktif pada waktu `snapshotCursor`
(`deletedAt` kosong, `tanggalMulai <= hari`, dan `tanggalSelesai` kosong atau setelah
`hari`). `hari` adalah tanggal kalender `at` di zona waktu unit kerja tim
(`UnitKerja.timezone`, bawaan `Asia/Makassar`), sama dengan zona yang dipakai saat
`tanggalMulai` ditulis (ADR 0003). Satu halaman bisa berisi kurang dari `limit`
item walau `hasMore` true; lanjutkan selama `hasMore` true.

Tanpa kunci, kunci salah, dicabut, atau kedaluwarsa → 401.
Kunci tanpa cakupan `tim:read` → 403.

Setiap item membawa `updatedAt` dan `statusUpdatedAt` (kapan status lapangan terakhir diubah, `null`
bila belum pernah), `pegawai` (`nip`, `menaraPegawaiId`), dan ringkasan `tim` (issue #96):
`id`, `name`, `kipappTimId` (ID tim di KIPAPP), `unitKerja` (`id`, `name`, `code`, `menaraUnitKerjaId`),
`periode` (`id`, `name`, `year`, `startDate`, `endDate` sebagai `YYYY-MM-DD`), dan `deletedAt`.
`unitKerja.id` adalah UUID Kinara, **bukan** ID Menara — cocokkan ke Menara lewat `menaraUnitKerjaId`.

## Changes (issue #56, #57)

`GET /api/v1/sync/tim/keanggotaan/changes`

Konsumen menarik hanya perubahan keanggotaan tim sejak cursor terakhirnya.
Tambah anggota, keluarkan anggota, ubah peran, dan ubah status jalur manual
masing-masing menghasilkan **satu entri**, berisi **keadaan lengkap**
keanggotaan itu pada saat mutasi, **dalam urutan commit**. Impor KIPAPP
`tim_matriks` (issue #57) ikut memakai feed ini: keanggotaan yang dibuka
menghasilkan `TAMBAH`, yang diakhiri menghasilkan `KELUAR`, dan yang berubah
sumber (diadopsi dari MANUAL) dan/atau berubah peran menghasilkan **satu**
entri `UBAH_PERAN` (state akhir setelah kedua kemungkinan tulis — tidak ada
nilai changeType terpisah untuk "sumber diadopsi" supaya tidak perlu
menambah nilai enum/migration skema; konsumen bisa membedakan dari field
`sumber`/`isKetua` pada `membership` di entri itu sendiri). Impor ulang tanpa
perubahan tidak menambah entri. Perintah `bun run sync:backfill-tim-changes`
mengisi entri bagi keanggotaan yang sudah ada sebelum feed ini mencatatnya,
dan aman dijalankan ulang.

Header sama dengan snapshot: `Authorization: Bearer *** (cakupan
`tim:read`).

Query:

- `limit` (1–200, bawaan 100) — permintaan di luar rentang ditolak validasi.
- `cursor` (opaque, dari `nextCursor` halaman sebelumnya) — titik awal
  halaman berikutnya.
- `snapshotCursor` (opaque, dari `snapshotCursor` **halaman pertama**
  snapshot) — titik awal yang aman dipakai langsung setelah mengambil
  snapshot, tanpa ada perubahan yang hilang (lihat di bawah). Saling
  eksklusif secara praktis dengan `cursor`; bila keduanya kosong, feed
  dimulai dari awal riwayat.

Respons: `items[]` (masing-masing `cursor`, `changeType`
`TAMBAH`/`KELUAR`/`UBAH_PERAN`/`UBAH_STATUS`/`TIM_DIUBAH`/`TIM_DIHAPUS`, `occurredAt`, dan `membership`
berisi keadaan AnggotaTim lengkap saat itu — id, timId, pegawaiId, isKetua,
tanggalMulai, tanggalSelesai, sumber, status, catatan, deletedAt, statusUpdatedAt, updatedAt, semua
sebagai string ISO bila berupa tanggal, ditambah `pegawai` dan `tim` dengan bentuk yang sama seperti
snapshot), `nextCursor` (simpan untuk
pemanggilan berikutnya), `hasMore`.

### Perubahan level tim (issue #58)

Mengubah nama, unit kerja, atau periode tim menghasilkan satu entri
`TIM_DIUBAH` untuk **setiap keanggotaan** tim itu; menghapus tim menghasilkan
satu entri `TIM_DIHAPUS` untuk setiap keanggotaannya. "Setiap keanggotaan"
mencakup keanggotaan **aktif maupun yang sudah berakhir** (riwayat): keadaan
`membership` ditulis apa adanya, jadi baris yang sudah berakhir tetap membawa
`tanggalSelesai` dan `deletedAt` miliknya sendiri (bukan `deletedAt` tim), dan
`membership.tim.deletedAt` menandai tim terhapus. Konsumen **tidak boleh**
menganggap `TIM_DIUBAH`/`TIM_DIHAPUS` sebagai tanda keanggotaan itu aktif —
baca `membership.deletedAt`/`tanggalSelesai`. Dalam satu impor KIPAPP yang
mengganti nama tim dan mengakhiri seorang anggota, urutan kursor anggota itu
`KELUAR` → `TIM_DIUBAH`. Perubahan field lain (deskripsi, `isActive`, level
KIPAPP) tidak menghasilkan entri, dan penghapusan tim yang sudah terhapus tidak
menggandakan `TIM_DIHAPUS`. Semua entri membawa `membership.tim` dan `membership.pegawai`.
Pada `TIM_DIUBAH`/`TIM_DIHAPUS`, `tim` adalah keadaan tim saat perubahan; pada tipe lain
`tim` dan `pegawai` adalah keadaan terkini saat feed dibaca (bukan saat entri ditulis).
Mengubah nama unit kerja Menara atau tanggal periode tidak menghasilkan `TIM_DIUBAH`; konsumen
memperolehnya dari snapshot berikutnya.

Setelah tim dihapus, ubah peran, ubah status, tambah, dan keluarkan anggota pada
tim itu ditolak (404) dan tidak menulis entri — tidak ada entri keanggotaan yang
jatuh sesudah `TIM_DIHAPUS`.

**Kompatibilitas konsumen:** kesiapan konsumen eksternal (mis. Menara)
menerima nilai baru ini **belum diverifikasi** dari repo ini. Nilai `changeType`
baru ini ditambahkan ke enum. Konsumen yang memvalidasi `changeType` secara ketat harus menerima
dua nilai baru sebelum fitur ini dideploy; bila aplikasi di-rollback ke
versi sebelumnya, nilai enum database tidak ikut hilang dan baris
`TIM_DIUBAH`/`TIM_DIHAPUS` yang sudah tercatat dapat membuat pembacaan feed di versi lama gagal (nilai enum tidak dikenal klien Prisma lama).

**Prasyarat deploy (keputusan pengguna, belum dilakukan):** sebelum migration
`20261118100000_sync_tim_team_changes` dan kode ini dideploy, koordinasikan
dengan pemilik konsumen eksternal (Menara) bahwa `TIM_DIUBAH`/`TIM_DIHAPUS`
akan muncul — termasuk untuk keanggotaan yang sudah berakhir — dan sepakati
rencana rollback (nilai enum tidak bisa dihapus dari database; rollback
aplikasi tidak menghapus baris entri baru). Perubahan payload setelah konsumen
memakainya harus aditif.

Snapshot tidak lagi menyertakan keanggotaan pada tim yang sudah dihapus
(konsisten dengan `TIM_DIHAPUS`). Perintah `bun run sync:backfill-tim-changes`
juga mengisi `TIM_DIHAPUS` bagi setiap keanggotaan (aktif maupun berakhir)
pada tim yang dihapus tanpa penanda itu, sesudah `TAMBAH`/`KELUAR`-nya sehingga
kursornya lebih besar (hasilnya melaporkan `timDihapus`). Idempoten per
keanggotaan: penanda yang sudah ada tidak digandakan. Riwayat `TIM_DIUBAH` dari
rename yang terjadi sebelum fan-out mencakup keanggotaan berakhir tidak dapat
direkonstruksi.

### Jaminan urutan dan integritas

- **Urutan cursor = urutan commit.** Kursor diambil dengan row lock atomik
  pada satu counter global di dalam transaksi mutasi yang sama — transaksi
  lain yang mengambil kursor berikutnya terblokir sampai transaksi
  sebelumnya commit atau rollback. Pembaca boleh memakai
  `cursor > checkpoint` tanpa risiko kehilangan perubahan dari mutasi yang
  masih berjalan.
- **Urutan lock global: baris `tim` → baris `anggota_tim` → kursor.** Semua
  pintu tulis yang menyentuh tim (ubah/hapus tim, impor KIPAPP, tambah anggota
  manual, backfill) mengunci baris `tim` lebih dulu (`tim-row-lock.ts`),
  sebelum membaca keadaan tim atau menulis keanggotaan. Penulis keanggotaan
  tunggal (tambah, ubah peran, ubah status, keluarkan) memakai kunci tim mode
  `share`; ubah/hapus tim dan impor memakai mode `write`. Akibatnya rename
  konkuren tidak kehilangan entri, hapus tim ganda berhenti tanpa menulis
  (idempoten), penulis keanggotaan yang bertemu hapus tim menunggu lalu ditolak
  (404) atau — bila lebih dulu — membuat `TIM_DIHAPUS` membawa keadaan hasil
  mutasinya, dan backfill tidak deadlock dengan hapus tim.
- **Entri ikut rollback.** Bila mutasi (tambah/keluar/ubah peran/ubah
  status) gagal dalam transaksinya, entri changes untuk mutasi itu tidak
  pernah ada — ditulis di transaksi database yang sama dengan mutasinya.
- **Snapshot → changes tanpa kehilangan.** `snapshotCursor` halaman pertama
  snapshot membawa posisi feed changes saat snapshot dihitung; memakainya
  sebagai `snapshotCursor` di `/changes` menjamin semua perubahan sesudah
  snapshot itu ikut terbawa (boleh dapat duplikat dari perubahan yang
  nyaris bersamaan dengan snapshot — aman, tidak pernah kurang).
- **Cursor di luar batas ditolak.** `cursor`/`snapshotCursor` yang melampaui
  kursor tertinggi yang sudah tercatat ditolak dengan galat validasi (400).
- **Batas ukuran halaman ditegakkan** sama seperti snapshot (`limit` 1–200).
