-- Spec #143 (Ticket #147): Resi pengiriman Pelaksanaan ke KIPAPP per segmen tanggal kalender.
-- Identitas triwulan KIPAPP tidak disimpan di Kinara (ADR 0008).

CREATE TABLE "kipapp_pelaksanaan_receipt" (
    "id" TEXT NOT NULL,
    "aktivitas_id" TEXT NOT NULL,
    "segment_start" DATE NOT NULL,
    "segment_end" DATE NOT NULL,
    "external_id" VARCHAR(100),
    "payload_hash" VARCHAR(64) NOT NULL,
    "sent_at" TIMESTAMP(3),
    "last_error" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "kipapp_pelaksanaan_receipt_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "kipapp_pelaksanaan_receipt_aktivitas_id_segment_start_segme_idx"
    ON "kipapp_pelaksanaan_receipt"("aktivitas_id", "segment_start", "segment_end", "deleted_at");

CREATE INDEX "kipapp_pelaksanaan_receipt_aktivitas_id_deleted_at_idx"
    ON "kipapp_pelaksanaan_receipt"("aktivitas_id", "deleted_at");

-- Keunikan baris aktif per (aktivitas_id, segment_start, segment_end) memakai partial unique index
-- karena PostgreSQL memperlakukan NULL sebagai nilai berbeda pada UNIQUE biasa.
CREATE UNIQUE INDEX "kipapp_pelaksanaan_receipt_aktivitas_segment_active_key"
    ON "kipapp_pelaksanaan_receipt"("aktivitas_id", "segment_start", "segment_end")
    WHERE "deleted_at" IS NULL;

ALTER TABLE "kipapp_pelaksanaan_receipt"
    ADD CONSTRAINT "kipapp_pelaksanaan_receipt_aktivitas_id_fkey"
    FOREIGN KEY ("aktivitas_id") REFERENCES "aktivitas"("id") ON DELETE CASCADE ON UPDATE CASCADE;
