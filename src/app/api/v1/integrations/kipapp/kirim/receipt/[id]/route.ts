/**
 * Modul: API DELETE /api/v1/integrations/kipapp/kirim/receipt/[id]
 * Tanggung jawab: Menutup resi milik pemanggil sesudah Pelaksanaannya hilang dari KIPAPP.
 */

import { NextRequest } from 'next/server';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { requirePegawaiWrite } from '@/interface-adapters/http/pegawai-write-request';
import { unwrap } from '@/interface-adapters/http/unwrap';
import { noContent } from '@/interface-adapters/http/api-response';
import { resolveKipappKirimService } from '@/application/composition/kipapp';

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return withErrorMapping(async () => {
    const access = await requirePegawaiWrite();
    if (access.denied) return access.denied;
    const { id } = await params;
    unwrap(await resolveKipappKirimService().closeReceipt({ receiptId: id, pegawaiId: access.pegawaiId }));
    return noContent();
  });
}
