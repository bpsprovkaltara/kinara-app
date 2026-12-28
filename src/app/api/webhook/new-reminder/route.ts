/**
 * Modul: API: /api/webhook/new-reminder
 * Tanggung jawab: Callback hasil kirim WhatsApp.
 * Keamanan: di luar session gate; satu-satunya kredensial adalah `X-Signature` (HMAC-SHA256
 *   atas body mentah). Body memuat nomor telepon: jangan disimpan atau dicatat ke log.
 */

import { createHmac, timingSafeEqual } from 'crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { resolveRecordWhatsappResultUseCase } from '@/application/composition/whatsapp-message';
import { ValidationError } from '@/application/errors/ValidationError';
import { readNewReminderConfig } from '@/infrastructure/new-reminder/config';
import { ok } from '@/interface-adapters/http/api-response';
import { unwrap } from '@/interface-adapters/http/unwrap';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';

/** Callback asli di bawah 5 KB. */
const MAX_BODY_BYTES = 16_384;

const callbackSchema = z.object({
  id: z.string().min(1),
  status: z.enum(['SENT', 'FAILED', 'EXPIRED']),
  error: z.string().nullish(),
});

/** Selama fitur mati (termasuk tanpa secret) selalu ditolak. */
function hasValidSignature(body: string, header: string | null): boolean {
  const secret = readNewReminderConfig()?.webhookSecret;
  if (!secret || !header) return false;
  const expected = Buffer.from(`sha256=${createHmac('sha256', secret).update(body).digest('hex')}`);
  const provided = Buffer.from(header);
  return provided.length === expected.length && timingSafeEqual(provided, expected);
}

function parseJson(body: string): unknown {
  try {
    return JSON.parse(body);
  } catch {
    return null;
  }
}

/** POST — Catat hasil akhir satu pesan. */
export async function POST(request: Request) {
  return withErrorMapping(async () => {
    if (Number(request.headers.get('content-length') ?? 0) > MAX_BODY_BYTES) {
      throw new ValidationError('Callback terlalu besar');
    }
    const body = await request.text();
    if (!hasValidSignature(body, request.headers.get('x-signature'))) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const parsed = callbackSchema.safeParse(parseJson(body));
    if (!parsed.success) throw new ValidationError('Callback tidak valid');

    const { id, status, error } = parsed.data;
    return ok(unwrap(await resolveRecordWhatsappResultUseCase().execute({
      notificationId: id,
      status,
      error: error ?? null,
    })));
  });
}
