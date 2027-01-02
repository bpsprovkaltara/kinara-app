/**
 * Modul: API /api/v1/aktivitas/[id]/rk-skp
 * Tanggung jawab: Pilihan RK di SKP pemanggil untuk tiap triwulan aktivitas (GET) dan penyimpanannya
 * (PATCH). Untuk aktivitas pada RK tim, yang disimpan adalah pasangan RK tim dengan RK SKP.
 */

import { NextRequest } from 'next/server';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { parseJsonBody, requirePegawaiWrite } from '@/interface-adapters/http/pegawai-write-request';
import { unwrap } from '@/interface-adapters/http/unwrap';
import { ok } from '@/interface-adapters/http/api-response';
import { invalidatePlanningViews } from '@/infrastructure/cache/api-cache-invalidation';
import { resolveKipappKirimService } from '@/application/composition/kipapp';
import { pilihRkSkpSchema } from '@/shared/validations/kipapp-kirim.validation';

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const access = await requirePegawaiWrite();
    if (access.denied) return access.denied;
    const { id } = await params;
    return ok(
      unwrap(await resolveKipappKirimService().listRkSkp({ aktivitasId: id, pegawaiId: access.pegawaiId })),
    );
  });
}

export async function PATCH(request: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const access = await requirePegawaiWrite();
    if (access.denied) return access.denied;
    const { id } = await params;
    const input = await parseJsonBody(request, pilihRkSkpSchema);
    const summary = unwrap(
      await resolveKipappKirimService().pilihRkSkp({ ...input, aktivitasId: id, pegawaiId: access.pegawaiId }),
    );
    await invalidatePlanningViews();
    return ok(summary);
  });
}
