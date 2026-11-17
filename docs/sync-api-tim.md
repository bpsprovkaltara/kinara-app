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
(`deletedAt` kosong, `tanggalMulai <= at`, dan `tanggalSelesai` kosong atau setelah `at`).

Tanpa kunci, kunci salah, dicabut, atau kedaluwarsa → 401.
Kunci tanpa cakupan `tim:read` → 403.

## Changes (issue #56)

`GET /api/v1/sync/tim/keanggotaan/changes`

Konsumen menarik hanya perubahan keanggotaan tim sejak cursor terakhirnya.
Tambah anggota, keluarkan anggota, ubah peran, dan ubah status jalur manual
masing-masing menghasilkan **satu entri**, berisi **keadaan lengkap**
keanggotaan itu pada saat mutasi, **dalam urutan commit**. Impor KIPAPP
tidak memakai feed ini — hanya jalur manual (UI tim) dan ubah status
lapangan (issue #54).

Header sama dengan snapshot: `Authorization: Bearer ***` (cakupan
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
`TAMBAH`/`KELUAR`/`UBAH_PERAN`/`UBAH_STATUS`, `occurredAt`, dan `membership`
berisi keadaan AnggotaTim lengkap saat itu — id, timId, pegawaiId, isKetua,
tanggalMulai, tanggalSelesai, sumber, status, catatan, deletedAt, semua
sebagai string ISO bila berupa tanggal), `nextCursor` (simpan untuk
pemanggilan berikutnya), `hasMore`.

### Jaminan urutan dan integritas

- **Urutan cursor = urutan commit.** Kursor diambil dengan row lock atomik
  pada satu counter global di dalam transaksi mutasi yang sama — transaksi
  lain yang mengambil kursor berikutnya terblokir sampai transaksi
  sebelumnya commit atau rollback. Pembaca boleh memakai
  `cursor > checkpoint` tanpa risiko kehilangan perubahan dari mutasi yang
  masih berjalan.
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
