-- Spec #223 tahap 1: salinan SKP triwulan, RK, dan IKI milik pegawai sendiri (Sinkron SKP).
-- Tabel baru saja; tidak ada data lama yang berubah dan tidak ada relasi ke tim, proyek, atau RK tim.
-- Unique tanpa syarat deleted_at: sinkron memulihkan baris arsip, jadi tidak pernah ada dua baris per ID KIPAPP.

-- CreateEnum
CREATE TYPE "JenisRkSkp" AS ENUM ('UTAMA', 'TAMBAHAN');

-- CreateTable
CREATE TABLE "skp_pegawai" (
    "id" TEXT NOT NULL,
    "pegawai_id" TEXT NOT NULL,
    "kipapp_skp_id" VARCHAR(100) NOT NULL,
    "tahun" INTEGER NOT NULL,
    "triwulan" INTEGER NOT NULL,
    "status" VARCHAR(100) NOT NULL,
    "synced_at" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "skp_pegawai_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rk_skp" (
    "id" TEXT NOT NULL,
    "skp_pegawai_id" TEXT NOT NULL,
    "kipapp_rk_id" VARCHAR(100) NOT NULL,
    "jenis" "JenisRkSkp" NOT NULL,
    "nama" TEXT NOT NULL,
    "rk_atasan" TEXT,
    "kipapp_tim_id" VARCHAR(100),
    "nama_tim" TEXT,
    "jumlah_capaian" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "rk_skp_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "iki_skp" (
    "id" TEXT NOT NULL,
    "rk_skp_id" TEXT NOT NULL,
    "kipapp_iki_id" VARCHAR(100) NOT NULL,
    "teks" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "iki_skp_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "skp_pegawai_pegawai_id_tahun_deleted_at_idx" ON "skp_pegawai"("pegawai_id", "tahun", "deleted_at");

-- CreateIndex
CREATE UNIQUE INDEX "skp_pegawai_pegawai_id_kipapp_skp_id_key" ON "skp_pegawai"("pegawai_id", "kipapp_skp_id");

-- CreateIndex
CREATE UNIQUE INDEX "rk_skp_skp_pegawai_id_kipapp_rk_id_key" ON "rk_skp"("skp_pegawai_id", "kipapp_rk_id");

-- CreateIndex
CREATE UNIQUE INDEX "iki_skp_rk_skp_id_kipapp_iki_id_key" ON "iki_skp"("rk_skp_id", "kipapp_iki_id");

-- AddForeignKey
ALTER TABLE "skp_pegawai" ADD CONSTRAINT "skp_pegawai_pegawai_id_fkey" FOREIGN KEY ("pegawai_id") REFERENCES "pegawai"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rk_skp" ADD CONSTRAINT "rk_skp_skp_pegawai_id_fkey" FOREIGN KEY ("skp_pegawai_id") REFERENCES "skp_pegawai"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "iki_skp" ADD CONSTRAINT "iki_skp_rk_skp_id_fkey" FOREIGN KEY ("rk_skp_id") REFERENCES "rk_skp"("id") ON DELETE CASCADE ON UPDATE CASCADE;
