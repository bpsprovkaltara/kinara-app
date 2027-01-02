# Kinara KIPAPP Bridge (Ekstensi Chromium MV3)

Ekstensi peramban *headless* untuk menjembatani Web Kinara dengan KIPAPP BPS.

## Batas Keamanan

- Tidak memiliki popup atau antarmuka sendiri; seluruh kendali berada di Web Kinara.
- Hanya meminta `host_permissions` ke domain KIPAPP (`https://kipapp.bps.go.id/*`) dan `externally_connectable` dari origin Web Kinara.
- Tidak menyentuh cookie/token Kinara dan tidak memanggil API Kinara.
- Tidak meminta atau menyimpan kata sandi SSO. API KIPAPP memakai header `X-Auth` (JWT, berlaku 24 jam), jadi ekstensi:
  - membaca header itu dari permintaan halaman KIPAPP sendiri (izin `webRequest`, hanya membaca);
  - menaruhnya di `chrome.storage.session` (izin `storage`): memori peramban, tidak ditulis ke disk, dan hilang saat peramban ditutup;
  - memakainya hanya untuk permintaan ke `https://kipapp.bps.go.id`. Web Kinara hanya menerima NIP dari token, tidak pernah tokennya.
- Menulis ke KIPAPP hanya saat pengguna menekan tombolnya di Kinara, hanya pada SKP miliknya yang berstatus "Sedang dibuat". Tidak ada perintah untuk mengirim SKP untuk dinilai.

## Cara Kerja Impor

1. Pengguna membuka KIPAPP dalam keadaan login. Tombol **Buka & Login KIPAPP** di Kinara membuka tabnya, memantau sesi, lalu menutup tab itu setelah akun cocok; bila halaman login memutus hubungan antar-tab, tab tetap terbuka dan pengguna kembali sendiri. Setelah ekstensi dipasang atau diperbarui, tab KIPAPP yang sudah terbuka harus dimuat ulang agar sesinya terbaca.
2. Web Kinara mencocokkan NIP di token dengan pegawai yang login (Identity Guard).
3. Untuk tahun terpilih, ekstensi mencari `periodeid` (`/tahun`), unit kerja definitif pegawai (`/pegawai/lokasi`), dan daftar tim (`/timkerja/light`).
4. Tiap scope diambil per tim: `/timkerja/matriks`, `/proyek`, `/rk/proyek`. Satu tim gagal berarti seluruh scope gagal.

## Cara Kerja Sinkron SKP

Perintah `FETCH_OWN_SKP` (sejak v0.3.0, protokol 2) hanya menerima `tahun`. Pemiliknya selalu akun KIPAPP yang sedang login.

1. Cari `periodeid` (`/tahun`) dan tim milik pegawai (`/pegawai/lokasi`).
2. Cari `pegawaiid` di `/timkerja/matriks` tim itu, pada baris dengan NIP yang sama dengan token. Token tidak memuat ID ini, dan `/skp` menolak NIP. Pegawai tanpa tim di KIPAPP mendapat pesan bahwa SKP-nya belum bisa dibaca.
3. Ambil `/skp`, pilih SKP triwulan, lalu `/skp/rk` dan `/skp/iki` untuk tiap SKP.
4. Satu permintaan gagal, satu baris milik NIP lain, atau satu baris berformat asing menggagalkan semuanya. Kinara mengarsipkan RK yang tidak ada di daftar, jadi daftar sebagian tidak boleh dikirim.

## Cara Kerja Kirim

Aturan bisnisnya ada di [ADR 0016](../docs/decisions/0016-kirim-pelaksanaan-tanpa-ketua.md). Ekstensi hanya menjalankan perintah ini:

| Perintah | Permintaan ke KIPAPP |
|---|---|
| `LIST_PELAKSANAAN` | `GET /kegiatan?skpid=` |
| `SAVE_PELAKSANAAN` | `POST` atau `PUT /kegiatan` (JSON) |
| `DELETE_PELAKSANAAN` | `DELETE /kegiatan` (form `id=`) |
| `CREATE_RK_TAMBAHAN` | `POST /skp/rk` |
| `CREATE_IKI` | `POST /skp/iki` |

- Sebelum menulis, ekstensi memeriksa bahwa SKP milik akun yang login dan masih "Sedang dibuat".
- KIPAPP tidak mengembalikan ID. Ekstensi membandingkan daftar sebelum dan sesudah simpan. Bila tidak pasti, hasilnya `UNKNOWN_OUTCOME`, bukan gagal.
- Format permintaan direkam dari halaman KIPAPP 2.0.4. Uji coba 2 Januari 2027 dengan satu akun di KIPAPP asli berhasil untuk semua perintah tulis: buat, ubah, dan hapus Pelaksanaan (tanpa jam), buat RK Tambahan, dan buat IKI. Yang belum dicoba di KIPAPP asli: Pelaksanaan dengan tautan bukti dukung, dengan tanda capaian SKP, dan pada RK Utama.

## Uji Coba Sebelum Kirim Dibuka

Sudah lulus pada 2 Januari 2027 dengan ekstensi 0.3.0. Ulangi bila KIPAPP berganti versi atau perintah tulis di ekstensi berubah.

Pakai akun sendiri dan SKP triwulan yang masih "Sedang dibuat". Jangan menekan "Kirim untuk dinilai" di KIPAPP selama uji coba.

Persiapan di komputer. Semua perintah dijalankan dari folder yang memuat kode ini: worktree-nya, atau checkout utama setelah cabangnya digabung.

1. Jalankan `bun install --frozen-lockfile`, `bun run db:generate`, lalu `bun run extension:package`.
2. Buka `chrome://extensions`, nyalakan Developer mode, tekan **Load unpacked**, lalu pilih folder `extension/dist/unpacked`.
3. Siapkan `.env`. Worktree baru belum memilikinya, jadi salin dari checkout utama. Isi `NEXT_PUBLIC_KIPAPP_EXTENSION_ID` dengan ID yang tampil di `chrome://extensions`, `KIPAPP_SKP_SYNC` dengan NIP 18 digit Anda, dan `KIPAPP_KIRIM="off"`. Jangan commit `.env`.
4. Pastikan `DATABASE_URL` menunjuk database lokal, lalu terapkan migrasi dengan `bun run db:migrate:deploy`. Jangan pakai `bun run db:migrate` di sini: perintah itu bisa membuat migrasi baru atau menawarkan reset database.
5. Jalankan Kinara dengan `bun run dev`. Perintah ini bisa menambah blok ke `AGENTS.md`; jangan ikut di-commit.
6. Pegawai yang dipakai login di Kinara lokal harus memuat NIP 18 digit dan NIP BPS 9 digit Anda. Periksa dengan `bunx prisma studio`, tabel `Pegawai`, kolom `nip` dan `nipBps`. Bila NIP BPS kosong, Kinara menganggap akun KIPAPP tidak cocok.
7. Login KIPAPP di Chrome yang sama, lalu muat ulang tabnya.

Langkah 1, hanya membaca:

1. Buka `/skp`, tekan **Sinkron SKP**.
2. Cocokkan jumlah RK, IKI, capaian, dan bukti dukung dengan KIPAPP. Berhenti bila ada yang berbeda.

Langkah 2, satu data uji:

1. Isi `KIPAPP_KIRIM` dengan NIP 18 digit Anda, lalu jalankan ulang Kinara.
2. Buat satu catatan berjudul `[UJI KINARA] hapus saya` dengan tanggal di triwulan itu, tandai siap kirim, pilih RK lewat **Isian kirim**, lalu tekan **Kirim**.
3. Periksa di KIPAPP: satu Pelaksanaan, tanggal dan RK benar.
4. Ubah judul catatan itu, tekan **Kirim ulang**. Di KIPAPP harus tetap satu.
5. Hapus catatan itu dengan **Hapus di Kinara dan KIPAPP**. Di KIPAPP harus hilang, dan Pelaksanaan lain tetap ada.
6. Ulangi untuk satu RK Tambahan dan satu IKI berlabel `[UJI KINARA]`, lalu hapus keduanya di KIPAPP.

Bila satu langkah gagal, kembalikan `KIPAPP_KIRIM="off"`, hapus data `[UJI KINARA]` di KIPAPP, dan catat pesan yang tampil. Bila semuanya lulus, buka `KIPAPP_KIRIM` untuk beberapa NIP dulu sebelum `all`.

## Pengemasan (Chrome Web Store Unlisted)

Jalankan dari akar repositori:

```bash
bun run extension:package
```

Hasil paket siap unggah tersedia di `extension/dist/kinara-kipapp-bridge-v0.3.0.zip`.

Urutan penerbitan pertama, teks isian, dan tangkapan layar ada di [STORE.md](STORE.md). Ekstensi hanya menerima Kinara dari origin di `externally_connectable`; bila domain Kinara berubah, ubah manifest dan `DEFAULT_ALLOWED_KINARA_ORIGINS` bersamaan.

Setelah ekstensi pertama terbit, terbitkan tiap versi baru di Chrome Web Store **sebelum** menaikkan `NEXT_PUBLIC_KIPAPP_MIN_EXTENSION_VERSION` atau men-deploy web yang mensyaratkannya. Izin baru membuat Chrome menonaktifkan ekstensi sampai pengguna menyetujuinya.

Untuk uji lokal, muat `extension/dist/unpacked` lewat `chrome://extensions` → *Load unpacked*, lalu isi ID-nya ke `NEXT_PUBLIC_KIPAPP_EXTENSION_ID`.
