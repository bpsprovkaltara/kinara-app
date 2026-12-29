-- AlterTable
ALTER TABLE "menara_sync_state" ADD COLUMN     "conflicts" JSONB NOT NULL DEFAULT '[]';
