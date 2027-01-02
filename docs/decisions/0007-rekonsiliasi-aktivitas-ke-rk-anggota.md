# ADR 0007: Rekonsiliasi menautkan satu aktivitas ke satu RK Anggota

Date: 2026-11-28
Status: Accepted; aturan identitas triwulan yang tidak disimpan digantikan [ADR 0015](0015-sinkron-skp-milik-sendiri.md), dan syarat Kirim digantikan [ADR 0016](0016-kirim-pelaksanaan-tanpa-ketua.md)

## Context

Issue #26. Aktivitas boleh ada tanpa RK Anggota. Bila RK itu kemudian diarsipkan, aktivitas menjadi perlu tautan ulang. Selesai (`DONE`) sudah ditolak pada kedua keadaan itu. Belum ada alur biasa untuk mengisi RK setelah aktivitas dibuat.

Keputusan Oktober 2026 yang tetap berlaku: satu aktivitas Kinara adalah satu pelaksanaan KIPAPP dan boleh mencakup rentang tanggal; KIPAPP menang saat konflik; identitas triwulan KIPAPP dihitung saat kirim dan tidak disimpan.

Tab "Belum tertaut" di `/task` hari ini hanya memuat catatan pegawai yang sedang login, padahal scope daftar sudah mengizinkan ketua melihat catatan anggota timnya.

## Decision

Rekonsiliasi menautkan aktivitas yang belum tertaut, atau yang perlu tautan ulang, ke satu RK Anggota.

- RK tujuan belum diarsipkan. Pegawai pemilik aktivitas adalah anggota RK itu. Status alur RK, dari draf sampai final, tidak menghalangi.
- Yang menautkan: pemilik aktivitas, atau ketua tim yang masih menaungi anggota itu.
- Aktivitas yang sudah tertaut tidak dipindah lewat rekonsiliasi.
- Tautan pertama hanya mengisi RK Anggota. Kegiatan dan siklus memang masih kosong, lalu diisi lewat alur yang sudah ada.
- Tautan ulang mengosongkan kegiatan dan siklus yang menempel pada RK lama. RK baru boleh berada di proyek lain. Keduanya diisi lagi setelah tertaut.
- Asal bottom-up tidak diubah. Bila status usulan belum disetujui, tautan mengisinya menjadi disetujui, dengan pelaku tautan dan waktu tautan. Bila sudah disetujui, pelaku awal tidak ditimpa.
- Catatan yang baru tertaut bukan usulan terpisah. Setelah tertaut ia boleh diajukan ke review lewat alur yang sudah ada, lalu selesai lewat verifikasi yang sudah ada.
- Aktivitas belum tertaut tidak boleh selesai.
- Lampiran yang sudah ada tetap melekat. Tautan yang bentrok dengan kode yang sudah dipakai ditolak, dan aktivitas tidak berubah.
- Ketua melihat catatan belum tertaut anggotanya pada tab yang sama di `/task`. Tidak ada halaman baru. Aktivitas yang perlu tautan ulang tetap di daftar utama.
- M3 tidak memecah aktivitas lintas triwulan. Satu aktivitas tetap satu. Pemecahan per triwulan terjadi saat kirim.

## Consequences

Easier:

- Catatan akhir bulan punya satu tempat dan satu arti: tautkan dulu, baru selesaikan.
- Daftar bawaan, termasuk klien yang menganggap RK selalu ada, tidak berubah. Tab web meminta catatan belum tertaut secara eksplisit.

Harder:

- RK yang diarsipkan KIPAPP membuat aktivitas yang sudah tertaut perlu ditautkan ulang, dan selesai tertahan lagi.
- Tidak ada tautan otomatis ke RK "terbaru". Pengguna memilih di antara RK yang memenuhi syarat.
