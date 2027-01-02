/**
 * Modul: API PATCH /api/v1/integrations/kipapp/skp/pasangan
 * Tanggung jawab: Konfirmasi pasangan RK Utama di SKP pemanggil dengan RK timnya.
 */

import { NextRequest } from 'next/server';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { parseJsonBody, requirePegawaiWrite } from '@/interface-adapters/http/pegawai-write-request';
import { unwrap } from '@/interface-adapters/http/unwrap';
import { noContent } from '@/interface-adapters/http/api-response';
import { resolveKipappKirimService } from '@/application/composition/kipapp';
import { pasanganRkSchema } from '@/shared/validations/kipapp-kirim.validation';

export async function PATCH(request: NextRequest) {
  return withErrorMapping(async () => {
    const access = await requirePegawaiWrite();
    if (access.denied) return access.denied;
    const input = await parseJsonBody(request, pasanganRkSchema);
    unwrap(await resolveKipappKirimService().setPasangan({ ...input, pegawaiId: access.pegawaiId }));
    return noContent();
  });
}
