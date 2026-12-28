/**
 * Modul: API cron pengiriman ulang WhatsApp.
 * Tanggung jawab: Mengirim pesan yang tertunda ke new-reminder. Aman tumpang tindih karena klaim memakai SKIP LOCKED.
 * Keamanan: hanya menerima x-cron-secret; endpoint tidak memakai session pengguna.
 */

import { NextRequest, NextResponse } from 'next/server';
import { resolveSendWhatsappMessagesUseCase } from '@/application/composition/whatsapp-message';
import { isValidCronSecret } from '@/interface-adapters/http/cron-auth';
import { ok } from '@/interface-adapters/http/api-response';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';

/** POST — Kirim pesan WhatsApp yang jatuh tempo. */
export async function POST(request: NextRequest) {
  return withErrorMapping(async () => {
    if (!isValidCronSecret(request.headers.get('x-cron-secret'))) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const summary = await resolveSendWhatsappMessagesUseCase().execute();
    return ok(summary ? { configured: true, ...summary } : { configured: false });
  });
}
