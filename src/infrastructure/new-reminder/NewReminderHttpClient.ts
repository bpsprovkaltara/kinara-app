/**
 * Modul: Klien HTTP new-reminder
 * Tanggung jawab: `POST /api/v1/notifications` untuk satu penerima dan `/batch` untuk banyak
 *   penerima. Tidak pernah melempar dan tidak pernah meneruskan isi respons: hanya kode galat
 *   yang keluar dari modul ini.
 */

import { z } from 'zod';
import type { IWhatsappSender, OutgoingWhatsapp, WhatsappSendOutcome } from '@/core/ports/IWhatsappSender';
import { whatsappReasonCode } from '@/core/services/whatsapp-message';

const acceptedSchema = z.object({
  notification: z.object({
    id: z.string().min(1),
    status: z.enum(['QUEUED', 'SENT', 'FAILED', 'EXPIRED']),
    lastError: z.string().nullish(),
  }),
});
const batchSchema = z.object({
  results: z.array(z.union([
    acceptedSchema.extend({ index: z.number().int(), ok: z.literal(true) }),
    z.object({ index: z.number().int(), ok: z.literal(false), error: z.string() }),
  ])),
});

/** `enqueue_failed` dan DNS callback pulih sendiri; `unknown_user` pulih setelah new-reminder menyegarkan daftar pegawai. */
const TEMPORARY_ITEM_ERRORS = new Set(['unknown_user', 'enqueue_failed', 'callback_dns_unavailable']);

const UNKNOWN_RESPONSE: WhatsappSendOutcome = { kind: 'RETRY', reason: 'unknown_response' };

function accepted({ notification: { id, status, lastError } }: z.infer<typeof acceptedSchema>): WhatsappSendOutcome {
  return {
    kind: 'ACCEPTED',
    notificationId: id,
    status: status === 'QUEUED' ? 'ACCEPTED' : status,
    reason: lastError ? whatsappReasonCode(lastError) : null,
  };
}

function refused(error: unknown): WhatsappSendOutcome {
  const reason = whatsappReasonCode(error);
  return { kind: TEMPORARY_ITEM_ERRORS.has(reason) ? 'RETRY' : 'REJECTED', reason };
}

export class NewReminderHttpClient implements IWhatsappSender {
  constructor(
    private readonly config: { baseUrl: string; apiKey: string; fetchImpl?: typeof fetch; timeoutMs?: number },
  ) {}

  async send(messages: OutgoingWhatsapp[]): Promise<WhatsappSendOutcome[]> {
    const items = messages.map((message) => ({
      recipient: { menaraPegawaiId: message.menaraPegawaiId },
      message: message.text,
      topic: message.topic,
      idempotencyKey: message.idempotencyKey,
    }));
    const single = items.length === 1;
    const response = single
      ? await this.post('/api/v1/notifications', { ...items[0], priority: 'urgent' })
      : await this.post('/api/v1/notifications/batch', { items });
    if ('failure' in response) return messages.map(() => response.failure);

    if (single) {
      const parsed = acceptedSchema.safeParse(response.body);
      return [parsed.success ? accepted(parsed.data) : UNKNOWN_RESPONSE];
    }
    const parsed = batchSchema.safeParse(response.body);
    if (!parsed.success) return messages.map(() => UNKNOWN_RESPONSE);
    const byIndex = new Map(parsed.data.results.map((result) => [result.index, result]));
    return messages.map((_, index) => {
      const result = byIndex.get(index);
      if (!result) return UNKNOWN_RESPONSE;
      return result.ok ? accepted(result) : refused(result.error);
    });
  }

  private async post(path: string, body: unknown): Promise<{ body: unknown } | { failure: WhatsappSendOutcome }> {
    let response: Response;
    try {
      response = await (this.config.fetchImpl ?? fetch)(new URL(path, this.config.baseUrl), {
        method: 'POST',
        headers: { Authorization: `Bearer ${this.config.apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(this.config.timeoutMs ?? 15_000),
        // Jangan ikuti redirect: header Authorization tidak boleh pindah ke host lain.
        redirect: 'error',
        cache: 'no-store',
      });
    } catch {
      return { failure: { kind: 'RETRY', reason: 'gateway_unreachable' } };
    }
    const payload: unknown = await response.json().catch(() => null);
    if (response.ok) return { body: payload };
    const error = (payload as { error?: unknown } | null)?.error;
    // Selain 400 bisa pulih: kunci diperbaiki operator, batas laju lewat, server hidup lagi.
    // Halaman galat proxy, bukan jawaban new-reminder.
    if (response.status >= 500 && typeof error !== 'string') return { failure: { kind: 'RETRY', reason: 'gateway_unreachable' } };
    return { failure: response.status === 400 ? refused(error) : { kind: 'RETRY', reason: whatsappReasonCode(error) } };
  }
}
