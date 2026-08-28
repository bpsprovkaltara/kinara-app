/**
 * Modul: API: /api/v1/search
 * Tanggung jawab: Route handler REST; auth + validasi + use case + cache.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { cacheAside, getCacheVersion, type CacheStatus } from '@/infrastructure/cache/cache-aside';
import { withApiTelemetry } from '@/interface-adapters/http/with-api-telemetry';
import { resolveGlobalSearchUseCase } from '@/application/composition/search';
import { unwrap } from '@/interface-adapters/http/unwrap';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';

/** GET — Pencarian global ter-cache. */
export async function GET(request: NextRequest) {
  // withErrorMapping di dalam telemetry agar respons error tetap mendapat
  // header Server-Timing (perilaku identik dengan try/catch lama).
  return withApiTelemetry(request, async () => {
    let cacheStatus: CacheStatus | undefined;

    const response = await withErrorMapping(async () => {
      const session = await auth();
      if (!session) {
        // Body {error} polos adalah kontrak snapshot plan 009 — tidak di-throw
        // ke mapErrorToHttp yang akan menambah field code.
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      }

      const searchParams = request.nextUrl.searchParams;
      const query = searchParams.get('q') || '';
      const limitParam = Number.parseInt(searchParams.get('limit') || '5', 10);
      const limit = Number.isFinite(limitParam) && limitParam > 0
        ? Math.min(limitParam, 10)
        : 5;

      if (query.trim().length < 2) {
        return NextResponse.json({
          success: true,
          data: { proyek: [], rkAnggota: [], rkKetua: [], tim: [], pegawai: [], aktivitas: [] },
        });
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
          'search:v1',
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
      cacheStatus = cached.cacheStatus;

      return NextResponse.json({
        success: true,
        data: cached.value,
      });
    });

    return { response, cacheStatus };
  }, { route: '/api/v1/search', slowMs: 300 });
}
