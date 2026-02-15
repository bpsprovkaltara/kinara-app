-- CreateEnum
CREATE TYPE "JenisPeriode" AS ENUM ('TAHUNAN', 'BULANAN');

-- AlterTable: Convert jenis from text to JenisPeriode enum
ALTER TABLE "periode_kinerja" ALTER COLUMN "jenis" DROP DEFAULT;
ALTER TABLE "periode_kinerja" ALTER COLUMN "jenis" TYPE "JenisPeriode" USING "jenis"::"JenisPeriode";
ALTER TABLE "periode_kinerja" ALTER COLUMN "jenis" SET DEFAULT 'TAHUNAN';

-- AlterTable: Rename bobot to target on iku table
ALTER TABLE "iku" RENAME COLUMN "bobot" TO "target";
