# ADR 0013: Role Super Admin untuk pengelola aplikasi

Date: 2026-12-27
Status: Accepted

## Context

Kinara baru pertama kali dipasang di produksi dan databasenya belum punya akun. Akun hanya bisa dibuat Kepala atau Bagian Umum, sedangkan seed menolak database produksi, jadi tidak ada jalan masuk pertama. Pengelola aplikasi juga tidak selalu Kepala: ia perlu menyiapkan pegawai, tim, IKU, dan integrasi untuk semua satker, sementara hak menulis IKU hanya dipegang Kepala di satkernya sendiri.

[ADR 0010](0010-nama-role-berbasis-fungsi-organisasi-bps.md) mengikat kode role ke fungsi organisasi BPS. Pengelola aplikasi bukan fungsi organisasi.

## Decision

- Tambah role teknis `SUPER_ADMIN`, satu-satunya role yang bukan fungsi organisasi BPS. Role ini melekat pada data pegawai yang nyata, bukan akun terpisah tanpa pegawai seperti di Menara, karena aktivitas, tim, dan bukti dukung selalu bersandar pada pegawai.
- `SUPER_ADMIN` memegang semua hak `KEPALA` dan `UMUM` di semua satker, termasuk IKU. Pemeriksaan role lewat `hasKepalaRights()` dan `isAdminRole()` di `src/shared/constants/role.constants.ts`, bukan literal yang tersebar.
- Hanya Super Admin yang boleh memberi atau mencabut role ini, dan mengubah, menonaktifkan, menghapus, atau mereset password akun Super Admin. Tanpa batas ini, Kepala atau Bagian Umum bisa mengambil alih akunnya lewat reset password.
- Super Admin aktif terakhir tidak bisa dihapus, dinonaktifkan, atau diganti role-nya. "Aktif" berarti masih bisa login: berstatus `AKTIF` atau `CUTI`. Pemeriksaannya di dalam transaksi dengan advisory lock.
- Akun pertama dibuat dengan `bun run super-admin:create` di terminal container. Password diketik langsung, tidak lewat environment. Perintah menolak bila masih ada Super Admin aktif, dan memakai pegawai yang ada bila NIP-nya sudah terdaftar.
- Batas milik pegawai tetap berlaku: Super Admin tidak mengunggah lewat Google Drive orang lain.

Pilihan yang ditolak: akun dari `SEED_ADMIN_EMAIL`/`SEED_ADMIN_PASSWORD` seperti Menara (password tertinggal di environment), dan memakai role Kepala untuk pengelola aplikasi (mencatat jabatan yang keliru dan tetap terbatas satu satker untuk IKU).

## Consequences

- Klien yang membaca string role (Kinara Mobile, token bearer) harus mengenali `SUPER_ADMIN`.
- Notifikasi pengajuan RK Ketua tetap hanya ke Kepala, meski Super Admin juga boleh menyetujui.
- Status kepegawaian tetap ditentukan Menara. Sinkronisasi bisa menonaktifkan Super Admin terakhir; pemulihannya menjalankan `bun run super-admin:create` lagi dengan NIP yang sama. Menunjuk dua Super Admin mengurangi risiko ini.
- Siapa pun yang bisa membuka terminal container produksi bisa membuat Super Admin saat belum ada yang aktif. Orang itu memang sudah bisa mengakses database.
