-- Nama role mengikuti fungsi di organisasi BPS, bukan nama jabatan pengelola anggaran.
-- PPK dipakai sebagai pimpinan satker (Kepala BPS Provinsi / Kabupaten/Kota),
-- ADMIN_HR sebagai Bagian Umum (provinsi) / Subbagian Umum (kabupaten/kota).
-- RENAME VALUE mempertahankan baris pegawai yang sudah ada tanpa backfill.
ALTER TYPE "OrganizationRole" RENAME VALUE 'PPK' TO 'KEPALA';
ALTER TYPE "OrganizationRole" RENAME VALUE 'ADMIN_HR' TO 'UMUM';
