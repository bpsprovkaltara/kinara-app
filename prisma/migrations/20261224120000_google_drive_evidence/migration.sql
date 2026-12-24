-- Unggah bukti dukung ke Google Drive milik pegawai (scope drive.file).
-- Koneksi Drive terpisah dari akun login Auth.js; token disimpan terenkripsi.

CREATE TYPE "GoogleDriveConnectionStatus" AS ENUM ('ACTIVE', 'ERROR');

CREATE TYPE "LampiranStorage" AS ENUM ('LOCAL', 'LINK', 'GDRIVE');

ALTER TABLE "aktivitas_lampiran"
    ADD COLUMN "storage" "LampiranStorage" NOT NULL DEFAULT 'LINK',
    ADD COLUMN "drive_file_id" VARCHAR(200),
    ADD COLUMN "drive_owner_pegawai_id" TEXT;

-- Backfill: lampiran lama berbasis berkas lokal ditandai LOCAL; sisanya tautan (default LINK).
UPDATE "aktivitas_lampiran" SET "storage" = 'LOCAL' WHERE "file_path" IS NOT NULL;

CREATE TABLE "google_drive_connection" (
    "id" TEXT NOT NULL,
    "pegawai_id" TEXT NOT NULL,
    "google_sub" VARCHAR(255) NOT NULL,
    "google_email" VARCHAR(320),
    "refresh_token_encrypted" TEXT,
    "scope" VARCHAR(1000) NOT NULL,
    "root_folder_id" VARCHAR(200),
    "status" "GoogleDriveConnectionStatus" NOT NULL DEFAULT 'ACTIVE',
    "last_error_code" VARCHAR(100),
    "connected_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revoked_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "google_drive_connection_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "google_drive_connection_pegawai_id_deleted_at_idx"
    ON "google_drive_connection"("pegawai_id", "deleted_at");

-- Satu koneksi aktif per pegawai; partial unique karena NULL deleted_at dianggap berbeda pada UNIQUE biasa.
CREATE UNIQUE INDEX "google_drive_connection_pegawai_active_key"
    ON "google_drive_connection"("pegawai_id")
    WHERE "deleted_at" IS NULL;

ALTER TABLE "google_drive_connection"
    ADD CONSTRAINT "google_drive_connection_pegawai_id_fkey"
    FOREIGN KEY ("pegawai_id") REFERENCES "pegawai"("id") ON DELETE CASCADE ON UPDATE CASCADE;
