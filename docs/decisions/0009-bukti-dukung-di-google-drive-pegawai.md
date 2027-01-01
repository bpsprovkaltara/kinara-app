# ADR 0009: Bukti dukung disimpan di Google Drive milik pegawai

Date: 2026-12-24
Status: Accepted (diperbarui 2026-12-27: Drive wajib, tanpa cadangan di Kinara; 2026-12-31: izin dicabut saat pegawai nonaktif; 2027-01-01: satu Akun Drive hanya untuk satu pegawai)

## Context

KIPAPP **Kirim** mengutamakan `url` eksternal pada lampiran `APPROVED`; berkas yang hanya ada di Kinara ditandai `hasLocalOnlyEvidence` karena peninjau KIPAPP tidak bisa membukanya tanpa login Kinara. Akibatnya pegawai mengunggah bukti ke Google Drive secara manual lalu menempel tautannya, sering dengan izin "dapat mengedit".

Kantor tidak punya Shared Drive, jadi setiap pegawai membawa Akun Drive sendiri, yang boleh berbeda dari akun masuk.

## Decision

- Pegawai menghubungkan Google Drive miliknya sendiri lewat alur OAuth terpisah dari login Auth.js, dengan scope tunggal `drive.file` (non-sensitif; Kinara hanya melihat berkas yang ia buat).
- Server Kinara tetap menjalankan pemeriksaan unggah yang ada (`POST /api/v1/upload`), lalu memindahkan berkas ke `Kinara - Bukti Dukung/<tahun>/<bulan>/<proyek>/<kegiatan>` di Drive pegawai dengan nama `YYYY-MM - <nama aktivitas> - <judul>.<ext>` (diberi nomor `(2)`, `(3)` bila sudah ada), membagikannya sebagai **lihat saja** (`anyone`, `reader`, `allowFileDiscovery: false`), menyimpan `webViewLink` di `AktivitasLampiran.url` dengan `storage = GDRIVE`, dan menghapus salinan lokal.
- Refresh token disimpan terenkripsi AES-256-GCM (`GOOGLE_TOKEN_ENC_KEY`) di `GoogleDriveConnection`; access token hanya di memori proses.
- Panggilan Drive berjalan di luar transaksi DB. Bila lampiran gagal disimpan, berkas Drive dihapus. Bila Drive gagal, route menjawab 409, tidak ada bukti yang disimpan, dan staged upload tetap bisa dipakai untuk mencoba lagi.
- Selama integrasi hidup, bukti berupa berkas wajib ke Google Drive. Pegawai yang belum terhubung atau izinnya kedaluwarsa diarahkan menghubungkan Drive dulu. Permintaan tanpa `storage: "GDRIVE"` ditolak, bukan dialihkan, supaya klien lama tidak membagikan berkas tanpa menampilkan peringatan. Tautan tempel tidak memerlukan Drive.
- Izin Drive dicabut dan token dihapus otomatis saat pegawai tidak lagi boleh masuk (akun nonaktif, status selain `AKTIF`/`CUTI`, atau terhapus): sesudah perubahan di halaman Pegawai dan sesudah setiap sinkronisasi Menara, termasuk yang gagal. Berkas dan tautan lama tidak berubah, tetapi Kinara tidak bisa lagi menghapus berkas itu dari Drive. Pegawai yang diaktifkan kembali harus menghubungkan ulang.
- Satu pegawai punya satu Akun Drive, dan satu akun Google (dikenali lewat `sub`) hanya dipegang satu koneksi aktif, termasuk yang izinnya kedaluwarsa. Partial unique index menjaganya. Pegawai lain yang memilih akun itu ditolak tanpa diberi tahu siapa pemakainya. Akun lepas saat pemiliknya berganti akun, memutuskan, atau tidak lagi boleh masuk.
- Google mencabut seluruh izin akun untuk proyek OAuth, bukan satu token. Karena itu alur menghubungkan tidak mencabut izin akun yang masih dipegang koneksi aktif. Akun bersama yang sudah ada dirapikan oleh migrasi: koneksi terbaru bertahan, yang lain ditutup hanya di Kinara.
- Kode Drive berada di balik port `EvidenceStorage`; pindah ke Shared Drive kantor dengan service account cukup mengganti adapter.
- Bulan folder mengikuti aturan laporan bulanan: `dueDate` aktivitas, atau `createdAt` bila tanpa tenggat. Aktivitas yang belum tertaut ke proyek atau kegiatan masuk folder `Tanpa proyek` / `Tanpa kegiatan`.
- Fitur mati sampai semua variabel Google terisi dan valid; selama mati, berkas disimpan di Kinara.

## Consequences

- KIPAPP menerima tautan Drive tanpa perubahan kode KIPAPP **Kirim**.
- Pegawai tanpa akun Google, atau saat Google terganggu, hanya bisa melampirkan tautan. Bukti lama yang tersimpan di Kinara tetap bisa dibuka.
- Bukti tetap milik pegawai: bila pegawai menghapus berkas atau keluar, tautan dapat mati dan Kinara tidak dapat memulihkannya. Checksum saat persetujuan dan cek akses saat dilihat belum dibangun.
- Siapa pun yang memegang tautan dapat melihat berkas; layar unggah mengingatkan agar tidak mengunggah data pribadi responden atau pegawai lain.
- Consent screen Google wajib dipublikasikan ke Production; status Testing membuat refresh token Drive kedaluwarsa setiap 7 hari.
