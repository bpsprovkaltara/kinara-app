/**
 * Modul: API POST /api/v1/integrations/kipapp/kirim/receipt
 * Tanggung jawab: Mencatat hasil kirim satu triwulan segera sesudah ekstensi selesai.
 */

import { NextRequest } from 'next/server';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { parseJsonBody, requirePegawaiWrite } from '@/interface-adapters/http/pegawai-write-request';
import { unwrap } from '@/interface-adapters/http/unwrap';
import { ok } from '@/interface-adapters/http/api-response';
import { resolveKipappKirimService } from '@/application/composition/kipapp';
import { kipappKirimReceiptSchema } from '@/shared/validations/kipapp-kirim.validation';

export async function POST(request: NextRequest) {
  return withErrorMapping(async () => {
    const access = await requirePegawaiWrite();
    if (access.denied) return access.denied;
    const input = await parseJsonBody(request, kipappKirimReceiptSchema);
    return ok(unwrap(await resolveKipappKirimService().recordReceipt({ ...input, pegawaiId: access.pegawaiId })));
  });
}
