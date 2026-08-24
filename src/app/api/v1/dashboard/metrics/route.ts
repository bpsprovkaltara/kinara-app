/**
 * API Route: Dashboard Metrics
 *
 * Aggregates live database metrics for the main dashboard dashboard views.
 */

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/infrastructure/auth/auth";
import { cacheAside, getCacheVersion, type CacheStatus } from "@/infrastructure/cache/cache-aside";
import { withApiTelemetry } from "@/interface-adapters/http/with-api-telemetry";
import { resolveGetDashboardMetricsUseCase } from "@/application/composition/dashboard";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { mapErrorToHttp } from "@/interface-adapters/http/map-error-to-http";

/** GET — Daftar/filter resource. */
export async function GET(request: NextRequest) {
  return withApiTelemetry(request, async () => {
  try {
    const session = await auth();
    if (!session) {
      return { response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
    }

    const role = session.user?.pegawai?.role;
    const pegawaiId = session.user?.pegawai?.id;
    const cacheUnitKerjaId = session.user?.pegawai?.unitKerja?.id ?? "none";
    const dashboardVersion = await getCacheVersion("dashboard");
    let cacheStatus: CacheStatus | undefined;

    const cached = await cacheAside({
      key: [
        "dashboard:metrics:v1",
        `user:${session.user?.id ?? "anonymous"}`,
        `pegawai:${pegawaiId ?? "none"}`,
        `role:${role ?? "none"}`,
        `unit:${cacheUnitKerjaId}`,
        `version:${dashboardVersion}`,
      ].join(":"),
      ttlSeconds: 60,
      load: async () => {
        const scope = {
          role,
          pegawaiId,
          unitKerjaId: session.user?.pegawai?.unitKerja?.id || null,
        };
        return unwrap(await resolveGetDashboardMetricsUseCase().execute(scope));
      },
    });

    cacheStatus = cached.cacheStatus;

    return {
      response: NextResponse.json({
        success: true,
        data: cached.value,
      }),
      cacheStatus,
    };

  } catch (error) {
    // Samakan dengan withErrorMapping — DomainError → status HTTP yang benar
    return { response: mapErrorToHttp(error) };
  }
  }, { route: "/api/v1/dashboard/metrics", slowMs: 500 });
}
