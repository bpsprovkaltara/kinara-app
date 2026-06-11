/**
 * API Route: PeriodeKinerja
 *
 * Handles list operations for PeriodeKinerja.
 */

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/infrastructure/auth/auth";
import { getCachedPeriodeKinerja } from "@/application/services/cached-data-service";
import { PeriodeListQuerySchema } from "@/shared/validations/periode.validation";
import { buildPaginationMeta } from "@/shared/utils/pagination";

// GET /api/v1/periode - List PeriodeKinerja
/** GET — Daftar/filter resource. */
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const query = PeriodeListQuerySchema.safeParse({
      isActive: request.nextUrl.searchParams.get("isActive") || undefined,
      page: request.nextUrl.searchParams.get('page') || undefined,
      limit: request.nextUrl.searchParams.get('limit') || undefined,
    });

    if (!query.success) {
      return NextResponse.json(
        { error: "Validation failed", details: query.error.errors },
        { status: 400 },
      );
    }

    const { data: periods, total } = await getCachedPeriodeKinerja(query.data);

    return NextResponse.json({
      success: true,
      data: periods,
      total,
      pagination: buildPaginationMeta({
        page: query.data.page,
        limit: query.data.limit,
        total,
      }),
    });
  } catch (error) {
    console.error("Error fetching periode:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
