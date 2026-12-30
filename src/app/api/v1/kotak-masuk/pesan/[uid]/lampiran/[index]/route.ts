/**
 * Modul: API: /api/v1/kotak-masuk/pesan/[uid]/lampiran/[index]
 * Tanggung jawab: Mengunduh satu lampiran surel milik pegawai yang login. Selalu sebagai
 *   unduhan (attachment) dengan nosniff, agar berkas dari pengirim tidak dijalankan di origin Kinara.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { getPegawaiIdFromSession } from '@/interface-adapters/http/session';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { attachmentDisposition } from '@/interface-adapters/http/content-disposition';
import { NotFoundError } from '@/application/errors/NotFoundError';
import { ValidationError } from '@/application/errors/ValidationError';
import { resolveMailInboxService } from '@/application/composition/mail-inbox';
import {
  KotakMasukAttachmentIndexSchema,
  KotakMasukUidSchema,
} from '@/shared/validations/kotak-masuk.validation';

/** GET — Berkas lampiran sebagai unduhan. */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ uid: string; index: string }> },
) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const pegawaiId = getPegawaiIdFromSession(session);
  if (!pegawaiId) return NextResponse.json({ error: 'Pegawai not found' }, { status: 401 });

  return withErrorMapping(async () => {
    const service = resolveMailInboxService();
    if (!service) throw new NotFoundError('Kotak Masuk belum diaktifkan');
    const raw = await params;
    const uid = KotakMasukUidSchema.safeParse(raw.uid);
    const index = KotakMasukAttachmentIndexSchema.safeParse(raw.index);
    if (!uid.success || !index.success) throw new ValidationError('Validation failed');
    const file = await service.attachment(pegawaiId, uid.data, index.data);
    return new NextResponse(Buffer.from(file.content), {
      status: 200,
      headers: {
        'Content-Type': 'application/octet-stream',
        'Content-Disposition': attachmentDisposition(file.filename),
        'Content-Length': String(file.content.byteLength),
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'private, no-store',
      },
    });
  });
}
