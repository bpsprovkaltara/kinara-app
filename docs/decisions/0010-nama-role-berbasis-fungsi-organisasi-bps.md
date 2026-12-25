# ADR 0010: Nama role berbasis fungsi organisasi BPS

Date: 2026-12-24
Status: Accepted

## Context

`OrganizationRole` memakai nama `PPK`, `ADMIN_HR`, dan `ATASAN`. Di kode, `PPK` berperan sebagai pimpinan satker: satu-satunya yang menulis dan menurunkan IKU, menyetujui RK Ketua, dan (di provinsi) membaca satker turunan. Padahal PPK (Pejabat Pembuat Komitmen) adalah jabatan pengelola anggaran, bukan atasan. `ADMIN_HR` mengelola pegawai, tim, dan data master, yang di BPS dipegang Bagian Umum (provinsi) atau Subbagian Umum (kabupaten/kota). `ATASAN` diberikan otomatis saat seseorang dijadikan ketua tim, sehingga status ketua tercatat dua kali: di `AnggotaTim.isKetua` dan di `Pegawai.role`.

Jabatan yang setara bernama berbeda antar level: Kepala Bagian Umum provinsi setara Kepala BPS kabupaten/kota, dan kabupaten/kota punya Subbagian Umum, bukan Bagian Umum. Nama jabatan langsung sebagai kode role tidak berlaku di kedua level.

## Decision

- Kode role memakai fungsi yang sama di semua satker: `PPK` menjadi `KEPALA`, `ADMIN_HR` menjadi `UMUM`. Hak akses tidak berubah.
- Label tampilan diturunkan dari `UnitKerja.jenisSatker` lewat `roleLabel()` di `src/shared/constants/role.constants.ts`: Kepala BPS Provinsi / Kepala BPS Kabupaten/Kota, Bagian Umum / Subbagian Umum, dengan label netral bila satker tidak diketahui.
- Migrasi memakai `ALTER TYPE ... RENAME VALUE` sehingga baris pegawai yang ada ikut berubah tanpa backfill.
- Ketua Tim tidak disimpan sebagai role. Status ketua dibaca dari keanggotaan tim aktif (`AnggotaTim.isKetua`); `ATASAN` dihapus dan pegawai ber-role ATASAN menjadi PEGAWAI. Ketua tim membaca tim, RK, proyek, dan aktivitas timnya sendiri serta daftar IKU, tetapi tidak lagi seluruh tim dan pegawai di satkernya.

## Consequences

- Klien yang membaca string role (Kinara Mobile, token bearer) harus mengikuti nama baru.
- Nama fungsi policy ikut berubah: `isKepala`, `isKepalaOrUmum`.
- Mengganti ketua tidak lagi meninggalkan hak akses di pegawai lama, karena tidak ada role yang perlu dikembalikan.
- Atasan langsung (`Pegawai.atasanId`) tetap ada sebagai data hierarki dan tidak memberi hak akses.
- ADR dan CHANGELOG lama tetap memakai nama lama sebagai catatan sejarah.
