-- Migration: anggota_tim_riwayat_periode (issue #51 / ADR 0003)
-- Keanggotaan tim (AnggotaTim) menjadi riwayat periode: tanggal mulai/selesai,
-- sumber (MANUAL/KIPAPP), status lapangan, dan catatan. Menambah CHECK
-- constraint yang menolak baris dengan hanya salah satu dari
-- tanggal_selesai/deleted_at terisi, dan membetulkan default zona waktu
-- UnitKerja untuk satker Kaltara (Asia/Jakarta -> Asia/Makassar).

-- 1. Enum baru.
CREATE TYPE "SumberKeanggotaanTim" AS ENUM ('MANUAL', 'KIPAPP');
CREATE TYPE "StatusKeanggotaanTim" AS ENUM ('SESUAI');

-- 2. Kolom baru, nullable dulu agar backfill bisa mengisi baris lama.
ALTER TABLE "anggota_tim" ADD COLUMN "tanggal_mulai" DATE;
ALTER TABLE "anggota_tim" ADD COLUMN "tanggal_selesai" DATE;
ALTER TABLE "anggota_tim" ADD COLUMN "sumber" "SumberKeanggotaanTim";
ALTER TABLE "anggota_tim" ADD COLUMN "status" "StatusKeanggotaanTim" NOT NULL DEFAULT 'SESUAI';
ALTER TABLE "anggota_tim" ADD COLUMN "catatan" TEXT;

-- 3. Backfill tanggal_mulai: tanggal dari waktu pembuatan baris (created_at).
UPDATE "anggota_tim"
SET "tanggal_mulai" = "created_at"::date
WHERE "tanggal_mulai" IS NULL;

-- 4. Backfill sumber: KIPAPP bila Tim pemilik berasal dari impor KIPAPP
-- (tim.kipapp_tim_id terisi), selain itu MANUAL.
UPDATE "anggota_tim" AS at
SET "sumber" = CASE
  WHEN t."kipapp_tim_id" IS NOT NULL THEN 'KIPAPP'::"SumberKeanggotaanTim"
  ELSE 'MANUAL'::"SumberKeanggotaanTim"
END
FROM "tim" AS t
WHERE t."id" = at."tim_id" AND at."sumber" IS NULL;

-- 5. Backfill tanggal_selesai untuk baris yang sudah soft-deleted sebelum
-- migrasi ini, supaya CHECK constraint di langkah 7 langsung terpenuhi
-- (tanggal_selesai dan deleted_at harus terisi bersamaan).
UPDATE "anggota_tim"
SET "tanggal_selesai" = "deleted_at"::date
WHERE "deleted_at" IS NOT NULL AND "tanggal_selesai" IS NULL;

-- 6. Kolom wajib setelah backfill.
ALTER TABLE "anggota_tim" ALTER COLUMN "tanggal_mulai" SET NOT NULL;
ALTER TABLE "anggota_tim" ALTER COLUMN "sumber" SET NOT NULL;
ALTER TABLE "anggota_tim" ALTER COLUMN "sumber" SET DEFAULT 'MANUAL';

-- 7. CHECK constraint: tanggal_selesai dan deleted_at harus kosong bersamaan
-- atau terisi bersamaan — menolak persis kondisi "satu dari dua" yang
-- disebut acceptance criteria issue #51.
ALTER TABLE "anggota_tim"
  ADD CONSTRAINT "anggota_tim_tanggal_selesai_deleted_at_together"
  CHECK (("tanggal_selesai" IS NULL) = ("deleted_at" IS NULL));

-- 8. Partial unique index "satu keanggotaan aktif per tim+pegawai" sudah ada
-- dari migration 20260718120000_soft_delete_partial_uniques
-- (anggota_tim_tim_id_pegawai_id_active_key, WHERE deleted_at IS NULL) dan
-- tetap berlaku tanpa perubahan: mengeluarkan anggota selalu mengisi
-- deleted_at bersamaan dengan tanggal_selesai (langkah 7), jadi baris yang
-- berakhir otomatis lepas dari index parsial ini seperti sebelumnya.

-- 9. Default zona waktu UnitKerja salah untuk satker Kaltara (Asia/Jakarta =
-- WIB, UTC+7) — Kalimantan Utara memakai WITA (Asia/Makassar, UTC+8).
-- Hanya mengubah DEFAULT untuk baris baru; baris yang sudah ada dan memang
-- diisi eksplisit tidak disentuh (tidak bisa dibedakan dari yang kebetulan
-- mewarisi default lama tanpa data nyata untuk direkonsiliasi).
ALTER TABLE "unit_kerja" ALTER COLUMN "timezone" SET DEFAULT 'Asia/Makassar';
