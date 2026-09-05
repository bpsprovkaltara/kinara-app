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
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok } from "@/interface-adapters/http/api-response";
import { ValidationError } from "@/application/errors/ValidationError";

// GET /api/v1/periode - List PeriodeKinerja
/** GET — Daftar/filter resource. */
export async function GET(request: NextRequest) {
  return withErrorMapping(async () => {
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
      throw new ValidationError("Validation failed", query.error.issues);
    }

    const { data: periods, total } = await getCachedPeriodeKinerja(query.data);

    return ok(periods, {
      total,
      pagination: buildPaginationMeta({
        page: query.data.page,
        limit: query.data.limit,
        total,
      }),
    });
  });
}
