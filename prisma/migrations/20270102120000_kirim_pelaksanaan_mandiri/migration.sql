-- Spec #223 tahap 2: Kirim Pelaksanaan tanpa bergantung pada ketua.
-- Resi kini dikunci per aktivitas, pegawai, dan triwulan; sebelumnya per tanggal segmen tanpa pemilik.

-- DropIndex
DROP INDEX "kipapp_pelaksanaan_receipt_aktivitas_id_segment_start_segme_idx";
DROP INDEX "kipapp_pelaksanaan_receipt_aktivitas_segment_active_key";

-- AlterTable
ALTER TABLE "kipapp_pelaksanaan_receipt"
    ADD COLUMN "pegawai_id" TEXT,
    ADD COLUMN "tahun" INTEGER,
    ADD COLUMN "triwulan" INTEGER,
    ADD COLUMN "rk_skp_id" TEXT,
    ADD COLUMN "perlu_dicek" BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN "dikirim_dinilai" BOOLEAN NOT NULL DEFAULT false;

-- Resi lama tidak mencatat pengirim dan berasal dari kontrak KIPAPP yang keliru, jadi diarsipkan (bukan dihapus).
UPDATE "kipapp_pelaksanaan_receipt" SET "deleted_at" = CURRENT_TIMESTAMP WHERE "deleted_at" IS NULL;

ALTER TABLE "kipapp_pelaksanaan_receipt"
    ADD CONSTRAINT "kipapp_pelaksanaan_receipt_active_owner_check"
    CHECK ("deleted_at" IS NOT NULL OR num_nonnulls("pegawai_id", "tahun", "triwulan", "rk_skp_id") = 4);

ALTER TABLE "rk_skp"
    ADD COLUMN "jumlah_bukti_dukung" INTEGER,
    ADD COLUMN "rk_anggota_id" TEXT;

-- CreateTable
CREATE TABLE "aktivitas_rk_skp" (
    "id" TEXT NOT NULL,
    "aktivitas_id" TEXT NOT NULL,
    "rk_skp_id" TEXT NOT NULL,
    "tahun" INTEGER NOT NULL,
    "triwulan" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "aktivitas_rk_skp_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "aktivitas_isian_kirim" (
    "id" TEXT NOT NULL,
    "aktivitas_id" TEXT NOT NULL,
    "pegawai_id" TEXT NOT NULL,
    "siap_kirim_at" TIMESTAMP(3),
    "capaian" TEXT,
    "progres" INTEGER NOT NULL DEFAULT 100,
    "masuk_capaian_skp" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "aktivitas_isian_kirim_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "aktivitas_isian_kirim_progres_check" CHECK ("progres" BETWEEN 0 AND 100)
);

-- CreateIndex
CREATE INDEX "kipapp_pelaksanaan_receipt_pegawai_id_deleted_at_idx" ON "kipapp_pelaksanaan_receipt"("pegawai_id", "deleted_at");
CREATE INDEX "kipapp_pelaksanaan_receipt_rk_skp_id_idx" ON "kipapp_pelaksanaan_receipt"("rk_skp_id");
CREATE INDEX "aktivitas_rk_skp_aktivitas_id_deleted_at_idx" ON "aktivitas_rk_skp"("aktivitas_id", "deleted_at");
CREATE INDEX "aktivitas_rk_skp_rk_skp_id_idx" ON "aktivitas_rk_skp"("rk_skp_id");
CREATE INDEX "aktivitas_isian_kirim_pegawai_id_idx" ON "aktivitas_isian_kirim"("pegawai_id");
CREATE UNIQUE INDEX "aktivitas_isian_kirim_aktivitas_id_pegawai_id_key" ON "aktivitas_isian_kirim"("aktivitas_id", "pegawai_id");
CREATE INDEX "rk_skp_rk_anggota_id_idx" ON "rk_skp"("rk_anggota_id");
CREATE UNIQUE INDEX "rk_skp_skp_pegawai_id_rk_anggota_id_key" ON "rk_skp"("skp_pegawai_id", "rk_anggota_id");

-- Keunikan baris aktif memakai partial unique index karena PostgreSQL menganggap NULL berbeda.
CREATE UNIQUE INDEX "kipapp_receipt_aktivitas_pegawai_triwulan_active_key"
    ON "kipapp_pelaksanaan_receipt"("aktivitas_id", "pegawai_id", "tahun", "triwulan")
    WHERE "deleted_at" IS NULL;
CREATE UNIQUE INDEX "aktivitas_rk_skp_triwulan_active_key"
    ON "aktivitas_rk_skp"("aktivitas_id", "tahun", "triwulan")
    WHERE "deleted_at" IS NULL;

-- AddForeignKey
ALTER TABLE "kipapp_pelaksanaan_receipt" ADD CONSTRAINT "kipapp_pelaksanaan_receipt_pegawai_id_fkey" FOREIGN KEY ("pegawai_id") REFERENCES "pegawai"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "kipapp_pelaksanaan_receipt" ADD CONSTRAINT "kipapp_pelaksanaan_receipt_rk_skp_id_fkey" FOREIGN KEY ("rk_skp_id") REFERENCES "rk_skp"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "aktivitas_rk_skp" ADD CONSTRAINT "aktivitas_rk_skp_aktivitas_id_fkey" FOREIGN KEY ("aktivitas_id") REFERENCES "aktivitas"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "aktivitas_rk_skp" ADD CONSTRAINT "aktivitas_rk_skp_rk_skp_id_fkey" FOREIGN KEY ("rk_skp_id") REFERENCES "rk_skp"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "aktivitas_isian_kirim" ADD CONSTRAINT "aktivitas_isian_kirim_aktivitas_id_fkey" FOREIGN KEY ("aktivitas_id") REFERENCES "aktivitas"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "aktivitas_isian_kirim" ADD CONSTRAINT "aktivitas_isian_kirim_pegawai_id_fkey" FOREIGN KEY ("pegawai_id") REFERENCES "pegawai"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "rk_skp" ADD CONSTRAINT "rk_skp_rk_anggota_id_fkey" FOREIGN KEY ("rk_anggota_id") REFERENCES "rk_anggota"("id") ON DELETE SET NULL ON UPDATE CASCADE;
