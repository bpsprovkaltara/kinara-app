# Rencana rilis: Sinkron SKP dan Kirim

Fitur baru mati secara bawaan, jadi menggabungkan dan men-deploy kode tidak langsung mengubah apa pun bagi pegawai. Yang membukanya adalah dua saklar di langkah 5.

Menggabungkan PR ke `main` tidak otomatis men-deploy. Riwayat Coolify sampai 2 Januari 2027 menunjukkan setiap deploy dijalankan sendiri, jadi cadangan database cukup dibuat sebelum langkah deploy.

## Urutan

1. **Gabungkan PR 224** (Akun Drive). Sebelum deploy, jalankan kueri hitung akun bersama di [docs/deployment-coolify.md](../deployment-coolify.md), karena migrasinya menutup koneksi yang dipakai bersama. Pertimbangkan merilisnya bersama tiket 215.
2. **Gabungkan PR 225**. Bereskan bentrok di `docs/database.md` lebih dulu, lalu tunggu CI hijau lagi.
3. **Cadangkan database, lalu deploy** dengan `KIPAPP_SKP_SYNC=off` dan `KIPAPP_KIRIM=off`. Migrasi berjalan saat kontainer mulai dan mengarsipkan resi Kirim lama. Pastikan login, `/task`, `/m`, dan Impor tetap normal.
4. **Terbitkan ekstensi 0.3.0** mengikuti [extension/STORE.md](../../extension/STORE.md). Tunggu disetujui Google, lalu isi ID, URL pemasangan, dan versi minimum `0.3.0`, kemudian deploy ulang. Ketiganya dibaca saat build.
5. **Buka untuk beberapa orang**: isi `KIPAPP_SKP_SYNC` dengan NIP peserta. Setelah Sinkron SKP benar, isi `KIPAPP_KIRIM` dengan NIP yang sama. Kirim butuh keduanya.
6. **Coba satu kiriman nyata** oleh pemilik aplikasi: satu dengan tautan bukti dukung, satu dengan tanda capaian SKP, dan satu pada RK Utama. Ketiganya belum pernah dicoba di KIPAPP asli.
7. **Jalankan [uji pegawai](uji-pegawai.md)** selama dua minggu.
8. **Ubah kedua saklar menjadi `all`** bila batas keputusannya terpenuhi. Pegawai yang tidak memasang ekstensi tetap bisa mencatat, dan tetap bisa memakai KIPAPP langsung.

## Tugas terjadwal di produksi

Per 2 Januari 2027, Coolify hanya menjadwalkan sinkron Menara. Pengingat tenggat, pembukaan dan penutupan siklus tugas, serta pembersih unggahan belum ada di sana, sehingga fitur itu tidak berjalan kecuali dijadwalkan di tempat lain.

- **Pengingat tenggat** aman dijadwalkan lebih dulu.
- **Siklus tugas** perlu diputuskan dulu, karena penutupannya menilai otomatis tugas yang belum selesai.
- **Pembersih unggahan** aman dijadwalkan sejak PR 226 dirilis pada 2 Januari 2027.

## Siapa mengerjakan apa

- Hanya pemilik aplikasi: menggabungkan PR, akun Chrome Web Store, isian kebijakan privasi, environment produksi, cadangan database, dan langkah 6.
- Bisa dikerjakan agen: bentrok `docs/database.md`, paket ekstensi, pemeriksaan sesudah deploy yang hanya membaca.

## Bila ada masalah

- **Kiriman salah atau ganda:** set `KIPAPP_KIRIM=off` dan deploy ulang. Mencatat dan Sinkron SKP tetap jalan. Pelaksanaan yang sudah tersimpan di KIPAPP diperbaiki di KIPAPP.
- **Sinkron SKP bermasalah:** set `KIPAPP_SKP_SYNC=off`. Kirim ikut mati.
- **KIPAPP berganti versi:** matikan Kirim, lalu ulangi uji coba di [extension/README.md](../../extension/README.md) sebelum membukanya lagi.
- **Kembali ke image lama:** hindari bila saklar cukup. Skema baru menolak resi tanpa pemilik, jadi Kirim versi lama tidak bisa mencatat resi.
