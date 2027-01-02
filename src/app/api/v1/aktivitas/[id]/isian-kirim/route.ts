/**
 * Modul: API PATCH /api/v1/aktivitas/[id]/isian-kirim
 * Tanggung jawab: Tanda siap kirim, capaian, progres, dan pilihan capaian SKP milik pemanggil.
 */

import { NextRequest } from 'next/server';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { parseJsonBody, requirePegawaiWrite } from '@/interface-adapters/http/pegawai-write-request';
import { unwrap } from '@/interface-adapters/http/unwrap';
import { ok } from '@/interface-adapters/http/api-response';
import { resolveKipappKirimService } from '@/application/composition/kipapp';
import { isianKirimSchema } from '@/shared/validations/kipapp-kirim.validation';

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return withErrorMapping(async () => {
    const access = await requirePegawaiWrite();
    if (access.denied) return access.denied;
    const { id } = await params;
    const input = await parseJsonBody(request, isianKirimSchema);
    return ok(
      unwrap(await resolveKipappKirimService().saveIsian({ ...input, aktivitasId: id, pegawaiId: access.pegawaiId })),
    );
  });
}
