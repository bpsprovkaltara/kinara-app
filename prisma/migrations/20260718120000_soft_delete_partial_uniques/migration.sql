-- Soft-delete uniqueness: PostgreSQL treats NULL as distinct in unique indexes,
-- so @@unique([..., deletedAt]) never prevented duplicate *active* rows.
-- Replace with partial unique indexes WHERE deleted_at IS NULL.

-- unit_kerja
DROP INDEX IF EXISTS "unit_kerja_code_deleted_at_key";
DROP INDEX IF EXISTS "unit_kerja_organization_id_code_deleted_at_key";
CREATE UNIQUE INDEX "unit_kerja_code_active_key" ON "unit_kerja" ("code") WHERE "deleted_at" IS NULL;

-- periode_kinerja
DROP INDEX IF EXISTS "periode_kinerja_year_deleted_at_key";
DROP INDEX IF EXISTS "periode_kinerja_organization_id_year_deleted_at_key";
CREATE UNIQUE INDEX "periode_kinerja_year_active_key" ON "periode_kinerja" ("year") WHERE "deleted_at" IS NULL;

-- anggota_tim
DROP INDEX IF EXISTS "anggota_tim_tim_id_pegawai_id_deleted_at_key";
CREATE UNIQUE INDEX "anggota_tim_tim_id_pegawai_id_active_key"
  ON "anggota_tim" ("tim_id", "pegawai_id") WHERE "deleted_at" IS NULL;

-- iku
DROP INDEX IF EXISTS "iku_periode_id_code_deleted_at_key";
DROP INDEX IF EXISTS "iku_periode_id_unit_kerja_id_code_deleted_at_key";
CREATE UNIQUE INDEX "iku_periode_unit_code_active_key"
  ON "iku" ("periode_id", "unit_kerja_id", "code") WHERE "deleted_at" IS NULL;

-- rk_ketua
DROP INDEX IF EXISTS "rk_ketua_iku_id_code_deleted_at_key";
CREATE UNIQUE INDEX "rk_ketua_iku_id_code_active_key"
  ON "rk_ketua" ("iku_id", "code") WHERE "deleted_at" IS NULL;

-- proyek
DROP INDEX IF EXISTS "proyek_rk_ketua_id_code_deleted_at_key";
DROP INDEX IF EXISTS "proyek_iki_ketua_id_code_deleted_at_key";
CREATE UNIQUE INDEX "proyek_rk_ketua_id_code_active_key"
  ON "proyek" ("rk_ketua_id", "code") WHERE "deleted_at" IS NULL;

-- rk_anggota
DROP INDEX IF EXISTS "rk_anggota_proyek_id_code_deleted_at_key";
CREATE UNIQUE INDEX "rk_anggota_proyek_id_code_active_key"
  ON "rk_anggota" ("proyek_id", "code") WHERE "deleted_at" IS NULL;

-- anggota_rk_anggota
DROP INDEX IF EXISTS "anggota_rk_anggota_rk_anggota_id_pegawai_id_deleted_at_key";
CREATE UNIQUE INDEX "anggota_rk_anggota_rk_pegawai_active_key"
  ON "anggota_rk_anggota" ("rk_anggota_id", "pegawai_id") WHERE "deleted_at" IS NULL;

-- kegiatan
DROP INDEX IF EXISTS "kegiatan_proyek_id_code_deleted_at_key";
CREATE UNIQUE INDEX "kegiatan_proyek_id_code_active_key"
  ON "kegiatan" ("proyek_id", "code") WHERE "deleted_at" IS NULL;

-- aktivitas (kegiatan_id nullable — NULLS still distinct among themselves)
DROP INDEX IF EXISTS "aktivitas_rk_anggota_id_kegiatan_id_code_deleted_at_key";
CREATE UNIQUE INDEX "aktivitas_rk_kegiatan_code_active_key"
  ON "aktivitas" ("rk_anggota_id", "kegiatan_id", "code") WHERE "deleted_at" IS NULL;

-- siklus_penugasan
DROP INDEX IF EXISTS "siklus_penugasan_tim_id_jenis_start_date_deleted_at_key";
CREATE UNIQUE INDEX "siklus_penugasan_tim_jenis_start_active_key"
  ON "siklus_penugasan" ("tim_id", "jenis", "start_date") WHERE "deleted_at" IS NULL;

-- kategori_pekerjaan
DROP INDEX IF EXISTS "kategori_pekerjaan_kode_deleted_at_key";
CREATE UNIQUE INDEX "kategori_pekerjaan_kode_active_key"
  ON "kategori_pekerjaan" ("kode") WHERE "deleted_at" IS NULL;

-- laporan_bulanan (tim_id/pegawai_id nullable)
DROP INDEX IF EXISTS "laporan_bulanan_scope_tim_id_pegawai_id_tahun_bulan_deleted_at_key";
CREATE UNIQUE INDEX "laporan_bulanan_scope_period_active_key"
  ON "laporan_bulanan" ("scope", "tim_id", "pegawai_id", "tahun", "bulan")
  WHERE "deleted_at" IS NULL;

-- Supporting indexes declared in schema (non-unique query helpers)
CREATE INDEX IF NOT EXISTS "unit_kerja_code_deleted_at_idx" ON "unit_kerja" ("code", "deleted_at");
CREATE INDEX IF NOT EXISTS "periode_kinerja_year_deleted_at_idx" ON "periode_kinerja" ("year", "deleted_at");
CREATE INDEX IF NOT EXISTS "anggota_tim_tim_id_pegawai_id_deleted_at_idx" ON "anggota_tim" ("tim_id", "pegawai_id", "deleted_at");
CREATE INDEX IF NOT EXISTS "iku_periode_id_unit_kerja_id_code_deleted_at_idx" ON "iku" ("periode_id", "unit_kerja_id", "code", "deleted_at");
CREATE INDEX IF NOT EXISTS "rk_ketua_iku_id_code_deleted_at_idx" ON "rk_ketua" ("iku_id", "code", "deleted_at");
CREATE INDEX IF NOT EXISTS "proyek_rk_ketua_id_code_deleted_at_idx" ON "proyek" ("rk_ketua_id", "code", "deleted_at");
CREATE INDEX IF NOT EXISTS "rk_anggota_proyek_id_code_deleted_at_idx" ON "rk_anggota" ("proyek_id", "code", "deleted_at");
CREATE INDEX IF NOT EXISTS "anggota_rk_anggota_rk_anggota_id_pegawai_id_deleted_at_idx" ON "anggota_rk_anggota" ("rk_anggota_id", "pegawai_id", "deleted_at");
CREATE INDEX IF NOT EXISTS "kegiatan_proyek_id_code_deleted_at_idx" ON "kegiatan" ("proyek_id", "code", "deleted_at");
CREATE INDEX IF NOT EXISTS "aktivitas_rk_anggota_id_kegiatan_id_code_deleted_at_idx" ON "aktivitas" ("rk_anggota_id", "kegiatan_id", "code", "deleted_at");
CREATE INDEX IF NOT EXISTS "siklus_penugasan_tim_id_jenis_start_date_deleted_at_idx" ON "siklus_penugasan" ("tim_id", "jenis", "start_date", "deleted_at");
CREATE INDEX IF NOT EXISTS "kategori_pekerjaan_kode_deleted_at_idx" ON "kategori_pekerjaan" ("kode", "deleted_at");
CREATE INDEX IF NOT EXISTS "laporan_bulanan_scope_tim_id_pegawai_id_tahun_bulan_deleted_at_idx"
  ON "laporan_bulanan" ("scope", "tim_id", "pegawai_id", "tahun", "bulan", "deleted_at");
