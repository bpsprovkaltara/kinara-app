/**
 * Modul: API cron digest deadline aktivitas.
 * Tanggung jawab: Klaim ledger dengan advisory lock 91008, lalu kirim FCM setelah lock dilepas.
 * Keamanan: hanya menerima x-cron-secret; endpoint tidak memakai session pengguna.
 */

import { after, NextRequest, NextResponse } from 'next/server';
import { resolveDeadlineNotificationService } from '@/application/composition/deadline-notification';
import { sendWhatsappMessages } from '@/application/composition/whatsapp-message';
import { prisma } from '@/infrastructure/database/prisma/client';
import { isValidCronSecret } from '@/interface-adapters/http/cron-auth';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { withCronAdvisoryLock } from '@/shared/utils/cron-advisory-lock';

/** POST — Klaim digest jatuh tempo besok untuk satker pada jam lokal 08 dan kirim push. */
export async function POST(request: NextRequest) {
  return withErrorMapping(async () => {
    if (!isValidCronSecret(request.headers.get('x-cron-secret'))) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const service = resolveDeadlineNotificationService();
    const locked = await withCronAdvisoryLock(prisma, 91_008, () => service.claim(new Date()));
    if (!locked.acquired) {
      return NextResponse.json({ error: 'Cron job already running' }, { status: 409 });
    }

    // Advisory lock telah dilepas saat callback transaction selesai; FCM tidak menahan koneksi lock.
    const result = await service.deliver(locked.result ?? []);
    // Setelah push: token mati sudah dibersihkan, jadi pemiliknya beralih ke WhatsApp.
    after(sendWhatsappMessages);
    return NextResponse.json({ success: true, data: result });
  });
}
