/**
 * Modul: API: /api/v1/kotak-masuk/pesan/[uid]
 * Tanggung jawab: Isi satu surel INBOX milik pegawai yang login. Membuka surel
 *   menandainya terbaca di server surel; HTML dikirim mentah dan disanitasi di tampilan.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { getPegawaiIdFromSession } from '@/interface-adapters/http/session';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { ok } from '@/interface-adapters/http/api-response';
import { NotFoundError } from '@/application/errors/NotFoundError';
import { ValidationError } from '@/application/errors/ValidationError';
import { resolveMailInboxService } from '@/application/composition/mail-inbox';
import { KotakMasukUidSchema } from '@/shared/validations/kotak-masuk.validation';

/** GET — Detail surel: pengirim, penerima, perihal, isi, dan daftar lampiran. */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ uid: string }> }) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const pegawaiId = getPegawaiIdFromSession(session);
  if (!pegawaiId) return NextResponse.json({ error: 'Pegawai not found' }, { status: 401 });

  return withErrorMapping(async () => {
    const service = resolveMailInboxService();
    if (!service) throw new NotFoundError('Kotak Masuk belum diaktifkan');
    const uid = KotakMasukUidSchema.safeParse((await params).uid);
    if (!uid.success) throw new ValidationError('Validation failed', uid.error.errors);
    const response = ok(await service.read(pegawaiId, uid.data));
    response.headers.set('Cache-Control', 'private, no-store');
    return response;
  });
}
