/**
 * Modul: API POST /api/v1/integrations/kipapp/kirim/prepare
 * Tanggung jawab: Menyusun rencana kirim per triwulan untuk satu atau banyak aktivitas milik
 * pemanggil. Tidak menulis apa pun.
 */

import { NextRequest } from 'next/server';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { parseJsonBody, requirePegawaiWrite } from '@/interface-adapters/http/pegawai-write-request';
import { unwrap } from '@/interface-adapters/http/unwrap';
import { ok } from '@/interface-adapters/http/api-response';
import { resolveKipappKirimService } from '@/application/composition/kipapp';
import { kipappKirimPrepareSchema } from '@/shared/validations/kipapp-kirim.validation';

export async function POST(request: NextRequest) {
  return withErrorMapping(async () => {
    const access = await requirePegawaiWrite();
    if (access.denied) return access.denied;
    const { aktivitasIds } = await parseJsonBody(request, kipappKirimPrepareSchema);
    return ok(unwrap(await resolveKipappKirimService().prepare({ aktivitasIds, pegawaiId: access.pegawaiId })));
  });
}
