-- DropIndex
DROP INDEX IF EXISTS "bahan_unit_kerja_id_jenis_deleted_at_idx";

-- AlterTable
ALTER TABLE "bahan" DROP COLUMN "jenis";

-- CreateIndex
CREATE INDEX "bahan_unit_kerja_id_deleted_at_idx" ON "bahan"("unit_kerja_id", "deleted_at");
CREATE INDEX "bahan_tags_gin_idx" ON "bahan" USING GIN ("tags");
