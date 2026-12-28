# ADR 0012: Hapus bukti dukung: catatan disimpan, berkas dihapus permanen

Date: 2026-12-27
Status: Accepted

## Context

Bukti dukung tidak bisa dihapus. Bukti yang salah unggah tetap tampil, dan satu bukti berstatus Ditolak membuat setiap verifikasi berakhir Revisi walaupun penggantinya sudah benar. Kuota unggah di Kinara juga tidak pernah kembali.

Penghapusan domain di Kinara memakai `deletedAt`, tetapi berkas bukti di Google Drive dapat dibuka siapa pun yang memegang tautannya. Menyembunyikan catatan saja tidak menarik berkas yang salah unggah.

## Decision

- Catatan bukti tetap ada dengan `deletedAt`; berkasnya dihapus permanen dari Google Drive atau `UPLOAD_DIR`, dan baris `StagedUpload` dihapus agar kuota kembali.
- Bukti Menunggu hanya bisa dihapus pengunggahnya. Bukti Ditolak bisa dihapus pengunggah atau anggota RK, supaya revisi tidak tertahan saat pengunggah tidak ada. Bukti Disetujui tidak bisa dihapus. Ketua dan admin tidak mendapat pengecualian.
- Bukti terkunci selama aktivitas `REVIEW`, `REVIEWED`, atau `DONE`. Status bukti dan aktivitas diperiksa lagi di pernyataan `UPDATE` yang sama.
- Kirim verifikasi ditolak selama masih ada bukti Ditolak.
- Berkas dihapus sesudah catatan, di luar transaksi. Bila gagal, catatan tetap terhapus dan API menjawab `fileLeftBehind: true` supaya pengguna menghapus berkasnya sendiri. Jawaban 404 dari Drive dianggap gagal, karena bisa berarti pegawai sudah menyambungkan akun Google lain.
- Server mengirim `canDelete` pada daftar bukti, sehingga klien tidak menyalin aturan ini.

## Consequences

- Berkas yang dihapus tidak bisa dipulihkan dari Kinara; yang tersisa hanya judul, pengunggah, status, dan catatan revisinya.
- Aktivitas yang sekarang Revisi dengan bukti Ditolak harus dibersihkan sebelum diajukan lagi.
- Bukti rekan di Google Drive dihapus memakai koneksi Drive rekan itu, sehingga berkas tertinggal bila koneksinya sudah diputus.
