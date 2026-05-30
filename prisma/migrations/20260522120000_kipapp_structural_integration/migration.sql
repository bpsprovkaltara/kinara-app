-- CreateEnum
CREATE TYPE "JenisWilayah" AS ENUM ('PROVINSI', 'KABUPATEN', 'KOTA');
CREATE TYPE "KategoriJabatan" AS ENUM ('STRUKTURAL', 'FUNGSIONAL_AHLI', 'FUNGSIONAL_TERAMPIL', 'PELAKSANA', 'PIMPINAN');
CREATE TYPE "JenisBahan" AS ENUM ('LINK', 'DOKUMEN', 'FOTO', 'VIDEO', 'LAINNYA');
CREATE TYPE "JenisSatker" AS ENUM ('PROVINSI', 'KABKOTA');

-- CreateTable wilayah
CREATE TABLE "wilayah" (
    "id" TEXT NOT NULL,
    "kipapp_wilayah_id" TEXT,
    "kode_bps" TEXT,
    "nama" TEXT NOT NULL,
    "jenis" "JenisWilayah" NOT NULL,
    "parent_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    CONSTRAINT "wilayah_pkey" PRIMARY KEY ("id")
);

-- CreateTable jabatan
CREATE TABLE "jabatan" (
    "id" TEXT NOT NULL,
    "kipapp_jabatan_id" TEXT,
    "nama" TEXT NOT NULL,
    "jenis_jabatan" "JenisJabatan" NOT NULL,
    "kategori" "KategoriJabatan",
    "rumpun" TEXT,
    "jenjang" TEXT,
    "kelas_jabatan" INTEGER,
    "eselon" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    CONSTRAINT "jabatan_pkey" PRIMARY KEY ("id")
);

-- CreateTable bahan
CREATE TABLE "bahan" (
    "id" TEXT NOT NULL,
    "unit_kerja_id" TEXT NOT NULL,
    "jenis" "JenisBahan" NOT NULL,
    "judul" TEXT NOT NULL,
    "deskripsi" TEXT,
    "url" VARCHAR(2000),
    "file_path" VARCHAR(500),
    "mime_type" TEXT,
    "size_bytes" BIGINT,
    "tags" TEXT[],
    "created_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    CONSTRAINT "bahan_pkey" PRIMARY KEY ("id")
);

-- CreateTable proyek_bahan, kegiatan_bahan, proyek_pic, kipapp tables
CREATE TABLE "proyek_bahan" (
    "id" TEXT NOT NULL,
    "proyek_id" TEXT NOT NULL,
    "bahan_id" TEXT NOT NULL,
    "catatan" TEXT,
    "added_by_id" TEXT,
    "added_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "proyek_bahan_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "kegiatan_bahan" (
    "id" TEXT NOT NULL,
    "kegiatan_id" TEXT NOT NULL,
    "bahan_id" TEXT NOT NULL,
    "catatan" TEXT,
    "added_by_id" TEXT,
    "added_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "kegiatan_bahan_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "proyek_pic" (
    "id" TEXT NOT NULL,
    "proyek_id" TEXT NOT NULL,
    "pegawai_id" TEXT NOT NULL,
    "is_primary" BOOLEAN NOT NULL DEFAULT false,
    "peran" TEXT,
    "catatan" TEXT,
    "added_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "proyek_pic_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "kipapp_import_batch" (
    "id" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "scope" TEXT NOT NULL,
    "started_at" TIMESTAMP(3) NOT NULL,
    "finished_at" TIMESTAMP(3),
    "status" TEXT NOT NULL,
    "raw_count" INTEGER NOT NULL DEFAULT 0,
    "inserted" INTEGER NOT NULL DEFAULT 0,
    "updated" INTEGER NOT NULL DEFAULT 0,
    "skipped" INTEGER NOT NULL DEFAULT 0,
    "failed" INTEGER NOT NULL DEFAULT 0,
    "error_message" TEXT,
    "error_details" JSONB,
    "created_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "kipapp_import_batch_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "kipapp_raw_payload" (
    "id" TEXT NOT NULL,
    "batch_id" TEXT NOT NULL,
    "scope" TEXT NOT NULL,
    "external_key" TEXT,
    "payload" JSONB NOT NULL,
    "payload_hash" TEXT NOT NULL,
    "received_at" TIMESTAMP(3) NOT NULL,
    "processed_at" TIMESTAMP(3),
    "process_status" TEXT,
    "error_message" TEXT,
    CONSTRAINT "kipapp_raw_payload_pkey" PRIMARY KEY ("id")
);

-- Alter existing tables: scoping + kipapp ids
ALTER TABLE "unit_kerja" ADD COLUMN "kipapp_unit_kerja_id" TEXT,
ADD COLUMN "kode_bps" TEXT,
ADD COLUMN "jenis_satker" "JenisSatker",
ADD COLUMN "wilayah_id" TEXT;

ALTER TABLE "pegawai" ADD COLUMN "kipapp_pegawai_id" TEXT,
ADD COLUMN "jabatan_id" TEXT,
ADD COLUMN "gelar_depan" TEXT,
ADD COLUMN "gelar_belakang" TEXT;

ALTER TABLE "periode_kinerja" ADD COLUMN "kipapp_periode_id" INTEGER;

ALTER TABLE "tim" ADD COLUMN "kipapp_tim_id" TEXT,
ADD COLUMN "kipapp_level" INTEGER,
ADD COLUMN "unit_kerja_id" TEXT,
ADD COLUMN "periode_id" TEXT;

ALTER TABLE "iku" ADD COLUMN "kipapp_rk_ketua_id" TEXT,
ADD COLUMN "unit_kerja_id" TEXT;

ALTER TABLE "rk_ketua" ADD COLUMN "kipapp_rk_ketua_id" TEXT;

ALTER TABLE "proyek" ADD COLUMN "kipapp_proyek_id" TEXT;

ALTER TABLE "anggota_rk_anggota" ADD COLUMN "kipapp_anggota_id" TEXT,
ADD COLUMN "kipapp_rk_id" TEXT;

ALTER TABLE "kegiatan" ADD COLUMN "lokasi" TEXT,
ADD COLUMN "output" TEXT,
ADD COLUMN "metode" TEXT,
ADD COLUMN "catatan" TEXT;

-- Aktivitas dual-path columns
ALTER TABLE "aktivitas" ADD COLUMN "rk_anggota_id" TEXT,
ADD COLUMN "kegiatan_id" TEXT;

-- Backfill aktivitas from kegiatan_rk_anggota
UPDATE "aktivitas" a
SET "rk_anggota_id" = kra."rk_anggota_id",
    "kegiatan_id" = kra."kegiatan_id"
FROM "kegiatan_rk_anggota" kra
WHERE a."kegiatan_rk_anggota_id" = kra."id";

-- Backfill proyek_pic from proyek.pic_id
INSERT INTO "proyek_pic" ("id", "proyek_id", "pegawai_id", "is_primary", "created_at", "updated_at")
SELECT gen_random_uuid()::text, p."id", p."pic_id", true, NOW(), NOW()
FROM "proyek" p
WHERE p."deleted_at" IS NULL AND p."pic_id" IS NOT NULL
AND NOT EXISTS (
  SELECT 1 FROM "proyek_pic" pp WHERE pp."proyek_id" = p."id" AND pp."pegawai_id" = p."pic_id"
);

-- Drop legacy columns and table
ALTER TABLE "aktivitas" DROP CONSTRAINT IF EXISTS "aktivitas_kegiatan_rk_anggota_id_fkey";
DROP INDEX IF EXISTS "aktivitas_kegiatan_rk_anggota_id_code_deleted_at_key";
ALTER TABLE "aktivitas" DROP COLUMN "kegiatan_rk_anggota_id";
ALTER TABLE "aktivitas" ALTER COLUMN "rk_anggota_id" SET NOT NULL;

ALTER TABLE "proyek" DROP CONSTRAINT IF EXISTS "proyek_pic_id_fkey";
ALTER TABLE "proyek" DROP COLUMN "pic_id";

DROP TABLE IF EXISTS "kegiatan_rk_anggota";

-- Unique indexes
CREATE UNIQUE INDEX "wilayah_kipapp_wilayah_id_key" ON "wilayah"("kipapp_wilayah_id");
CREATE UNIQUE INDEX "wilayah_kode_bps_key" ON "wilayah"("kode_bps");
CREATE UNIQUE INDEX "jabatan_kipapp_jabatan_id_key" ON "jabatan"("kipapp_jabatan_id");
CREATE UNIQUE INDEX "unit_kerja_kipapp_unit_kerja_id_key" ON "unit_kerja"("kipapp_unit_kerja_id");
CREATE UNIQUE INDEX "pegawai_kipapp_pegawai_id_key" ON "pegawai"("kipapp_pegawai_id");
CREATE UNIQUE INDEX "periode_kinerja_kipapp_periode_id_key" ON "periode_kinerja"("kipapp_periode_id");
CREATE UNIQUE INDEX "tim_kipapp_tim_id_key" ON "tim"("kipapp_tim_id");
CREATE UNIQUE INDEX "iku_kipapp_rk_ketua_id_key" ON "iku"("kipapp_rk_ketua_id");
CREATE UNIQUE INDEX "rk_ketua_kipapp_rk_ketua_id_key" ON "rk_ketua"("kipapp_rk_ketua_id");
CREATE UNIQUE INDEX "proyek_kipapp_proyek_id_key" ON "proyek"("kipapp_proyek_id");
CREATE UNIQUE INDEX "anggota_rk_anggota_kipapp_anggota_id_key" ON "anggota_rk_anggota"("kipapp_anggota_id");
CREATE UNIQUE INDEX "anggota_rk_anggota_kipapp_rk_id_key" ON "anggota_rk_anggota"("kipapp_rk_id");
CREATE UNIQUE INDEX "aktivitas_rk_anggota_id_kegiatan_id_code_deleted_at_key" ON "aktivitas"("rk_anggota_id", "kegiatan_id", "code", "deleted_at");
CREATE UNIQUE INDEX "proyek_bahan_proyek_id_bahan_id_key" ON "proyek_bahan"("proyek_id", "bahan_id");
CREATE UNIQUE INDEX "kegiatan_bahan_kegiatan_id_bahan_id_key" ON "kegiatan_bahan"("kegiatan_id", "bahan_id");
CREATE UNIQUE INDEX "proyek_pic_proyek_id_pegawai_id_key" ON "proyek_pic"("proyek_id", "pegawai_id");
CREATE UNIQUE INDEX "proyek_pic_primary_unique" ON "proyek_pic"("proyek_id") WHERE "is_primary" = true;

-- Indexes
CREATE INDEX "wilayah_parent_id_idx" ON "wilayah"("parent_id");
CREATE INDEX "bahan_unit_kerja_id_jenis_deleted_at_idx" ON "bahan"("unit_kerja_id", "jenis", "deleted_at");
CREATE INDEX "proyek_bahan_bahan_id_idx" ON "proyek_bahan"("bahan_id");
CREATE INDEX "kegiatan_bahan_bahan_id_idx" ON "kegiatan_bahan"("bahan_id");
CREATE INDEX "proyek_pic_pegawai_id_idx" ON "proyek_pic"("pegawai_id");
CREATE INDEX "kipapp_raw_payload_scope_process_status_idx" ON "kipapp_raw_payload"("scope", "process_status");
CREATE INDEX "kipapp_raw_payload_external_key_idx" ON "kipapp_raw_payload"("external_key");
CREATE INDEX "kipapp_raw_payload_payload_hash_idx" ON "kipapp_raw_payload"("payload_hash");
CREATE INDEX "kipapp_import_batch_scope_started_at_idx" ON "kipapp_import_batch"("scope", "started_at");
CREATE INDEX "kipapp_import_batch_status_idx" ON "kipapp_import_batch"("status");
CREATE INDEX "aktivitas_rk_anggota_id_idx" ON "aktivitas"("rk_anggota_id");
CREATE INDEX "aktivitas_kegiatan_id_idx" ON "aktivitas"("kegiatan_id");

-- Foreign keys
ALTER TABLE "wilayah" ADD CONSTRAINT "wilayah_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "wilayah"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "unit_kerja" ADD CONSTRAINT "unit_kerja_wilayah_id_fkey" FOREIGN KEY ("wilayah_id") REFERENCES "wilayah"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "pegawai" ADD CONSTRAINT "pegawai_jabatan_id_fkey" FOREIGN KEY ("jabatan_id") REFERENCES "jabatan"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "tim" ADD CONSTRAINT "tim_unit_kerja_id_fkey" FOREIGN KEY ("unit_kerja_id") REFERENCES "unit_kerja"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "tim" ADD CONSTRAINT "tim_periode_id_fkey" FOREIGN KEY ("periode_id") REFERENCES "periode_kinerja"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "iku" ADD CONSTRAINT "iku_unit_kerja_id_fkey" FOREIGN KEY ("unit_kerja_id") REFERENCES "unit_kerja"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "bahan" ADD CONSTRAINT "bahan_unit_kerja_id_fkey" FOREIGN KEY ("unit_kerja_id") REFERENCES "unit_kerja"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "proyek_bahan" ADD CONSTRAINT "proyek_bahan_proyek_id_fkey" FOREIGN KEY ("proyek_id") REFERENCES "proyek"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "proyek_bahan" ADD CONSTRAINT "proyek_bahan_bahan_id_fkey" FOREIGN KEY ("bahan_id") REFERENCES "bahan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "kegiatan_bahan" ADD CONSTRAINT "kegiatan_bahan_kegiatan_id_fkey" FOREIGN KEY ("kegiatan_id") REFERENCES "kegiatan"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "kegiatan_bahan" ADD CONSTRAINT "kegiatan_bahan_bahan_id_fkey" FOREIGN KEY ("bahan_id") REFERENCES "bahan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "proyek_pic" ADD CONSTRAINT "proyek_pic_proyek_id_fkey" FOREIGN KEY ("proyek_id") REFERENCES "proyek"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "proyek_pic" ADD CONSTRAINT "proyek_pic_pegawai_id_fkey" FOREIGN KEY ("pegawai_id") REFERENCES "pegawai"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "kipapp_raw_payload" ADD CONSTRAINT "kipapp_raw_payload_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "kipapp_import_batch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "aktivitas" ADD CONSTRAINT "aktivitas_rk_anggota_id_fkey" FOREIGN KEY ("rk_anggota_id") REFERENCES "rk_anggota"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "aktivitas" ADD CONSTRAINT "aktivitas_kegiatan_id_fkey" FOREIGN KEY ("kegiatan_id") REFERENCES "kegiatan"("id") ON DELETE SET NULL ON UPDATE CASCADE;
