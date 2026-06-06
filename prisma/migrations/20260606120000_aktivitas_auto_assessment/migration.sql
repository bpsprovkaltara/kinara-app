-- AlterEnum: tambah nilai REVIEWED ke StatusAktivitas
ALTER TYPE "StatusAktivitas" ADD VALUE 'REVIEWED';

-- AlterTable: tambah tiga kolom baru ke aktivitas
ALTER TABLE "aktivitas"
ADD COLUMN "submitted_for_review_at" TIMESTAMP(3),
ADD COLUMN "reviewed_by_ketua_at"   TIMESTAMP(3),
ADD COLUMN "auto_assessed_at"       TIMESTAMP(3);

-- CreateIndex: indeks untuk auto_assessed_at agar query recovery cron lebih cepat
CREATE INDEX "aktivitas_auto_assessed_at_idx" ON "aktivitas"("auto_assessed_at");
