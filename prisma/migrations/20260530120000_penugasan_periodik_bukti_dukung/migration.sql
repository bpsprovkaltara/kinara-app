-- CreateEnum
CREATE TYPE "JenisSiklus" AS ENUM ('MINGGUAN', 'BULANAN');
CREATE TYPE "StatusSiklus" AS ENUM ('DRAFT', 'DIRILIS', 'BERJALAN', 'DITUTUP');
CREATE TYPE "OriginAktivitas" AS ENUM ('TOP_DOWN', 'BOTTOM_UP');
CREATE TYPE "ApprovalStatus" AS ENUM ('USULAN', 'DISETUJUI', 'DITOLAK');
CREATE TYPE "TipePeriode" AS ENUM ('PERIODIK', 'LINTAS_PERIODE');
CREATE TYPE "StatusLampiran" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- AlterEnum StatusAktivitas
ALTER TYPE "StatusAktivitas" ADD VALUE IF NOT EXISTS 'REVIEW';
ALTER TYPE "StatusAktivitas" ADD VALUE IF NOT EXISTS 'REVISI';

-- CreateTable kategori_pekerjaan
CREATE TABLE "kategori_pekerjaan" (
    "id" TEXT NOT NULL,
    "kode" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "deskripsi" TEXT,
    "default_jenis_bukti" "JenisBahan" NOT NULL,
    "wajib_file" BOOLEAN NOT NULL DEFAULT true,
    "wajib_link" BOOLEAN NOT NULL DEFAULT false,
    "min_lampiran" INTEGER NOT NULL DEFAULT 1,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    CONSTRAINT "kategori_pekerjaan_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "kategori_pekerjaan_kode_deleted_at_key" ON "kategori_pekerjaan"("kode", "deleted_at");

-- CreateTable siklus_penugasan
CREATE TABLE "siklus_penugasan" (
    "id" TEXT NOT NULL,
    "tim_id" TEXT NOT NULL,
    "periode_kinerja_id" TEXT,
    "jenis" "JenisSiklus" NOT NULL,
    "start_date" DATE NOT NULL,
    "end_date" DATE NOT NULL,
    "status" "StatusSiklus" NOT NULL DEFAULT 'DRAFT',
    "release_deadline" TIMESTAMP(3),
    "released_at" TIMESTAMP(3),
    "released_by_id" TEXT,
    "catatan_penutupan" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    CONSTRAINT "siklus_penugasan_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "siklus_penugasan_tim_id_jenis_start_date_deleted_at_key" ON "siklus_penugasan"("tim_id", "jenis", "start_date", "deleted_at");
CREATE INDEX "siklus_penugasan_tim_id_status_idx" ON "siklus_penugasan"("tim_id", "status");

ALTER TABLE "siklus_penugasan" ADD CONSTRAINT "siklus_penugasan_tim_id_fkey" FOREIGN KEY ("tim_id") REFERENCES "tim"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "siklus_penugasan" ADD CONSTRAINT "siklus_penugasan_periode_kinerja_id_fkey" FOREIGN KEY ("periode_kinerja_id") REFERENCES "periode_kinerja"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "siklus_penugasan" ADD CONSTRAINT "siklus_penugasan_released_by_id_fkey" FOREIGN KEY ("released_by_id") REFERENCES "pegawai"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AlterTable aktivitas
ALTER TABLE "aktivitas" ADD COLUMN "siklus_id" TEXT;
ALTER TABLE "aktivitas" ADD COLUMN "kategori_pekerjaan_id" TEXT;
ALTER TABLE "aktivitas" ADD COLUMN "origin" "OriginAktivitas" NOT NULL DEFAULT 'TOP_DOWN';
ALTER TABLE "aktivitas" ADD COLUMN "approval_status" "ApprovalStatus";
ALTER TABLE "aktivitas" ADD COLUMN "approved_by_id" TEXT;
ALTER TABLE "aktivitas" ADD COLUMN "approved_at" TIMESTAMP(3);
ALTER TABLE "aktivitas" ADD COLUMN "rejection_reason" TEXT;
ALTER TABLE "aktivitas" ADD COLUMN "tipe_periode" "TipePeriode" NOT NULL DEFAULT 'PERIODIK';
ALTER TABLE "aktivitas" ADD COLUMN "carry_over_from_id" TEXT;
ALTER TABLE "aktivitas" ADD COLUMN "carry_over_count" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "aktivitas" ADD COLUMN "original_due_date" DATE;

CREATE INDEX "aktivitas_siklus_id_idx" ON "aktivitas"("siklus_id");
CREATE INDEX "aktivitas_approval_status_idx" ON "aktivitas"("approval_status");

ALTER TABLE "aktivitas" ADD CONSTRAINT "aktivitas_siklus_id_fkey" FOREIGN KEY ("siklus_id") REFERENCES "siklus_penugasan"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "aktivitas" ADD CONSTRAINT "aktivitas_kategori_pekerjaan_id_fkey" FOREIGN KEY ("kategori_pekerjaan_id") REFERENCES "kategori_pekerjaan"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "aktivitas" ADD CONSTRAINT "aktivitas_approved_by_id_fkey" FOREIGN KEY ("approved_by_id") REFERENCES "pegawai"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "aktivitas" ADD CONSTRAINT "aktivitas_carry_over_from_id_fkey" FOREIGN KEY ("carry_over_from_id") REFERENCES "aktivitas"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- CreateTable aktivitas_lampiran
CREATE TABLE "aktivitas_lampiran" (
    "id" TEXT NOT NULL,
    "aktivitas_id" TEXT NOT NULL,
    "jenis" "JenisBahan" NOT NULL,
    "judul" TEXT NOT NULL,
    "url" VARCHAR(2000),
    "file_path" VARCHAR(500),
    "original_file_name" VARCHAR(255),
    "mime_type" TEXT,
    "size_bytes" BIGINT,
    "status" "StatusLampiran" NOT NULL DEFAULT 'PENDING',
    "catatan_revisi" TEXT,
    "verified_by_id" TEXT,
    "verified_at" TIMESTAMP(3),
    "uploaded_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    CONSTRAINT "aktivitas_lampiran_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "aktivitas_lampiran_aktivitas_id_status_idx" ON "aktivitas_lampiran"("aktivitas_id", "status");

ALTER TABLE "aktivitas_lampiran" ADD CONSTRAINT "aktivitas_lampiran_aktivitas_id_fkey" FOREIGN KEY ("aktivitas_id") REFERENCES "aktivitas"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "aktivitas_lampiran" ADD CONSTRAINT "aktivitas_lampiran_verified_by_id_fkey" FOREIGN KEY ("verified_by_id") REFERENCES "pegawai"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "aktivitas_lampiran" ADD CONSTRAINT "aktivitas_lampiran_uploaded_by_id_fkey" FOREIGN KEY ("uploaded_by_id") REFERENCES "pegawai"("id") ON DELETE SET NULL ON UPDATE CASCADE;
