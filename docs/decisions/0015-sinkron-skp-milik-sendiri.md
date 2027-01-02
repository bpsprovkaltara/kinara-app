# ADR 0015: Sinkron SKP milik sendiri terpisah dari Impor

Date: 2027-01-01
Status: Accepted

## Context

Spec [#223](https://github.com/bpsprovkaltara/kinara-app/issues/223). Pegawai biasa baru bisa memakai Kinara untuk KIPAPP setelah Kepala, Bagian Umum, atau ketua timnya menjalankan **Impor**. Bila atasannya tidak memakai Kinara, pegawai itu tertahan, padahal KIPAPP mengizinkan setiap pegawai membaca SKP, RK, dan IKI miliknya sendiri.

Membuka **Impor** untuk semua pegawai bukan jalan keluar. Payload datang dari peramban dan keasliannya tidak bisa diperiksa server, sedangkan isi Impor menentukan susunan tim dan siapa ketuanya.

[ADR 0007](0007-rekonsiliasi-aktivitas-ke-rk-anggota.md) dan [ADR 0008](0008-jembatan-kipapp-lewat-ekstensi-kendali-web.md) tidak menyimpan identitas triwulan KIPAPP. SKP, RK, dan IKI di KIPAPP ada per triwulan dan mendapat ID baru tiap triwulan, jadi identitas itu sekarang perlu disimpan.

## Decision

- **Sinkron SKP** adalah jalur terpisah untuk semua pegawai yang boleh login, kecuali Auditor. Wewenang **Impor** tidak berubah.
- Pemilik data selalu diambil dari sesi Kinara. Server menolak seluruh payload bila satu SKP atau RK memuat NIP orang lain atau tidak memuat NIP.
- Jalur ini hanya menulis `SkpPegawai`, `RkSkp`, dan `IkiSkp` milik pemanggil. Tim, keanggotaan, proyek, RK tim, pegawai, dan unit kerja tidak disentuh. ID tim KIPAPP pada RK hanya disimpan sebagai keterangan, tanpa relasi ke `Tim`.
- Tahun, triwulan, dan ID SKP KIPAPP disimpan pada `SkpPegawai`. Ini menggantikan bagian ADR 0007 dan 0008 tentang identitas triwulan yang tidak disimpan. Aturan **Kirim** yang baru ada di [ADR 0016](0016-kirim-pelaksanaan-tanpa-ketua.md).
- ID KIPAPP unik per pegawai, bukan di seluruh Kinara, supaya ID palsu dari satu orang tidak menghalangi orang lain.
- Keunikan itu memakai unique biasa tanpa syarat `deletedAt`, bukan partial unique index seperti tabel lain. Sinkron memulihkan baris arsip, bukan membuat baris kedua, sehingga ID Kinara tetap sama bila RK muncul lagi dan tautan yang nanti menunjuk RK itu tidak putus.
- Baris yang hilang dari KIPAPP diarsipkan. Ekstensi menggagalkan seluruh pengambilan bila satu triwulan gagal dibaca atau formatnya tidak dikenali, jadi daftar yang tidak lengkap tidak pernah sampai ke server.
- SKP seorang pegawai, termasuk RK Tambahan, hanya bisa dibaca pemiliknya, Kepala, Bagian Umum, dan Super Admin, dengan lingkup yang sama seperti detail pegawai. Rekan, ketua tim, dan Auditor ditolak. Tidak ada yang bisa menulis SKP milik orang lain.
- Jumlah capaian per RK disimpan dari `/skp/rk`. Nilai yang tidak diberikan KIPAPP disimpan kosong, bukan 0. Jumlah bukti dukung tidak ada di respons itu, jadi dihitung ekstensi dari daftar Pelaksanaan. Pasangan RK tim dijelaskan di ADR 0016.
- Peluncuran diatur `KIPAPP_SKP_SYNC` di server: mati (bawaan), daftar NIP uji coba, atau semua pegawai. Uji coba memakai daftar NIP, bukan role Super Admin, karena role itu melewati banyak batas akses dan menyembunyikan kesalahan izin.

KIPAPP meminta SKP dengan `pegawaiid`, sedangkan token hanya memuat NIP dan endpoint SKP menolak NIP. Ekstensi mencarinya lewat matriks tim milik pegawai itu sendiri, pada baris dengan NIP yang sama persis.

## Consequences

Easier:

- Pegawai melihat SKP, RK, dan IKI-nya di Kinara tanpa menunggu siapa pun.
- Kesalahan atau pemalsuan payload hanya mengenai SKP milik pemanggil sendiri.

Harder:

- Pegawai yang belum tercatat di tim mana pun di KIPAPP belum bisa Sinkron SKP, karena ID-nya tidak ditemukan.
- Sinkron SKP butuh ekstensi 0.3.0. Halaman SKP Saya memeriksa kemampuan ekstensi dan meminta pembaruan bila perlu. Versi minimum bawaan tetap 0.2.0 supaya Impor tidak tertahan; Kirim juga memeriksa kemampuan ekstensi, bukan versi minimum.
- Data SKP di Kinara adalah salinan pada waktu sinkron terakhir, bukan keadaan KIPAPP saat ini.
