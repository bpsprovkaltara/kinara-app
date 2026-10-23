-- M2 Aktivitas ringan: aktivitas boleh belum tertaut ke RK Anggota.
-- Tidak ada migrasi data: seluruh baris lama sudah punya rk_anggota_id.

-- Kolom pemilik untuk aktivitas belum tertaut.
ALTER TABLE "aktivitas" ADD COLUMN "pegawai_id" TEXT;

-- rk_anggota_id menjadi opsional.
ALTER TABLE "aktivitas" ALTER COLUMN "rk_anggota_id" DROP NOT NULL;

-- Cascade → Restrict: hard delete RK tidak boleh lagi menghapus aktivitas.
ALTER TABLE "aktivitas" DROP CONSTRAINT "aktivitas_rk_anggota_id_fkey";
ALTER TABLE "aktivitas" ADD CONSTRAINT "aktivitas_rk_anggota_id_fkey"
  FOREIGN KEY ("rk_anggota_id") REFERENCES "rk_anggota"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "aktivitas" ADD CONSTRAINT "aktivitas_pegawai_id_fkey"
  FOREIGN KEY ("pegawai_id") REFERENCES "pegawai"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE INDEX "aktivitas_pegawai_id_deleted_at_idx" ON "aktivitas"("pegawai_id", "deleted_at");

-- Invariant aktivitas belum tertaut (catatan draf).
ALTER TABLE "aktivitas" ADD CONSTRAINT "aktivitas_owner_required_chk"
  CHECK ("rk_anggota_id" IS NOT NULL OR "pegawai_id" IS NOT NULL);
ALTER TABLE "aktivitas" ADD CONSTRAINT "aktivitas_unlinked_no_kegiatan_chk"
  CHECK ("rk_anggota_id" IS NOT NULL OR "kegiatan_id" IS NULL);
ALTER TABLE "aktivitas" ADD CONSTRAINT "aktivitas_unlinked_no_siklus_chk"
  CHECK ("rk_anggota_id" IS NOT NULL OR "siklus_id" IS NULL);

-- Kode aktivitas belum tertaut unik per pemilik untuk baris aktif.
-- Partial unique existing (rk_anggota_id, kegiatan_id, code) tidak berubah.
CREATE UNIQUE INDEX "aktivitas_pegawai_code_unlinked_active_key"
  ON "aktivitas" ("pegawai_id", "code")
  WHERE "rk_anggota_id" IS NULL AND "deleted_at" IS NULL;
