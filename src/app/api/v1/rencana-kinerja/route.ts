/**
 * API Route: Rencana Kinerja Hierarchy
 *
 * Returns the full hierarchy: IKU → Tim → RK Ketua → Proyek → RK Anggota
 * Filtered by periodeId (required).
 */

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/infrastructure/auth/auth";
import { cacheAside, getCacheVersion } from "@/infrastructure/cache/cache-aside";
import { withApiTelemetry } from "@/interface-adapters/http/with-api-telemetry";
import { resolveGetRencanaKinerjaHierarchyUseCase } from "@/application/composition/rencana-kinerja";
import { unwrap } from "@/interface-adapters/http/unwrap";

// GET /api/v1/rencana-kinerja?periodeId=...
/** GET — Daftar/filter resource. */
export async function GET(request: NextRequest) {
  return withApiTelemetry(request, async () => {
  try {
    const session = await auth();
    if (!session) {
      return { response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
    }

    const searchParams = request.nextUrl.searchParams;
    const periodeId = searchParams.get("periodeId");

    if (!periodeId) {
      return { response: NextResponse.json(
        { error: "periodeId is required" },
        { status: 400 },
      ) };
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

    return {
      response: NextResponse.json({
      success: true,
      data: cached.value,
      total: cached.value.length,
      }),
      cacheStatus: cached.cacheStatus,
    };
  } catch (error) {
    console.error("Error fetching rencana kinerja hierarchy:", error);
    return { response: NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    ) };
  }
  }, { route: "/api/v1/rencana-kinerja", slowMs: 500 });
}
