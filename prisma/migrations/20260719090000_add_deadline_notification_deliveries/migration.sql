CREATE TYPE "DeadlineNotificationDeliveryStatus" AS ENUM ('PENDING', 'SENT', 'FAILED');

CREATE TABLE "deadline_notification_deliveries" (
    "id" TEXT NOT NULL,
    "pegawai_id" TEXT NOT NULL,
    "due_date" DATE NOT NULL,
    "status" "DeadlineNotificationDeliveryStatus" NOT NULL DEFAULT 'PENDING',
    "attempt_count" INTEGER NOT NULL DEFAULT 0,
    "lease_until" TIMESTAMP(3),
    "sent_at" TIMESTAMP(3),
    "last_error_code" VARCHAR(100),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "deadline_notification_deliveries_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "deadline_notification_deliveries_pegawai_id_due_date_key"
ON "deadline_notification_deliveries"("pegawai_id", "due_date");

CREATE INDEX "deadline_notification_deliveries_status_lease_until_idx"
ON "deadline_notification_deliveries"("status", "lease_until");

CREATE INDEX "aktivitas_due_date_deleted_at_status_idx"
ON "aktivitas"("due_date", "deleted_at", "status");

ALTER TABLE "deadline_notification_deliveries"
ADD CONSTRAINT "deadline_notification_deliveries_pegawai_id_fkey"
FOREIGN KEY ("pegawai_id") REFERENCES "pegawai"("id") ON DELETE CASCADE ON UPDATE CASCADE;
