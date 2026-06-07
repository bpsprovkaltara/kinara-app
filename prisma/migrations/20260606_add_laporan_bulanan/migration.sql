-- Migration: add_laporan_bulanan
-- CreateEnum
CREATE TYPE "LaporanScope" AS ENUM ('TIM', 'PEGAWAI');

-- CreateEnum
CREATE TYPE "LaporanStatus" AS ENUM ('DRAFT', 'FINAL');

-- CreateTable
CREATE TABLE "laporan_bulanan" (
    "id" TEXT NOT NULL,
    "periode_kinerja_id" TEXT,
    "siklus_penugasan_id" TEXT,
    "scope" "LaporanScope" NOT NULL,
    "tim_id" TEXT,
    "pegawai_id" TEXT,
    "tahun" INTEGER NOT NULL,
    "bulan" INTEGER NOT NULL,
    "judul" VARCHAR(255) NOT NULL,
    "status" "LaporanStatus" NOT NULL DEFAULT 'FINAL',
    "total_aktivitas" INTEGER NOT NULL DEFAULT 0,
    "aktivitas_selesai" INTEGER NOT NULL DEFAULT 0,
    "persen_penyelesaian" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "total_proyek" INTEGER NOT NULL DEFAULT 0,
    "snapshot" JSONB NOT NULL,
    "generated_by_id" TEXT,
    "generated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sort_order" DOUBLE PRECISION NOT NULL DEFAULT 65535,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "laporan_bulanan_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "laporan_bulanan_tahun_bulan_deleted_at_idx" ON "laporan_bulanan"("tahun", "bulan", "deleted_at");

-- CreateIndex
CREATE INDEX "laporan_bulanan_tim_id_deleted_at_idx" ON "laporan_bulanan"("tim_id", "deleted_at");

-- CreateIndex
CREATE INDEX "laporan_bulanan_pegawai_id_deleted_at_idx" ON "laporan_bulanan"("pegawai_id", "deleted_at");

-- CreateIndex
CREATE UNIQUE INDEX "laporan_bulanan_scope_tim_id_pegawai_id_tahun_bulan_deleted_at_key" ON "laporan_bulanan"("scope", "tim_id", "pegawai_id", "tahun", "bulan", "deleted_at");

-- AddForeignKey
ALTER TABLE "laporan_bulanan" ADD CONSTRAINT "laporan_bulanan_periode_kinerja_id_fkey" FOREIGN KEY ("periode_kinerja_id") REFERENCES "periode_kinerja"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "laporan_bulanan" ADD CONSTRAINT "laporan_bulanan_tim_id_fkey" FOREIGN KEY ("tim_id") REFERENCES "tim"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "laporan_bulanan" ADD CONSTRAINT "laporan_bulanan_pegawai_id_fkey" FOREIGN KEY ("pegawai_id") REFERENCES "pegawai"("id") ON DELETE SET NULL ON UPDATE CASCADE;
