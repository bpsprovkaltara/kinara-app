-- CreateEnum
CREATE TYPE "RentangNilaiAktivitas" AS ENUM (
    'NILAI_95_100',
    'NILAI_90_95',
    'NILAI_85_90',
    'NILAI_80_85',
    'NILAI_75_80',
    'NILAI_70_75'
);

-- AlterTable
ALTER TABLE "aktivitas"
ADD COLUMN "rentang_nilai" "RentangNilaiAktivitas",
ADD COLUMN "dinilai_by_id" TEXT,
ADD COLUMN "dinilai_at" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "aktivitas_rentang_nilai_idx" ON "aktivitas"("rentang_nilai");

-- CreateIndex
CREATE INDEX "aktivitas_dinilai_by_id_idx" ON "aktivitas"("dinilai_by_id");

-- AddForeignKey
ALTER TABLE "aktivitas"
ADD CONSTRAINT "aktivitas_dinilai_by_id_fkey"
FOREIGN KEY ("dinilai_by_id") REFERENCES "pegawai"("id")
ON DELETE SET NULL ON UPDATE CASCADE;
