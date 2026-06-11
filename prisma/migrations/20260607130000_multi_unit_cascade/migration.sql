-- Migration: multi_unit_cascade
-- Tambah hierarki UnitKerja (indukId), hierarki Tim (indukTimId),
-- field cascade IKU (indukIkuId, statusPenurunan, targetUsulan, assignedById, approvedById, approvedAt),
-- ubah unique IKU menjadi [periodeId, unitKerjaId, code, deletedAt],
-- dan tabel PenugasanTarget baru beserta enum StatusPenurunan.

-- Enum baru
CREATE TYPE "StatusPenurunan" AS ENUM (
  'DITUGASKAN',
  'DITERIMA',
  'USULAN_REVISI',
  'DISETUJUI',
  'DITOLAK'
);

-- Pastikan enum SatuanTarget ada (dipakai penugasan_target.satuan).
-- Idempotent: enum ini sebelumnya hanya dibuat oleh migrasi fitur lain yang
-- belum tentu hadir di history branch ini, jadi guard agar replay dari awal
-- tetap sukses tanpa menggandakan tipe pada DB yang sudah memilikinya.
DO $$ BEGIN
  CREATE TYPE "SatuanTarget" AS ENUM ('DOKUMEN', 'KEGIATAN', 'LAPORAN', 'ORANG');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- UnitKerja: tambah kolom induk_id (self-relation hierarki)
ALTER TABLE "unit_kerja" ADD COLUMN "induk_id" TEXT;

CREATE INDEX "unit_kerja_induk_id_deleted_at_idx" ON "unit_kerja"("induk_id", "deleted_at");

ALTER TABLE "unit_kerja" ADD CONSTRAINT "unit_kerja_induk_id_fkey"
  FOREIGN KEY ("induk_id") REFERENCES "unit_kerja"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Tim: tambah kolom induk_tim_id (self-relation hierarki fungsional)
ALTER TABLE "tim" ADD COLUMN "induk_tim_id" TEXT;

CREATE INDEX "tim_induk_tim_id_deleted_at_idx" ON "tim"("induk_tim_id", "deleted_at");

ALTER TABLE "tim" ADD CONSTRAINT "tim_induk_tim_id_fkey"
  FOREIGN KEY ("induk_tim_id") REFERENCES "tim"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- IKU: field-field cascade dan revisi target
ALTER TABLE "iku"
  ADD COLUMN "induk_iku_id" TEXT,
  ADD COLUMN "status_penurunan" "StatusPenurunan",
  ADD COLUMN "target_usulan" DECIMAL(5,2),
  ADD COLUMN "assigned_by_id" TEXT,
  ADD COLUMN "assigned_at" TIMESTAMP(3),
  ADD COLUMN "approved_by_id" TEXT,
  ADD COLUMN "approved_at" TIMESTAMP(3);

-- Hapus unique constraint lama: [periodeId, code, deletedAt]
DROP INDEX IF EXISTS "iku_periode_id_code_deleted_at_key";

-- Buat unique constraint baru: [periodeId, unitKerjaId, code, deletedAt]
CREATE UNIQUE INDEX "iku_periode_id_unit_kerja_id_code_deleted_at_key"
  ON "iku"("periode_id", "unit_kerja_id", "code", "deleted_at");

CREATE INDEX "iku_induk_iku_id_deleted_at_idx" ON "iku"("induk_iku_id", "deleted_at");
CREATE INDEX "iku_status_penurunan_deleted_at_idx" ON "iku"("status_penurunan", "deleted_at");

ALTER TABLE "iku" ADD CONSTRAINT "iku_induk_iku_id_fkey"
  FOREIGN KEY ("induk_iku_id") REFERENCES "iku"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Tabel penugasan_target
CREATE TABLE "penugasan_target" (
  "id"                TEXT NOT NULL,
  "sumber_tim_id"     TEXT NOT NULL,
  "target_tim_id"     TEXT NOT NULL,
  "iku_id"            TEXT,
  "rk_ketua_sumber_id" TEXT,
  "judul"             TEXT NOT NULL,
  "deskripsi"         TEXT,
  "target_nilai"      DECIMAL(10,2),
  "satuan"            "SatuanTarget",
  "due_date"          DATE,
  "status"            "StatusPenurunan" NOT NULL DEFAULT 'DITUGASKAN',
  "target_usulan"     DECIMAL(10,2),
  "assigned_by_id"    TEXT NOT NULL,
  "approved_by_id"    TEXT,
  "approved_at"       TIMESTAMP(3),
  "created_at"        TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at"        TIMESTAMP(3) NOT NULL,
  "deleted_at"        TIMESTAMP(3),

  CONSTRAINT "penugasan_target_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "penugasan_target_sumber_tim_id_deleted_at_idx" ON "penugasan_target"("sumber_tim_id", "deleted_at");
CREATE INDEX "penugasan_target_target_tim_id_deleted_at_idx" ON "penugasan_target"("target_tim_id", "deleted_at");
CREATE INDEX "penugasan_target_status_deleted_at_idx" ON "penugasan_target"("status", "deleted_at");

ALTER TABLE "penugasan_target"
  ADD CONSTRAINT "penugasan_target_sumber_tim_id_fkey"
    FOREIGN KEY ("sumber_tim_id") REFERENCES "tim"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "penugasan_target_target_tim_id_fkey"
    FOREIGN KEY ("target_tim_id") REFERENCES "tim"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "penugasan_target_iku_id_fkey"
    FOREIGN KEY ("iku_id") REFERENCES "iku"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "penugasan_target_rk_ketua_sumber_id_fkey"
    FOREIGN KEY ("rk_ketua_sumber_id") REFERENCES "rk_ketua"("id") ON DELETE SET NULL ON UPDATE CASCADE;
