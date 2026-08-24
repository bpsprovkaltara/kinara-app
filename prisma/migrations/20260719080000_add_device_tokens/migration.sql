CREATE TYPE "DevicePlatform" AS ENUM ('ANDROID');

CREATE TABLE "device_tokens" (
    "id" TEXT NOT NULL,
    "pegawai_id" TEXT NOT NULL,
    "token" VARCHAR(2048) NOT NULL,
    "platform" "DevicePlatform" NOT NULL DEFAULT 'ANDROID',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "device_tokens_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "device_tokens_token_key" ON "device_tokens"("token");
CREATE INDEX "device_tokens_pegawai_id_idx" ON "device_tokens"("pegawai_id");

ALTER TABLE "device_tokens"
ADD CONSTRAINT "device_tokens_pegawai_id_fkey"
FOREIGN KEY ("pegawai_id") REFERENCES "pegawai"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
