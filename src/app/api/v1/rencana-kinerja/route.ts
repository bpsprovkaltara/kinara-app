/**
 * API Route: Rencana Kinerja Hierarchy
 *
 * Returns the full hierarchy: IKU → Tim → RK Ketua → Proyek → RK Anggota
 * Filtered by periodeId (required).
 */

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/infrastructure/auth/auth";
import { cacheAside, getCacheVersion, type CacheStatus } from "@/infrastructure/cache/cache-aside";
import { withApiTelemetry } from "@/interface-adapters/http/with-api-telemetry";
import { resolveGetRencanaKinerjaHierarchyUseCase } from "@/application/composition/rencana-kinerja";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";

// GET /api/v1/rencana-kinerja?periodeId=...
/** GET — Daftar/filter resource. */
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
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }

      const searchParams = request.nextUrl.searchParams;
      const periodeId = searchParams.get("periodeId");

      if (!periodeId) {
        return NextResponse.json(
          { error: "periodeId is required" },
          { status: 400 },
        );
      }

      const version = await getCacheVersion("rencana-kinerja");
      const cached = await cacheAside({
        key: [
          "rencana-kinerja:v1",
          `user:${session.user?.id ?? "anonymous"}`,
          `pegawai:${session.user?.pegawai?.id ?? "none"}`,
          `role:${session.user?.pegawai?.role ?? "none"}`,
          `periode:${periodeId}`,
          `version:${version}`,
        ].join(":"),
        ttlSeconds: 120,
        load: async () => {
          const result = await resolveGetRencanaKinerjaHierarchyUseCase().execute({ periodeId });
          return unwrap(result);
        },
      });
      cacheStatus = cached.cacheStatus;

      return NextResponse.json({
        success: true,
        data: cached.value,
        total: cached.value.length,
      });
    });

    return { response, cacheStatus };
  }, { route: "/api/v1/rencana-kinerja", slowMs: 500 });
}
