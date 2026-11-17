-- Migration: anggota_tim_status_lapangan (issue #54)
-- Status lapangan keanggotaan tim: tambah nilai TIDAK_AKTIF ke enum
-- StatusKeanggotaanTim, dan kolom audit siapa + kapan terakhir mengubah
-- status/catatan. PostgreSQL 16 mengizinkan ALTER TYPE ... ADD VALUE di
-- dalam transaksi (sejak PG12), jadi migration ini aman sebagai satu batch.
--
-- TIDAK_AKTIF murni catatan lapangan — tidak mengubah hak akses data tim
-- (canReadTim tetap memakai deleted_at saja, lihat access-tim-policy.ts).

-- 1. Nilai enum baru.
ALTER TYPE "StatusKeanggotaanTim" ADD VALUE 'TIDAK_AKTIF';

-- 2. Kolom audit siapa & kapan terakhir mengubah status/catatan. Nullable:
-- baris lama dan baris yang belum pernah diubah statusnya tidak punya nilai.
ALTER TABLE "anggota_tim" ADD COLUMN "status_diubah_oleh_id" TEXT;
ALTER TABLE "anggota_tim" ADD COLUMN "status_diubah_pada" TIMESTAMP(3);

-- 3. FK ke pegawai, SET NULL saat pegawai aktor dihapus (sama dengan pola FK
-- aktor opsional lain: aktivitas.approved_by_id, siklus_penugasan.released_by_id).
ALTER TABLE "anggota_tim"
  ADD CONSTRAINT "anggota_tim_status_diubah_oleh_id_fkey"
  FOREIGN KEY ("status_diubah_oleh_id") REFERENCES "pegawai"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "anggota_tim_status_diubah_oleh_id_idx" ON "anggota_tim"("status_diubah_oleh_id");
