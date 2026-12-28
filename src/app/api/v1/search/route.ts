/**
 * Modul: API: /api/v1/search
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { cacheAside, getCacheVersion } from '@/infrastructure/cache/cache-aside';
import { withApiTelemetry } from '@/interface-adapters/http/with-api-telemetry';
import { resolveGlobalSearchUseCase } from '@/application/composition/search';
import { unwrap } from '@/interface-adapters/http/unwrap';
import { mapErrorToHttp } from '@/interface-adapters/http/map-error-to-http';

/** GET — Daftar/filter resource. */
export async function GET(request: NextRequest) {
  return withApiTelemetry(request, async () => {
    try {
      const session = await auth();
      if (!session) {
        return { response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
      }

      const searchParams = request.nextUrl.searchParams;
      const query = searchParams.get('q') || '';
      const limitParam = Number.parseInt(searchParams.get('limit') || '5', 10);
      const limit = Number.isFinite(limitParam) && limitParam > 0
        ? Math.min(limitParam, 10)
        : 5;

      if (query.trim().length < 2) {
        return {
          response: NextResponse.json({
            success: true,
            data: { proyek: [], kegiatan: [], rkAnggota: [], rkKetua: [], tim: [], pegawai: [], aktivitas: [], bahan: [] },
          }),
        };
      }

      const q = query.trim();

      // Derive scope domain dari session sebelum masuk cacheAside.
      // Fail-closed: tanpa pegawai → '__no_pegawai__' (identik dengan perilaku lama).
      const scope = {
        pegawaiId: session.user?.pegawai?.id ?? '__no_pegawai__',
        role: session.user?.pegawai?.role ?? '',
        unitKerjaId: session.user?.pegawai?.unitKerja?.id ?? null,
      };

      const searchVersion = await getCacheVersion('search');
      const cached = await cacheAside({
        key: [
          // v3: hasil memuat kegiatan dan pemilik aktivitas.
          'search:v3',
          `user:${session.user?.id ?? 'anonymous'}`,
          `pegawai:${session.user?.pegawai?.id ?? 'none'}`,
          `role:${session.user?.pegawai?.role ?? 'none'}`,
          `q:${q.toLowerCase()}`,
          `limit:${limit}`,
          `version:${searchVersion}`,
        ].join(':'),
        ttlSeconds: 60,
        load: async () => {
          return unwrap(await resolveGlobalSearchUseCase().execute({ q, limit, scope }));
        },
      });

      return {
        response: NextResponse.json({
          success: true,
          data: cached.value,
        }),
        cacheStatus: cached.cacheStatus,
      };
    } catch (error) {
      return { response: mapErrorToHttp(error) };
    }
  }, { route: '/api/v1/search', slowMs: 300 });
}
