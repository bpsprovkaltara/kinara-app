/**
 * Modul: API: /api/v1/kotak-masuk/pesan
 * Tanggung jawab: Daftar surel INBOX milik pegawai yang login (terbaru dulu, berhalaman).
 *   Isi surel tidak disimpan di Kinara; setiap permintaan membaca langsung dari server IMAP.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { getPegawaiIdFromSession } from '@/interface-adapters/http/session';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { ok } from '@/interface-adapters/http/api-response';
import { NotFoundError } from '@/application/errors/NotFoundError';
import { ValidationError } from '@/application/errors/ValidationError';
import { resolveMailInboxService } from '@/application/composition/mail-inbox';
import { buildPaginationMeta } from '@/shared/utils/pagination';
import { KotakMasukListQuerySchema } from '@/shared/validations/kotak-masuk.validation';

/** GET — Daftar surel; `?unread=1` hanya yang belum dibaca, `?q=` mencari perihal atau pengirim. */
export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const pegawaiId = getPegawaiIdFromSession(session);
  if (!pegawaiId) return NextResponse.json({ error: 'Pegawai not found' }, { status: 401 });

  return withErrorMapping(async () => {
    const service = resolveMailInboxService();
    if (!service) throw new NotFoundError('Kotak Masuk belum diaktifkan');
    const sp = request.nextUrl.searchParams;
    const query = KotakMasukListQuerySchema.safeParse({
      page: sp.get('page') || undefined,
      limit: sp.get('limit') || undefined,
      unread: sp.get('unread') || undefined,
      q: sp.get('q') || undefined,
    });
    if (!query.success) throw new ValidationError('Validation failed', query.error.errors);

    const result = await service.list(pegawaiId, {
      page: query.data.page,
      limit: query.data.limit,
      unreadOnly: query.data.unread,
      search: query.data.q,
    });
    const response = ok(result.items, {
      total: result.total,
      unreadCount: result.unreadCount,
      pagination: buildPaginationMeta({ page: query.data.page, limit: query.data.limit, total: result.total }),
    });
    response.headers.set('Cache-Control', 'private, no-store');
    return response;
  });
}
