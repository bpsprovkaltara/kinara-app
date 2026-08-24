CREATE TYPE "MenaraSyncStatus" AS ENUM ('IDLE', 'RUNNING', 'SUCCEEDED', 'FAILED');

ALTER TABLE "pegawai"
  ADD COLUMN "menara_pegawai_id" TEXT,
  ADD COLUMN "menara_updated_at" TIMESTAMP(3);
ALTER TABLE "unit_kerja" ADD COLUMN "menara_unit_kerja_id" TEXT;

CREATE UNIQUE INDEX "pegawai_menara_pegawai_id_key" ON "pegawai"("menara_pegawai_id");
CREATE UNIQUE INDEX "unit_kerja_menara_unit_kerja_id_key" ON "unit_kerja"("menara_unit_kerja_id");

CREATE TABLE "menara_sync_state" (
  "id" TEXT NOT NULL DEFAULT 'menara', "cursor" BIGINT, "status" "MenaraSyncStatus" NOT NULL DEFAULT 'IDLE',
  "mode" TEXT, "lease_token" TEXT, "lease_expires_at" TIMESTAMP(3), "last_attempt_at" TIMESTAMP(3),
  "last_success_at" TIMESTAMP(3), "last_failure_at" TIMESTAMP(3), "last_error" TEXT, "summary" JSONB,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "menara_sync_state_pkey" PRIMARY KEY ("id")
);
