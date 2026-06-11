-- Migration: schema_drift_sync
-- Rekonsiliasi drift v1→v2 antara history migrasi commit dan schema.prisma.
-- Di-generate via 'prisma migrate diff --from-migrations --to-schema-datamodel'.
-- Membuang sisa legacy multi-tenant (organizations, organization_id, enum lama),
-- menambah kolom v2 (aktivitas bukti/target, bahan scope, dll), tabel tim_bahan & notifications.
-- Catatan: TIDAK menyertakan tabel notulen/template_kegiatan (fitur terpisah, di branch lain).

-- CreateEnum
CREATE TYPE "JenisAktivitas" AS ENUM ('LAPORAN', 'PRESENTASI', 'RAPAT_KOORDINASI', 'DOKUMEN_ADMINISTRASI', 'PENGAWASAN_LAPANGAN');

-- CreateEnum
CREATE TYPE "BahanScope" AS ENUM ('PERSONAL', 'UNIT');

-- DropForeignKey
ALTER TABLE "activity_logs" DROP CONSTRAINT "activity_logs_organization_id_fkey";

-- DropForeignKey
ALTER TABLE "iku" DROP CONSTRAINT "iku_organization_id_fkey";

-- DropForeignKey
ALTER TABLE "organization_members" DROP CONSTRAINT "organization_members_organization_id_fkey";

-- DropForeignKey
ALTER TABLE "organization_members" DROP CONSTRAINT "organization_members_user_id_fkey";

-- DropForeignKey
ALTER TABLE "organizations" DROP CONSTRAINT "organizations_created_by_id_fkey";

-- DropForeignKey
ALTER TABLE "pegawai" DROP CONSTRAINT "pegawai_atasan_id_fkey";

-- DropForeignKey
ALTER TABLE "pegawai" DROP CONSTRAINT "pegawai_organization_id_fkey";

-- DropForeignKey
ALTER TABLE "periode_kinerja" DROP CONSTRAINT "periode_kinerja_organization_id_fkey";

-- DropForeignKey
ALTER TABLE "tim" DROP CONSTRAINT "tim_organization_id_fkey";

-- DropForeignKey
ALTER TABLE "unit_kerja" DROP CONSTRAINT "unit_kerja_organization_id_fkey";

-- DropForeignKey
ALTER TABLE "unit_kerja" DROP CONSTRAINT "unit_kerja_parent_id_fkey";

-- DropIndex
DROP INDEX "activity_logs_organization_id_entity_type_entity_id_idx";

-- DropIndex
DROP INDEX "aktivitas_auto_assessed_at_idx";

-- DropIndex
DROP INDEX "aktivitas_code_trgm_idx";

-- DropIndex
DROP INDEX "aktivitas_name_trgm_idx";

-- DropIndex
DROP INDEX "pegawai_nama_lengkap_trgm_idx";

-- DropIndex
DROP INDEX "pegawai_nip_trgm_idx";

-- DropIndex
DROP INDEX "periode_kinerja_organization_id_year_deleted_at_key";

-- DropIndex
DROP INDEX "proyek_code_trgm_idx";

-- DropIndex
DROP INDEX "proyek_name_trgm_idx";

-- DropIndex
DROP INDEX "rk_anggota_code_trgm_idx";

-- DropIndex
DROP INDEX "rk_anggota_name_trgm_idx";

-- DropIndex
DROP INDEX "rk_ketua_code_trgm_idx";

-- DropIndex
DROP INDEX "rk_ketua_name_trgm_idx";

-- DropIndex
DROP INDEX "tim_name_trgm_idx";

-- DropIndex
DROP INDEX "unit_kerja_organization_id_code_deleted_at_key";

-- AlterTable
ALTER TABLE "activity_logs" DROP COLUMN "organization_id";

-- AlterTable
ALTER TABLE "aktivitas" ADD COLUMN     "bukti_file_path" VARCHAR(500),
ADD COLUMN     "bukti_url" VARCHAR(2000),
ADD COLUMN     "jenis_aktivitas" "JenisAktivitas",
ADD COLUMN     "jumlah_target" DECIMAL(10,2),
ADD COLUMN     "satuan_target" "SatuanTarget";

-- AlterTable
ALTER TABLE "bahan" ADD COLUMN     "favicon_url" VARCHAR(2000),
ADD COLUMN     "scope" "BahanScope" NOT NULL DEFAULT 'UNIT';

-- AlterTable
ALTER TABLE "iku" DROP COLUMN "organization_id",
ADD COLUMN     "tim_id" TEXT;

-- AlterTable
ALTER TABLE "pegawai" DROP COLUMN "organization_id",
ADD COLUMN     "email" TEXT NOT NULL,
ADD COLUMN     "nip_bps" TEXT,
ADD COLUMN     "nomor_hp" TEXT;

-- AlterTable
ALTER TABLE "periode_kinerja" DROP COLUMN "organization_id";

-- AlterTable
ALTER TABLE "siklus_penugasan" ADD COLUMN     "scheduled_release_at" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "tim" DROP COLUMN "organization_id";

-- AlterTable
ALTER TABLE "unit_kerja" DROP COLUMN "level",
DROP COLUMN "organization_id",
DROP COLUMN "parent_id",
ADD COLUMN     "address" TEXT,
ADD COLUMN     "email" TEXT,
ADD COLUMN     "logo" TEXT,
ADD COLUMN     "phone" TEXT,
ADD COLUMN     "slug" TEXT,
ADD COLUMN     "timezone" TEXT DEFAULT 'Asia/Jakarta';

-- DropTable
DROP TABLE "organization_members";

-- DropTable
DROP TABLE "organizations";

-- DropEnum
DROP TYPE "AspekTarget";

-- DropEnum
DROP TYPE "StatusTaskItem";

-- DropEnum
DROP TYPE "TargetAspekOwnerType";

-- CreateTable
CREATE TABLE "tim_bahan" (
    "id" TEXT NOT NULL,
    "tim_id" TEXT NOT NULL,
    "bahan_id" TEXT NOT NULL,
    "catatan" TEXT,
    "added_by_id" TEXT,
    "added_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tim_bahan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "is_read" BOOLEAN NOT NULL DEFAULT false,
    "link" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "tim_bahan_bahan_id_idx" ON "tim_bahan"("bahan_id");

-- CreateIndex
CREATE UNIQUE INDEX "tim_bahan_tim_id_bahan_id_key" ON "tim_bahan"("tim_id", "bahan_id");

-- CreateIndex
CREATE INDEX "notifications_user_id_idx" ON "notifications"("user_id");

-- CreateIndex
CREATE INDEX "notifications_user_id_is_read_created_at_idx" ON "notifications"("user_id", "is_read", "created_at");

-- CreateIndex
CREATE INDEX "activity_logs_entity_type_entity_id_idx" ON "activity_logs"("entity_type", "entity_id");

-- CreateIndex
CREATE UNIQUE INDEX "anggota_rk_anggota_rk_anggota_id_pegawai_id_deleted_at_key" ON "anggota_rk_anggota"("rk_anggota_id", "pegawai_id", "deleted_at");

-- CreateIndex
CREATE INDEX "iku_tim_id_deleted_at_idx" ON "iku"("tim_id", "deleted_at");

-- CreateIndex
CREATE UNIQUE INDEX "kegiatan_proyek_id_code_deleted_at_key" ON "kegiatan"("proyek_id", "code", "deleted_at");

-- CreateIndex
CREATE UNIQUE INDEX "pegawai_nip_bps_key" ON "pegawai"("nip_bps");

-- CreateIndex
CREATE UNIQUE INDEX "periode_kinerja_year_deleted_at_key" ON "periode_kinerja"("year", "deleted_at");

-- CreateIndex
CREATE UNIQUE INDEX "proyek_rk_ketua_id_code_deleted_at_key" ON "proyek"("rk_ketua_id", "code", "deleted_at");

-- CreateIndex
CREATE UNIQUE INDEX "unit_kerja_slug_key" ON "unit_kerja"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "unit_kerja_code_deleted_at_key" ON "unit_kerja"("code", "deleted_at");

-- AddForeignKey
ALTER TABLE "pegawai" ADD CONSTRAINT "pegawai_atasan_id_fkey" FOREIGN KEY ("atasan_id") REFERENCES "pegawai"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "iku" ADD CONSTRAINT "iku_tim_id_fkey" FOREIGN KEY ("tim_id") REFERENCES "tim"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "anggota_rk_anggota" ADD CONSTRAINT "anggota_rk_anggota_pegawai_id_fkey" FOREIGN KEY ("pegawai_id") REFERENCES "pegawai"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "anggota_rk_anggota" ADD CONSTRAINT "anggota_rk_anggota_rk_anggota_id_fkey" FOREIGN KEY ("rk_anggota_id") REFERENCES "rk_anggota"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kegiatan" ADD CONSTRAINT "kegiatan_proyek_id_fkey" FOREIGN KEY ("proyek_id") REFERENCES "proyek"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tim_bahan" ADD CONSTRAINT "tim_bahan_tim_id_fkey" FOREIGN KEY ("tim_id") REFERENCES "tim"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tim_bahan" ADD CONSTRAINT "tim_bahan_bahan_id_fkey" FOREIGN KEY ("bahan_id") REFERENCES "bahan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- RenameIndex
ALTER INDEX "bahan_tags_gin_idx" RENAME TO "bahan_tags_idx";

