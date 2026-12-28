-- CreateEnum
CREATE TYPE "WhatsappMessageEvent" AS ENUM ('AKTIVITAS_DIKEMBALIKAN', 'PENUGASAN_BARU', 'TENGGAT_BESOK');

-- CreateEnum
CREATE TYPE "WhatsappMessageStatus" AS ENUM ('PENDING', 'ACCEPTED', 'SENT', 'FAILED', 'EXPIRED', 'SKIPPED');

-- CreateTable
CREATE TABLE "whatsapp_messages" (
    "id" TEXT NOT NULL,
    "pegawai_id" TEXT NOT NULL,
    "event" "WhatsappMessageEvent" NOT NULL,
    "status" "WhatsappMessageStatus" NOT NULL DEFAULT 'PENDING',
    "reason" VARCHAR(60),
    "notification_id" TEXT,
    "attempt_count" INTEGER NOT NULL DEFAULT 0,
    "next_attempt_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "whatsapp_messages_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "whatsapp_messages_notification_id_key" ON "whatsapp_messages"("notification_id");

-- CreateIndex
CREATE INDEX "whatsapp_messages_status_next_attempt_at_idx" ON "whatsapp_messages"("status", "next_attempt_at");

-- CreateIndex
CREATE INDEX "whatsapp_messages_pegawai_id_idx" ON "whatsapp_messages"("pegawai_id");

-- AddForeignKey
ALTER TABLE "whatsapp_messages" ADD CONSTRAINT "whatsapp_messages_pegawai_id_fkey" FOREIGN KEY ("pegawai_id") REFERENCES "pegawai"("id") ON DELETE CASCADE ON UPDATE CASCADE;
