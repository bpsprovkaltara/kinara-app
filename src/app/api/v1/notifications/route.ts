/**
 * Modul: API: /api/v1/notifications
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { auditorWriteDenial } from '@/interface-adapters/http/auditor-write-denial';
import { buildPaginationMeta, normalizePagination } from '@/shared/utils/pagination';
import {
  resolveListNotificationsUseCase,
  resolveMarkAllNotificationsReadUseCase,
} from '@/application/composition/notification';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { ok } from '@/interface-adapters/http/api-response';
import { unwrap } from '@/interface-adapters/http/unwrap';

// GET /api/v1/notifications - Get current user notifications
/** GET — Daftar/filter resource. */
export async function GET(request: NextRequest) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { page, limit } = normalizePagination(request.nextUrl.searchParams, {
      defaultLimit: 10,
      maxLimit: 50,
    });

    // Badge membutuhkan jumlah unread global, sementara popover cukup mengambil item terbaru.
    const result = unwrap(
      await resolveListNotificationsUseCase().execute({
        userId: session.user.id,
        skip: (page - 1) * limit,
        take: limit,
      }),
    );

    return ok(result.data.map((n) => n.toJSON()), {
      total: result.total,
      unreadCount: result.unreadCount,
      pagination: buildPaginationMeta({ page, limit, total: result.total }),
    });
  });
}

// PATCH /api/v1/notifications - Mark all notifications as read
/** PATCH — Memperbarui resource. */
export async function PATCH(_request: NextRequest) {
  return withErrorMapping(async () => {
    const session = await auth();
    const auditorDenial = auditorWriteDenial(session);
    if (auditorDenial) return auditorDenial;
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const result = unwrap(
      await resolveMarkAllNotificationsReadUseCase().execute({ userId: session.user.id }),
    );

    return ok({ count: result.count });
  });
}
