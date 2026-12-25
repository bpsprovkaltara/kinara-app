-- Ketua Tim tidak lagi disimpan sebagai role (ADR 0010). Status ketua dibaca dari
-- "anggota_tim"."is_ketua", jadi pegawai ber-role ATASAN kembali menjadi PEGAWAI.
UPDATE "pegawai" SET "role" = 'PEGAWAI' WHERE "role" = 'ATASAN';

-- PostgreSQL tidak bisa menghapus satu nilai enum, jadi tipe dibuat ulang tanpa ATASAN.
ALTER TYPE "OrganizationRole" RENAME TO "OrganizationRole_old";
CREATE TYPE "OrganizationRole" AS ENUM ('KEPALA', 'UMUM', 'PEGAWAI', 'AUDITOR');
ALTER TABLE "pegawai" ALTER COLUMN "role" DROP DEFAULT;
ALTER TABLE "pegawai" ALTER COLUMN "role" TYPE "OrganizationRole" USING ("role"::text::"OrganizationRole");
ALTER TABLE "pegawai" ALTER COLUMN "role" SET DEFAULT 'PEGAWAI';
DROP TYPE "OrganizationRole_old";
