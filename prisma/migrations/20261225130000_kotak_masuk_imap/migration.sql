-- Kotak Masuk: koneksi IMAP (hanya baca) ke kotak surat kantor per pegawai.
-- Kata sandi disimpan terenkripsi; isi surel tidak disimpan di Kinara.

CREATE TYPE "MailInboxConnectionStatus" AS ENUM ('ACTIVE', 'ERROR');

CREATE TABLE "mail_inbox_connection" (
    "id" TEXT NOT NULL,
    "pegawai_id" TEXT NOT NULL,
    "username" VARCHAR(320) NOT NULL,
    "password_encrypted" TEXT,
    "status" "MailInboxConnectionStatus" NOT NULL DEFAULT 'ACTIVE',
    "last_error_code" VARCHAR(100),
    "connected_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revoked_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "mail_inbox_connection_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "mail_inbox_connection_pegawai_id_deleted_at_idx"
    ON "mail_inbox_connection"("pegawai_id", "deleted_at");

-- Satu koneksi aktif per pegawai; partial unique karena NULL deleted_at dianggap berbeda pada UNIQUE biasa.
CREATE UNIQUE INDEX "mail_inbox_connection_pegawai_active_key"
    ON "mail_inbox_connection"("pegawai_id")
    WHERE "deleted_at" IS NULL;

ALTER TABLE "mail_inbox_connection"
    ADD CONSTRAINT "mail_inbox_connection_pegawai_id_fkey"
    FOREIGN KEY ("pegawai_id") REFERENCES "pegawai"("id") ON DELETE CASCADE ON UPDATE CASCADE;
