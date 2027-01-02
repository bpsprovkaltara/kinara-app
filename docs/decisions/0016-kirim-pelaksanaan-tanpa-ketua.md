# ADR 0016: Kirim Pelaksanaan tanpa bergantung pada ketua

Date: 2027-01-02
Status: Accepted; [uji coba](../../extension/README.md#uji-coba-sebelum-kirim-dibuka) di KIPAPP asli lulus dengan satu akun pada 2027-01-02. `KIPAPP_KIRIM` dibuka untuk beberapa NIP dulu sebelum `all`

## Context

Spec [#223](https://github.com/bpsprovkaltara/kinara-app/issues/223), tahap 2 dan 3. Aturan lama mensyaratkan aktivitas berstatus `DONE` dan tertaut ke RK tim hasil **Impor**. Keduanya butuh tindakan ketua, sehingga pegawai yang ketuanya tidak memakai Kinara tidak bisa mengirim apa pun.

Kontrak tulis yang dipakai dulu juga keliru. Yang direkam dari KIPAPP 2.0.4: Pelaksanaan melekat pada RK di SKP per triwulan, bukan pada RK tim, dan respons simpan tidak memuat ID.

## Decision

Menggantikan syarat **Kirim** di [ADR 0007](0007-rekonsiliasi-aktivitas-ke-rk-anggota.md) dan [ADR 0008](0008-jembatan-kipapp-lewat-ekstensi-kendali-web.md).

**Siapa dan kapan**

- Pegawai menandai aktivitasnya sendiri **siap kirim**. Tanda ini bukan penilaian dan tidak mengubah status aktivitas. Aktivitas yang diselesaikan ketua (`DONE`) langsung siap; yang diselesaikan otomatis oleh sistem (`autoAssessedAt`) tetap perlu ditandai.
- Di web, **Kirim** memeriksa akun sebelum menandai aktivitas. Jika belum bisa dikirim, pegawai melengkapi **Isian kirim** lalu memilih **Simpan dan kirim**. Di ponsel, pegawai hanya menandai aktivitas.
- Tanda, isian kirim, dan resi dimiliki per pegawai. Dua anggota pada satu RK tim punya salinan masing-masing.
- Tanda tidak bisa dicabut setelah ada resi. Pengingat tenggat berhenti untuk pegawai yang sudah menandai.

**RK tujuan**

- Aktivitas pada RK tim memakai pasangan RK Utama (`RkSkp.rkAnggotaId`) yang dikonfirmasi pegawai satu kali per SKP. Kinara hanya menyarankan pasangan dari nama dan tim yang sama.
- Catatan tanpa RK tim boleh tertaut ke satu RK SKP per triwulan (`AktivitasRkSkp`). Keadaan ini bernama `TERTAUT_RK_SKP`, terpisah dari "belum tertaut", dan hanya terlihat oleh pemilik, Kepala, Bagian Umum, dan Super Admin. Ketua tim tidak melihatnya.
- Saat mencatat aktivitas dalam satu triwulan, pegawai bisa langsung memilih RK di SKP.
- Catatan pindah ke RK tim hanya lewat pasangan yang sudah dikonfirmasi. Catatan pada RK Tambahan tidak bisa dipindah.

**Resi dan pengiriman**

- Resi dikunci per aktivitas, pegawai, dan triwulan. Ubah tanggal di dalam triwulan memperbarui Pelaksanaan yang sama. Resi lama diarsipkan oleh migrasi karena tidak mencatat pengirim.
- Triwulan dinilai sendiri-sendiri: RK yang belum dipilih di satu triwulan tidak menahan triwulan lain.
- Ekstensi mencari ID baru dengan membandingkan daftar sebelum dan sesudah simpan. Bila tidak pasti, resi menjadi **perlu dicek** dan Kinara tidak mengirim ulang sampai pegawai memilih Pelaksanaan yang benar atau menyatakan belum ada.
- Sebelum menulis, Kinara membaca daftar KIPAPP dan menampilkan semua peringatan dalam satu layar: Pelaksanaan serupa, Pelaksanaan yang hilang, bukti yang belum diperiksa, dan bukti yang hanya ada di Kinara. Pegawai tetap boleh mengirim. Tanpa peringatan, pengiriman berjalan langsung.
- Tidak ada yang dihapus tanpa pilihan pegawai. Hapus aktivitas mengikuti urutan KIPAPP, tutup resi, lalu Kinara; kegagalan di KIPAPP membuat aktivitas tetap ada.
- SKP selain "Sedang dibuat" dan Pelaksanaan yang sudah dikirim untuk dinilai hanya bisa dibaca. Kirim untuk dinilai tetap dilakukan di KIPAPP.

**Bukti dukung**

- Satu tautan dikirim: bukti disetujui lebih dulu, lalu yang belum diperiksa. Bukti yang ditolak tidak pernah dikirim. Bila bukti yang sudah terkirim ditolak, pengirimnya diberi tahu.
- Peringatan "belum diperiksa" hanya berlaku pada aktivitas RK tim. Ketua tidak bisa membuka catatan pada RK SKP, jadi peringatannya tidak akan pernah hilang.

**RK Tambahan dan IKI**

- Kinara membuat keduanya langsung di KIPAPP, lalu menjalankan Sinkron SKP. Tidak ada jalur tulis baru di server, sehingga KIPAPP tetap menjadi sumbernya. Mengubah dan menghapus dilakukan di KIPAPP.
- RK Utama tidak dibuat dari Kinara, karena KIPAPP hanya menerimanya lewat "Copy Rencana Kinerja".

**Peluncuran**

- `KIPAPP_KIRIM` terpisah dari `KIPAPP_SKP_SYNC`, mati secara bawaan, dan hanya berlaku bila Sinkron SKP juga terbuka untuk pegawai itu. Saklar ini mengatur semua penulisan, termasuk RK Tambahan dan IKI.

## Consequences

Easier:

- Pegawai bisa merekam, mengirim, memperbaiki, dan menghapus Pelaksanaannya sendiri tanpa atasan memakai Kinara.
- Hasil simpan yang tidak pasti tidak menimbulkan data ganda diam-diam.

Harder:

- Pasangan RK perlu dikonfirmasi lagi tiap triwulan, karena KIPAPP memberi ID baru.
- Menutup tab di tengah pengiriman bisa meninggalkan Pelaksanaan tanpa resi. Peringatan "serupa" menangkapnya saat dikirim lagi.
- Bila aktivitas pada RK bersama dihapus, Pelaksanaan anggota lain tetap ada di KIPAPP dan harus dihapus di sana.
- Bila seorang pegawai punya dua SKP dalam satu triwulan dan tautannya berpindah SKP, Pelaksanaan lama bisa tertinggal.
