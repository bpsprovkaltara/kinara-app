-- Bridge legacy schema → domain model before KIPAPP integration

-- Proyek: iki_ketua → rk_ketua
ALTER TABLE "proyek" ADD COLUMN IF NOT EXISTS "rk_ketua_id" TEXT;
UPDATE "proyek" p SET "rk_ketua_id" = ik."rk_ketua_id"
FROM "iki_ketua" ik WHERE p."iki_ketua_id" = ik."id" AND p."rk_ketua_id" IS NULL;
ALTER TABLE "proyek" DROP CONSTRAINT IF EXISTS "proyek_iki_ketua_id_fkey";
ALTER TABLE "proyek" DROP COLUMN IF EXISTS "iki_ketua_id";
ALTER TABLE "proyek" ALTER COLUMN "rk_ketua_id" SET NOT NULL;
ALTER TABLE "proyek" ADD CONSTRAINT "proyek_rk_ketua_id_fkey"
  FOREIGN KEY ("rk_ketua_id") REFERENCES "rk_ketua"("id") ON DELETE CASCADE ON UPDATE CASCADE;
DROP TABLE IF EXISTS "target_aspek" CASCADE;
DROP TABLE IF EXISTS "iki_ketua" CASCADE;

-- RK Anggota M2M
CREATE TABLE IF NOT EXISTS "anggota_rk_anggota" (
    "id" TEXT NOT NULL,
    "rk_anggota_id" TEXT NOT NULL,
    "pegawai_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    CONSTRAINT "anggota_rk_anggota_pkey" PRIMARY KEY ("id")
);
INSERT INTO "anggota_rk_anggota" ("id", "rk_anggota_id", "pegawai_id", "created_at", "updated_at")
SELECT gen_random_uuid()::text, r."id", r."pegawai_id", NOW(), NOW()
FROM "rk_anggota" r WHERE r."pegawai_id" IS NOT NULL
ON CONFLICT DO NOTHING;
ALTER TABLE "rk_anggota" DROP CONSTRAINT IF EXISTS "rk_anggota_pegawai_id_fkey";
ALTER TABLE "rk_anggota" DROP COLUMN IF EXISTS "pegawai_id";
DROP TABLE IF EXISTS "iki_anggota" CASCADE;

-- Kegiatan + join
CREATE TABLE IF NOT EXISTS "kegiatan" (
    "id" TEXT NOT NULL, "proyek_id" TEXT NOT NULL, "code" TEXT NOT NULL,
    "name" VARCHAR(500) NOT NULL, "description" TEXT,
    "start_date" DATE, "end_date" DATE, "sort_order" DOUBLE PRECISION NOT NULL DEFAULT 65535,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL, "deleted_at" TIMESTAMP(3),
    CONSTRAINT "kegiatan_pkey" PRIMARY KEY ("id")
);
CREATE TABLE IF NOT EXISTS "kegiatan_rk_anggota" (
    "id" TEXT NOT NULL, "kegiatan_id" TEXT NOT NULL, "rk_anggota_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL, "deleted_at" TIMESTAMP(3),
    CONSTRAINT "kegiatan_rk_anggota_pkey" PRIMARY KEY ("id")
);

-- StatusAktivitas + aktivitas from task_items (minimal path when task_items exists)
DO $$ BEGIN CREATE TYPE "StatusAktivitas" AS ENUM ('TODO','IN_PROGRESS','DONE','BLOCKED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "aktivitas" (
    "id" TEXT NOT NULL, "kegiatan_rk_anggota_id" TEXT NOT NULL,
    "code" TEXT NOT NULL, "name" VARCHAR(500) NOT NULL, "description" TEXT,
    "status" "StatusAktivitas" NOT NULL DEFAULT 'TODO',
    "start_date" DATE, "due_date" DATE, "completed_at" TIMESTAMP(3),
    "sort_order" DOUBLE PRECISION NOT NULL DEFAULT 65535,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL, "deleted_at" TIMESTAMP(3),
    CONSTRAINT "aktivitas_pkey" PRIMARY KEY ("id")
);

DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'task_items') THEN
    ALTER TABLE "aktivitas" ADD COLUMN IF NOT EXISTS "kegiatan_rk_anggota_id" TEXT;
    -- placeholder: empty DB has no task_items rows
    DROP TABLE "task_items";
  END IF;
END $$;
