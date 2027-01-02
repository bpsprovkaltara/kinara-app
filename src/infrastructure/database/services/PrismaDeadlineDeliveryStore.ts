/**
 * Modul: Ledger pengiriman notifikasi deadline berbasis Prisma/PostgreSQL.
 * Tanggung jawab: Klaim digest per pegawai/tanggal secara atomik dengan lease sepuluh menit.
 */

import type { DeadlineDeliveryStore, ClaimedDeadlineDelivery } from '@/application/services/deadline-notification-service';
import type { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { readNewReminderConfig } from '@/infrastructure/new-reminder/config';

type ClaimedRow = {
  id: string;
  pegawaiId: string;
  dueDate: Date;
  aktivitasIds: string[];
};

/** Store hanya memilih satker yang sedang berada pada jam lokal 08. */
export class PrismaDeadlineDeliveryStore implements DeadlineDeliveryStore {
  constructor(private readonly prisma: PrismaClient) {}

  async claimDueDeliveries(now: Date): Promise<ClaimedDeadlineDelivery[]> {
    const rows = await this.prisma.$queryRaw<ClaimedRow[]>`
      WITH candidates AS (
        SELECT
          anggota."pegawai_id" AS "pegawaiId",
          aktivitas."due_date" AS "dueDate",
          array_agg(DISTINCT aktivitas."id" ORDER BY aktivitas."id") AS "aktivitasIds"
        FROM "aktivitas" aktivitas
        JOIN "rk_anggota" rk ON rk."id" = aktivitas."rk_anggota_id"
        JOIN "anggota_rk_anggota" anggota ON anggota."rk_anggota_id" = rk."id"
        JOIN "pegawai" pegawai ON pegawai."id" = anggota."pegawai_id"
        JOIN "unit_kerja" unit ON unit."id" = pegawai."unit_kerja_id"
        WHERE aktivitas."deleted_at" IS NULL
          AND rk."deleted_at" IS NULL
          AND anggota."deleted_at" IS NULL
          AND pegawai."deleted_at" IS NULL
          AND pegawai."status" = 'AKTIF'
          AND unit."deleted_at" IS NULL
          AND aktivitas."status" <> 'DONE'
          -- Yang sudah ditandai siap kirim oleh pegawai ini dianggap selesai baginya (spec #223).
          AND NOT EXISTS (
            SELECT 1 FROM "aktivitas_isian_kirim" isian
            WHERE isian."aktivitas_id" = aktivitas."id"
              AND isian."pegawai_id" = anggota."pegawai_id"
              AND isian."siap_kirim_at" IS NOT NULL
          )
          AND EXTRACT(HOUR FROM (${now}::timestamptz AT TIME ZONE COALESCE(unit."timezone", 'Asia/Jakarta'))) = 8
          AND aktivitas."due_date" = ((${now}::timestamptz AT TIME ZONE COALESCE(unit."timezone", 'Asia/Jakarta'))::date + 1)
        GROUP BY anggota."pegawai_id", aktivitas."due_date"
      ), claimed AS (
        INSERT INTO "deadline_notification_deliveries" (
          "id", "pegawai_id", "due_date", "status", "attempt_count", "lease_until", "created_at", "updated_at"
        )
        SELECT gen_random_uuid()::text, "pegawaiId", "dueDate", 'PENDING', 1, ${now} + INTERVAL '10 minutes', ${now}, ${now}
        FROM candidates
        ON CONFLICT ("pegawai_id", "due_date") DO UPDATE SET
          "status" = 'PENDING',
          "attempt_count" = "deadline_notification_deliveries"."attempt_count" + 1,
          "lease_until" = ${now} + INTERVAL '10 minutes',
          "last_error_code" = NULL,
          "updated_at" = ${now}
        WHERE "deadline_notification_deliveries"."status" = 'FAILED'
           OR ("deadline_notification_deliveries"."status" = 'PENDING'
             AND "deadline_notification_deliveries"."lease_until" <= ${now})
        RETURNING "id", "pegawai_id" AS "pegawaiId", "due_date" AS "dueDate"
      ), whatsapp AS (
        -- ID digest dipakai lagi: klaim ulang setelah push gagal tidak menambah pesan kedua.
        INSERT INTO "whatsapp_messages" ("id", "pegawai_id", "event", "next_attempt_at", "created_at", "updated_at")
        SELECT "id", "pegawaiId", 'TENGGAT_BESOK', waktu.kini, waktu.kini, waktu.kini
        FROM claimed, (SELECT ${now}::timestamptz AT TIME ZONE 'UTC' AS kini) waktu
        WHERE ${readNewReminderConfig() !== null}
        ON CONFLICT ("id") DO NOTHING
      )
      SELECT claimed."id", claimed."pegawaiId", claimed."dueDate", candidates."aktivitasIds"
      FROM claimed
      JOIN candidates USING ("pegawaiId", "dueDate")
      ORDER BY claimed."pegawaiId"
    `;

    return rows.map((row) => ({
      id: row.id,
      pegawaiId: row.pegawaiId,
      dueDate: row.dueDate.toISOString().slice(0, 10),
      aktivitasIds: row.aktivitasIds,
    }));
  }

  async markSent(id: string, sentAt: Date): Promise<void> {
    await this.prisma.deadlineNotificationDelivery.updateMany({
      where: { id, status: 'PENDING' },
      data: { status: 'SENT', sentAt, leaseUntil: null, lastErrorCode: null },
    });
  }

  async markFailed(id: string, errorCode: string): Promise<void> {
    await this.prisma.deadlineNotificationDelivery.updateMany({
      where: { id, status: 'PENDING' },
      data: { status: 'FAILED', leaseUntil: null, lastErrorCode: errorCode },
    });
  }
}
