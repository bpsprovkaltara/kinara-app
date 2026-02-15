-- CreateEnum
CREATE TYPE "OrganizationRole" AS ENUM ('PPK', 'ADMIN_HR', 'ATASAN', 'PEGAWAI', 'AUDITOR');

-- CreateEnum
CREATE TYPE "JenisJabatan" AS ENUM ('JPT', 'ADMINISTRATOR', 'PENGAWAS', 'PELAKSANA', 'FUNGSIONAL');

-- CreateEnum
CREATE TYPE "StatusPegawai" AS ENUM ('AKTIF', 'CUTI', 'PENSIUN', 'PINDAH', 'NON_AKTIF');

-- CreateEnum
CREATE TYPE "PeriodeStatus" AS ENUM ('DRAFT', 'AKTIF', 'PENILAIAN', 'SELESAI', 'LOCKED');

-- CreateEnum
CREATE TYPE "RKStatus" AS ENUM ('DRAFT', 'DIAJUKAN', 'DISETUJUI', 'REVISI', 'FINAL');

-- CreateEnum
CREATE TYPE "StatusProyek" AS ENUM ('DRAFT', 'BERJALAN', 'SELESAI', 'DIBATALKAN');

-- CreateEnum
CREATE TYPE "StatusTaskItem" AS ENUM ('TODO', 'IN_PROGRESS', 'DONE', 'BLOCKED');

-- CreateEnum
CREATE TYPE "TargetAspekOwnerType" AS ENUM ('IKU', 'IKI_KETUA', 'IKI_ANGGOTA');

-- CreateEnum
CREATE TYPE "AspekTarget" AS ENUM ('KUANTITAS', 'KUALITAS', 'WAKTU', 'BIAYA');

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "emailVerified" TIMESTAMP(3),
    "image" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "accounts" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "provider_account_id" TEXT NOT NULL,
    "refresh_token" TEXT,
    "access_token" TEXT,
    "expires_at" INTEGER,
    "token_type" TEXT,
    "scope" TEXT,
    "id_token" TEXT,
    "session_state" TEXT,

    CONSTRAINT "accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sessions" (
    "id" TEXT NOT NULL,
    "session_token" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "expires" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "organizations" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "logo" TEXT,
    "address" TEXT,
    "phone" TEXT,
    "email" TEXT,
    "timezone" TEXT NOT NULL DEFAULT 'Asia/Jakarta',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by_id" TEXT,

    CONSTRAINT "organizations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "organization_members" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "role" "OrganizationRole" NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "organization_members_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "unit_kerja" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "parent_id" TEXT,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "kepala_id" TEXT,
    "level" INTEGER NOT NULL DEFAULT 1,
    "sort_order" DOUBLE PRECISION NOT NULL DEFAULT 65535,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by_id" TEXT,

    CONSTRAINT "unit_kerja_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pegawai" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "unit_kerja_id" TEXT NOT NULL,
    "nip" TEXT NOT NULL,
    "nama_lengkap" TEXT NOT NULL,
    "jabatan" TEXT NOT NULL,
    "jenis_jabatan" "JenisJabatan" NOT NULL,
    "golongan" TEXT NOT NULL,
    "eselon" TEXT,
    "atasan_id" TEXT,
    "tanggal_masuk" DATE NOT NULL,
    "status" "StatusPegawai" NOT NULL DEFAULT 'AKTIF',
    "foto" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "pegawai_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "periode_kinerja" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "jenis" TEXT NOT NULL DEFAULT 'TAHUNAN',
    "start_date" DATE NOT NULL,
    "end_date" DATE NOT NULL,
    "status" "PeriodeStatus" NOT NULL DEFAULT 'DRAFT',
    "is_active" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by_id" TEXT,

    CONSTRAINT "periode_kinerja_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tim" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "tim_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "anggota_tim" (
    "id" TEXT NOT NULL,
    "tim_id" TEXT NOT NULL,
    "pegawai_id" TEXT NOT NULL,
    "is_ketua" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "anggota_tim_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "iku" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "periode_id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" VARCHAR(500) NOT NULL,
    "description" TEXT,
    "bobot" DECIMAL(5,2) NOT NULL,
    "sort_order" DOUBLE PRECISION NOT NULL DEFAULT 65535,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "iku_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rk_ketua" (
    "id" TEXT NOT NULL,
    "iku_id" TEXT NOT NULL,
    "tim_id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" VARCHAR(500) NOT NULL,
    "description" TEXT,
    "status" "RKStatus" NOT NULL DEFAULT 'DRAFT',
    "sort_order" DOUBLE PRECISION NOT NULL DEFAULT 65535,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "rk_ketua_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "iki_ketua" (
    "id" TEXT NOT NULL,
    "rk_ketua_id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" VARCHAR(500) NOT NULL,
    "description" TEXT,
    "bobot" DECIMAL(5,2) NOT NULL,
    "sort_order" DOUBLE PRECISION NOT NULL DEFAULT 65535,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "iki_ketua_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "proyek" (
    "id" TEXT NOT NULL,
    "iki_ketua_id" TEXT NOT NULL,
    "pic_id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" VARCHAR(500) NOT NULL,
    "description" TEXT,
    "status" "StatusProyek" NOT NULL DEFAULT 'DRAFT',
    "start_date" DATE,
    "end_date" DATE,
    "sort_order" DOUBLE PRECISION NOT NULL DEFAULT 65535,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "proyek_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rk_anggota" (
    "id" TEXT NOT NULL,
    "proyek_id" TEXT NOT NULL,
    "pegawai_id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" VARCHAR(500) NOT NULL,
    "description" TEXT,
    "status" "RKStatus" NOT NULL DEFAULT 'DRAFT',
    "sort_order" DOUBLE PRECISION NOT NULL DEFAULT 65535,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "rk_anggota_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "iki_anggota" (
    "id" TEXT NOT NULL,
    "rk_anggota_id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" VARCHAR(500) NOT NULL,
    "description" TEXT,
    "bobot" DECIMAL(5,2) NOT NULL,
    "sort_order" DOUBLE PRECISION NOT NULL DEFAULT 65535,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "iki_anggota_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "task_items" (
    "id" TEXT NOT NULL,
    "iki_anggota_id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" VARCHAR(500) NOT NULL,
    "description" TEXT,
    "status" "StatusTaskItem" NOT NULL DEFAULT 'TODO',
    "start_date" DATE,
    "due_date" DATE,
    "completed_at" TIMESTAMP(3),
    "sort_order" DOUBLE PRECISION NOT NULL DEFAULT 65535,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "task_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "target_aspek" (
    "id" TEXT NOT NULL,
    "owner_type" "TargetAspekOwnerType" NOT NULL,
    "owner_id" TEXT NOT NULL,
    "aspek" "AspekTarget" NOT NULL,
    "target_value" DECIMAL(12,2) NOT NULL,
    "satuan" VARCHAR(100) NOT NULL,
    "description" VARCHAR(500),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "iku_id" TEXT,
    "iki_ketua_id" TEXT,
    "iki_anggota_id" TEXT,

    CONSTRAINT "target_aspek_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "activity_logs" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "entity_type" TEXT NOT NULL,
    "entity_id" TEXT NOT NULL,
    "actor_id" TEXT NOT NULL,
    "verb" TEXT NOT NULL,
    "field" TEXT,
    "old_value" TEXT,
    "new_value" TEXT,
    "comment" TEXT,
    "metadata" JSONB DEFAULT '{}',
    "epoch" DOUBLE PRECISION NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "activity_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "accounts_provider_provider_account_id_key" ON "accounts"("provider", "provider_account_id");

-- CreateIndex
CREATE UNIQUE INDEX "sessions_session_token_key" ON "sessions"("session_token");

-- CreateIndex
CREATE UNIQUE INDEX "organizations_slug_key" ON "organizations"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "organization_members_organization_id_user_id_deleted_at_key" ON "organization_members"("organization_id", "user_id", "deleted_at");

-- CreateIndex
CREATE UNIQUE INDEX "unit_kerja_organization_id_code_deleted_at_key" ON "unit_kerja"("organization_id", "code", "deleted_at");

-- CreateIndex
CREATE UNIQUE INDEX "pegawai_user_id_key" ON "pegawai"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "pegawai_nip_key" ON "pegawai"("nip");

-- CreateIndex
CREATE UNIQUE INDEX "periode_kinerja_organization_id_year_deleted_at_key" ON "periode_kinerja"("organization_id", "year", "deleted_at");

-- CreateIndex
CREATE UNIQUE INDEX "anggota_tim_tim_id_pegawai_id_deleted_at_key" ON "anggota_tim"("tim_id", "pegawai_id", "deleted_at");

-- CreateIndex
CREATE UNIQUE INDEX "iku_periode_id_code_deleted_at_key" ON "iku"("periode_id", "code", "deleted_at");

-- CreateIndex
CREATE UNIQUE INDEX "rk_ketua_iku_id_code_deleted_at_key" ON "rk_ketua"("iku_id", "code", "deleted_at");

-- CreateIndex
CREATE UNIQUE INDEX "iki_ketua_rk_ketua_id_code_deleted_at_key" ON "iki_ketua"("rk_ketua_id", "code", "deleted_at");

-- CreateIndex
CREATE UNIQUE INDEX "proyek_iki_ketua_id_code_deleted_at_key" ON "proyek"("iki_ketua_id", "code", "deleted_at");

-- CreateIndex
CREATE UNIQUE INDEX "rk_anggota_proyek_id_code_deleted_at_key" ON "rk_anggota"("proyek_id", "code", "deleted_at");

-- CreateIndex
CREATE UNIQUE INDEX "iki_anggota_rk_anggota_id_code_deleted_at_key" ON "iki_anggota"("rk_anggota_id", "code", "deleted_at");

-- CreateIndex
CREATE UNIQUE INDEX "task_items_iki_anggota_id_code_deleted_at_key" ON "task_items"("iki_anggota_id", "code", "deleted_at");

-- CreateIndex
CREATE UNIQUE INDEX "target_aspek_owner_type_owner_id_aspek_deleted_at_key" ON "target_aspek"("owner_type", "owner_id", "aspek", "deleted_at");

-- CreateIndex
CREATE INDEX "activity_logs_organization_id_entity_type_entity_id_idx" ON "activity_logs"("organization_id", "entity_type", "entity_id");

-- CreateIndex
CREATE INDEX "activity_logs_actor_id_idx" ON "activity_logs"("actor_id");

-- CreateIndex
CREATE INDEX "activity_logs_created_at_idx" ON "activity_logs"("created_at");

-- AddForeignKey
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organizations" ADD CONSTRAINT "organizations_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization_members" ADD CONSTRAINT "organization_members_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization_members" ADD CONSTRAINT "organization_members_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "unit_kerja" ADD CONSTRAINT "unit_kerja_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "unit_kerja" ADD CONSTRAINT "unit_kerja_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "unit_kerja"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "unit_kerja" ADD CONSTRAINT "unit_kerja_kepala_id_fkey" FOREIGN KEY ("kepala_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "unit_kerja" ADD CONSTRAINT "unit_kerja_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pegawai" ADD CONSTRAINT "pegawai_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pegawai" ADD CONSTRAINT "pegawai_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pegawai" ADD CONSTRAINT "pegawai_unit_kerja_id_fkey" FOREIGN KEY ("unit_kerja_id") REFERENCES "unit_kerja"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pegawai" ADD CONSTRAINT "pegawai_atasan_id_fkey" FOREIGN KEY ("atasan_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "periode_kinerja" ADD CONSTRAINT "periode_kinerja_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "periode_kinerja" ADD CONSTRAINT "periode_kinerja_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tim" ADD CONSTRAINT "tim_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "anggota_tim" ADD CONSTRAINT "anggota_tim_tim_id_fkey" FOREIGN KEY ("tim_id") REFERENCES "tim"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "anggota_tim" ADD CONSTRAINT "anggota_tim_pegawai_id_fkey" FOREIGN KEY ("pegawai_id") REFERENCES "pegawai"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "iku" ADD CONSTRAINT "iku_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "iku" ADD CONSTRAINT "iku_periode_id_fkey" FOREIGN KEY ("periode_id") REFERENCES "periode_kinerja"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rk_ketua" ADD CONSTRAINT "rk_ketua_iku_id_fkey" FOREIGN KEY ("iku_id") REFERENCES "iku"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rk_ketua" ADD CONSTRAINT "rk_ketua_tim_id_fkey" FOREIGN KEY ("tim_id") REFERENCES "tim"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "iki_ketua" ADD CONSTRAINT "iki_ketua_rk_ketua_id_fkey" FOREIGN KEY ("rk_ketua_id") REFERENCES "rk_ketua"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "proyek" ADD CONSTRAINT "proyek_iki_ketua_id_fkey" FOREIGN KEY ("iki_ketua_id") REFERENCES "iki_ketua"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "proyek" ADD CONSTRAINT "proyek_pic_id_fkey" FOREIGN KEY ("pic_id") REFERENCES "pegawai"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rk_anggota" ADD CONSTRAINT "rk_anggota_proyek_id_fkey" FOREIGN KEY ("proyek_id") REFERENCES "proyek"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rk_anggota" ADD CONSTRAINT "rk_anggota_pegawai_id_fkey" FOREIGN KEY ("pegawai_id") REFERENCES "pegawai"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "iki_anggota" ADD CONSTRAINT "iki_anggota_rk_anggota_id_fkey" FOREIGN KEY ("rk_anggota_id") REFERENCES "rk_anggota"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "task_items" ADD CONSTRAINT "task_items_iki_anggota_id_fkey" FOREIGN KEY ("iki_anggota_id") REFERENCES "iki_anggota"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "target_aspek" ADD CONSTRAINT "target_aspek_iku_id_fkey" FOREIGN KEY ("iku_id") REFERENCES "iku"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "target_aspek" ADD CONSTRAINT "target_aspek_iki_ketua_id_fkey" FOREIGN KEY ("iki_ketua_id") REFERENCES "iki_ketua"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "target_aspek" ADD CONSTRAINT "target_aspek_iki_anggota_id_fkey" FOREIGN KEY ("iki_anggota_id") REFERENCES "iki_anggota"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activity_logs" ADD CONSTRAINT "activity_logs_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activity_logs" ADD CONSTRAINT "activity_logs_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
