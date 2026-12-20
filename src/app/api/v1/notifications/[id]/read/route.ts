/**
 * Modul: API: /api/v1/notifications/[id]/read
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { auditorWriteDenial } from '@/interface-adapters/http/auditor-write-denial';
import { resolveMarkNotificationReadUseCase } from '@/application/composition/notification';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { ok } from '@/interface-adapters/http/api-response';
import { unwrap } from '@/interface-adapters/http/unwrap';

type Params = { params: Promise<{ id: string }> };

// PATCH /api/v1/notifications/:id/read - Mark specific notification as read
/** PATCH — Memperbarui resource. */
export async function PATCH(request: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await auth();
    const auditorDenial = auditorWriteDenial(session);
    if (auditorDenial) return auditorDenial;
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;

    // Cek keberadaan (404) lalu kepemilikan (403) dilakukan di dalam use case.
    const updated = unwrap(
      await resolveMarkNotificationReadUseCase().execute({ id, userId: session.user.id }),
    );

    return ok(updated.toJSON());
  });
}
