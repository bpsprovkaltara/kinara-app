-- API performance indexes for dashboard, list endpoints, notifications, and global search.

CREATE EXTENSION IF NOT EXISTS pg_trgm;

ALTER TABLE "pegawai" ADD COLUMN IF NOT EXISTS "role" "OrganizationRole" NOT NULL DEFAULT 'PEGAWAI';

CREATE INDEX IF NOT EXISTS "pegawai_unit_kerja_id_deleted_at_idx" ON "pegawai" ("unit_kerja_id", "deleted_at");
CREATE INDEX IF NOT EXISTS "pegawai_status_deleted_at_idx" ON "pegawai" ("status", "deleted_at");
CREATE INDEX IF NOT EXISTS "pegawai_role_deleted_at_idx" ON "pegawai" ("role", "deleted_at");
CREATE INDEX IF NOT EXISTS "pegawai_atasan_id_deleted_at_idx" ON "pegawai" ("atasan_id", "deleted_at");
CREATE INDEX IF NOT EXISTS "pegawai_deleted_at_created_at_idx" ON "pegawai" ("deleted_at", "created_at");

CREATE INDEX IF NOT EXISTS "tim_deleted_at_created_at_idx" ON "tim" ("deleted_at", "created_at");
CREATE INDEX IF NOT EXISTS "tim_is_active_deleted_at_idx" ON "tim" ("is_active", "deleted_at");

CREATE INDEX IF NOT EXISTS "anggota_tim_pegawai_id_deleted_at_idx" ON "anggota_tim" ("pegawai_id", "deleted_at");
CREATE INDEX IF NOT EXISTS "anggota_tim_tim_id_deleted_at_idx" ON "anggota_tim" ("tim_id", "deleted_at");
CREATE INDEX IF NOT EXISTS "anggota_tim_is_ketua_deleted_at_idx" ON "anggota_tim" ("is_ketua", "deleted_at");

CREATE INDEX IF NOT EXISTS "iku_periode_id_deleted_at_idx" ON "iku" ("periode_id", "deleted_at");
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'iku' AND column_name = 'tim_id'
  ) THEN
    CREATE INDEX IF NOT EXISTS "iku_tim_id_deleted_at_idx" ON "iku" ("tim_id", "deleted_at");
  END IF;
END $$;
CREATE INDEX IF NOT EXISTS "iku_unit_kerja_id_deleted_at_idx" ON "iku" ("unit_kerja_id", "deleted_at");

CREATE INDEX IF NOT EXISTS "rk_ketua_iku_id_deleted_at_idx" ON "rk_ketua" ("iku_id", "deleted_at");
CREATE INDEX IF NOT EXISTS "rk_ketua_tim_id_deleted_at_idx" ON "rk_ketua" ("tim_id", "deleted_at");
CREATE INDEX IF NOT EXISTS "rk_ketua_status_deleted_at_idx" ON "rk_ketua" ("status", "deleted_at");

CREATE INDEX IF NOT EXISTS "proyek_rk_ketua_id_deleted_at_idx" ON "proyek" ("rk_ketua_id", "deleted_at");
CREATE INDEX IF NOT EXISTS "proyek_status_deleted_at_idx" ON "proyek" ("status", "deleted_at");
CREATE INDEX IF NOT EXISTS "proyek_deleted_at_created_at_idx" ON "proyek" ("deleted_at", "created_at");

CREATE INDEX IF NOT EXISTS "rk_anggota_proyek_id_deleted_at_idx" ON "rk_anggota" ("proyek_id", "deleted_at");
CREATE INDEX IF NOT EXISTS "rk_anggota_status_deleted_at_idx" ON "rk_anggota" ("status", "deleted_at");
CREATE INDEX IF NOT EXISTS "rk_anggota_deleted_at_created_at_idx" ON "rk_anggota" ("deleted_at", "created_at");

CREATE INDEX IF NOT EXISTS "anggota_rk_anggota_pegawai_id_deleted_at_idx" ON "anggota_rk_anggota" ("pegawai_id", "deleted_at");
CREATE INDEX IF NOT EXISTS "anggota_rk_anggota_rk_anggota_id_deleted_at_idx" ON "anggota_rk_anggota" ("rk_anggota_id", "deleted_at");

CREATE INDEX IF NOT EXISTS "kegiatan_proyek_id_deleted_at_idx" ON "kegiatan" ("proyek_id", "deleted_at");
CREATE INDEX IF NOT EXISTS "kegiatan_deleted_at_created_at_idx" ON "kegiatan" ("deleted_at", "created_at");

CREATE INDEX IF NOT EXISTS "aktivitas_rk_anggota_id_deleted_at_idx" ON "aktivitas" ("rk_anggota_id", "deleted_at");
CREATE INDEX IF NOT EXISTS "aktivitas_kegiatan_id_deleted_at_idx" ON "aktivitas" ("kegiatan_id", "deleted_at");
CREATE INDEX IF NOT EXISTS "aktivitas_status_deleted_at_idx" ON "aktivitas" ("status", "deleted_at");
CREATE INDEX IF NOT EXISTS "aktivitas_approval_status_deleted_at_idx" ON "aktivitas" ("approval_status", "deleted_at");
CREATE INDEX IF NOT EXISTS "aktivitas_deleted_at_updated_at_idx" ON "aktivitas" ("deleted_at", "updated_at");

CREATE INDEX IF NOT EXISTS "siklus_penugasan_tim_id_deleted_at_idx" ON "siklus_penugasan" ("tim_id", "deleted_at");
CREATE INDEX IF NOT EXISTS "siklus_penugasan_status_deleted_at_idx" ON "siklus_penugasan" ("status", "deleted_at");

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'notifications'
  ) THEN
    CREATE INDEX IF NOT EXISTS "notifications_user_id_is_read_created_at_idx" ON "notifications" ("user_id", "is_read", "created_at");
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "proyek_name_trgm_idx" ON "proyek" USING GIN ("name" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "proyek_code_trgm_idx" ON "proyek" USING GIN ("code" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "rk_anggota_name_trgm_idx" ON "rk_anggota" USING GIN ("name" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "rk_anggota_code_trgm_idx" ON "rk_anggota" USING GIN ("code" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "rk_ketua_name_trgm_idx" ON "rk_ketua" USING GIN ("name" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "rk_ketua_code_trgm_idx" ON "rk_ketua" USING GIN ("code" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "tim_name_trgm_idx" ON "tim" USING GIN ("name" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "pegawai_nama_lengkap_trgm_idx" ON "pegawai" USING GIN ("nama_lengkap" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "pegawai_nip_trgm_idx" ON "pegawai" USING GIN ("nip" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "aktivitas_name_trgm_idx" ON "aktivitas" USING GIN ("name" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "aktivitas_code_trgm_idx" ON "aktivitas" USING GIN ("code" gin_trgm_ops);
