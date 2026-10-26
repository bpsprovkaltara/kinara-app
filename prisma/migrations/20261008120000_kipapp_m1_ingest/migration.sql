-- M1 KIPAPP ingest (spec §4.3–§4.4).
-- anggotaid adalah referensi keanggotaan proyek: beberapa RK aktif boleh memakai nilai yang sama.
-- Sengaja index biasa, bukan partial unique.
DROP INDEX IF EXISTS "anggota_rk_anggota_kipapp_anggota_id_key";
CREATE INDEX "anggota_rk_anggota_kipapp_anggota_id_idx" ON "anggota_rk_anggota"("kipapp_anggota_id");

-- Lease + fencing pemrosesan raw payload (pola sama dengan menara_sync_state).
ALTER TABLE "kipapp_raw_payload" ADD COLUMN "lease_token" TEXT,
ADD COLUMN "lease_expires_at" TIMESTAMP(3);

CREATE INDEX "kipapp_raw_payload_scope_payload_hash_idx" ON "kipapp_raw_payload"("scope", "payload_hash");
