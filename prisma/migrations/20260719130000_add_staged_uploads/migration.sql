CREATE TABLE "staged_uploads" (
  "id" TEXT NOT NULL,
  "pegawai_id" TEXT NOT NULL,
  "stored_path" VARCHAR(500) NOT NULL,
  "original_file_name" VARCHAR(255) NOT NULL,
  "mime_type" VARCHAR(100) NOT NULL,
  "size_bytes" BIGINT NOT NULL,
  "claimed_at" TIMESTAMP(3),
  "lampiran_id" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "staged_uploads_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "staged_uploads_pegawai_id_fkey" FOREIGN KEY ("pegawai_id") REFERENCES "pegawai"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "staged_uploads_lampiran_id_fkey" FOREIGN KEY ("lampiran_id") REFERENCES "aktivitas_lampiran"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "staged_uploads_stored_path_key" ON "staged_uploads"("stored_path");
CREATE UNIQUE INDEX "staged_uploads_lampiran_id_key" ON "staged_uploads"("lampiran_id");
CREATE INDEX "staged_uploads_pegawai_id_claimed_at_idx" ON "staged_uploads"("pegawai_id", "claimed_at");
CREATE INDEX "staged_uploads_claimed_at_created_at_idx" ON "staged_uploads"("claimed_at", "created_at");
