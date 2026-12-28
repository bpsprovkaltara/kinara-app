/**
 * Modul: Repository: PrismaWhatsappMessageStore
 * Tanggung jawab: Mengambil, memperbarui, dan mendaftar antrean WhatsApp. Barisnya dibuat
 *   `whatsapp-outbox` dan klaim tenggat dalam transaksi peristiwanya.
 */

import type { Prisma, PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import type { ClaimedWhatsappMessage, IWhatsappMessageStore } from '@/core/repositories/IWhatsappMessageStore';
import type { WhatsappMessageStatus, WhatsappResult } from '@/core/services/whatsapp-message';

export class PrismaWhatsappMessageStore implements IWhatsappMessageStore {
  constructor(private readonly prisma: PrismaClient) {}

  /** Satu pernyataan dengan SKIP LOCKED: dua proses tidak pernah mengambil baris yang sama. */
  claimDue(now: Date, limit: number): Promise<ClaimedWhatsappMessage[]> {
    return this.prisma.$queryRaw<ClaimedWhatsappMessage[]>`
      WITH waktu AS (
        -- Kolom Prisma menyimpan UTC tanpa zona, sedangkan parameter tiba sebagai timestamptz.
        SELECT ${now}::timestamptz AT TIME ZONE 'UTC' AS kini
      ), due AS (
        SELECT message."id"
        FROM "whatsapp_messages" message, waktu
        WHERE message."status" = 'PENDING' AND message."next_attempt_at" <= waktu.kini
        ORDER BY message."created_at"
        LIMIT ${limit}
        FOR UPDATE OF message SKIP LOCKED
      )
      UPDATE "whatsapp_messages" message SET
        "attempt_count" = message."attempt_count" + 1,
        "next_attempt_at" = waktu.kini + LEAST(power(2, message."attempt_count"), 60) * INTERVAL '1 minute',
        "updated_at" = waktu.kini
      FROM due, waktu, "pegawai" pegawai
      WHERE message."id" = due."id" AND pegawai."id" = message."pegawai_id"
      RETURNING
        message."id",
        message."event"::text AS "event",
        message."attempt_count" AS "attemptCount",
        message."created_at" AS "createdAt",
        pegawai."menara_pegawai_id" AS "menaraPegawaiId",
        EXISTS (SELECT 1 FROM "device_tokens" token WHERE token."pegawai_id" = pegawai."id") AS "hasDeviceToken"
    `;
  }

  async saveOutcome(
    id: string,
    outcome: { status: WhatsappMessageStatus; reason: string | null; notificationId?: string },
  ): Promise<void> {
    await this.prisma.whatsappMessage.updateMany({ where: { id, status: 'PENDING' }, data: outcome });
  }

  async recordResult(notificationId: string, status: WhatsappResult, reason: string | null): Promise<boolean> {
    const { count } = await this.prisma.whatsappMessage.updateMany({
      where: { notificationId, status: { in: status === 'SENT' ? ['ACCEPTED'] : ['ACCEPTED', 'SENT'] } },
      data: { status, reason },
    });
    return count > 0 || (await this.prisma.whatsappMessage.count({ where: { notificationId } })) > 0;
  }

  async listFailures({ skip, take, noNewsSince }: { skip: number; take: number; noNewsSince: Date }) {
    const where: Prisma.WhatsappMessageWhereInput = {
      OR: [{ status: { in: ['FAILED', 'EXPIRED'] } }, { status: 'ACCEPTED', updatedAt: { lt: noNewsSince } }],
    };
    const [rows, total] = await Promise.all([
      this.prisma.whatsappMessage.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip,
        take,
        select: {
          id: true, event: true, status: true, reason: true, createdAt: true,
          pegawai: { select: { namaLengkap: true } },
        },
      }),
      this.prisma.whatsappMessage.count({ where }),
    ]);
    return { total, rows: rows.map(({ pegawai, ...row }) => ({ ...row, pegawaiNama: pegawai.namaLengkap })) };
  }
}
