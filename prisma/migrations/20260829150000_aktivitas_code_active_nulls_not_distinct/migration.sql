-- Aktivitas dengan kegiatan_id NULL sebelumnya tidak saling konflik pada
-- partial unique index (NULL bersifat distinct di PostgreSQL), sehingga dua
-- create bersamaan dapat menghasilkan kode aktif duplikat TANPA P2002 —
-- retry race generateNextCode tidak pernah terpicu. Recreate index dengan
-- NULLS NOT DISTINCT (PostgreSQL 15+) agar keunikan kode aktif juga
-- dijaga untuk aktivitas tanpa kegiatan.
--
-- Bila CREATE UNIQUE INDEX gagal: terdapat data aktif duplikat — dedup
-- terlebih dahulu sebelum deploy.

DROP INDEX IF EXISTS "aktivitas_rk_kegiatan_code_active_key";
CREATE UNIQUE INDEX "aktivitas_rk_kegiatan_code_active_key"
  ON "aktivitas" ("rk_anggota_id", "kegiatan_id", "code") NULLS NOT DISTINCT
  WHERE "deleted_at" IS NULL;
