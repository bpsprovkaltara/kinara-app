/**
 * API Route: IKU (Indikator Kinerja Utama)
 *
 * Handles list and create operations for IKU.
 */

import { NextRequest, NextResponse } from "next/server";
import {
  CreateIKUSchema,
  IKUFilterSchema,
} from "@/shared/validations/iku.validation";
import { auth } from "@/infrastructure/auth/auth";
import { ValidationError } from "@/application/errors/ValidationError";
import { AuthorizationError } from "@/application/errors/AuthorizationError";
import {
  resolveCreateIKUUseCase,
  resolveListIKUUseCase,
} from "@/application/composition/iku";
import { created, ok } from "@/interface-adapters/http/api-response";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { invalidatePlanningViews } from "@/infrastructure/cache/api-cache-invalidation";

function hasAdminRole(session: any): boolean {
  const role = session?.user?.pegawai?.role;
  return role === 'PPK';
}

function canListIKU(session: any): boolean {
  const role = session?.user?.pegawai?.role;
  return ['PPK', 'ADMIN_HR', 'ATASAN'].includes(role);
}

// GET /api/v1/iku - List IKU with pagination and filters
/** GET — Daftar/filter resource. */
export async function GET(request: NextRequest) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!canListIKU(session)) {
      throw new AuthorizationError("Forbidden");
    }

    const searchParams = request.nextUrl.searchParams;
    const filterInput = {
      periodeId: searchParams.get("periodeId") || undefined,
      timId: searchParams.get("timId") || undefined,
      search: searchParams.get("search") || undefined,
      page: searchParams.get("page") || undefined,
      limit: searchParams.get("limit") || undefined,
    };

    const validation = IKUFilterSchema.safeParse(filterInput);
    if (!validation.success) {
      throw new ValidationError("Invalid filters", validation.error.errors);
    }

    const useCase = resolveListIKUUseCase();
    const result = await useCase.execute({ filters: validation.data });

    if (!result.ok) {
      throw result.error;
    }

    return ok(result.value.data.map((iku) => iku.toJSON()), {
      total: result.value.total,
    });
  });
}

// POST /api/v1/iku - Create new IKU
/** POST — Membuat resource. */
export async function POST(request: NextRequest) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!hasAdminRole(session)) {
      throw new AuthorizationError("Forbidden");
    }

    const body = await request.json();
    console.log("[CREATE IKU] Request body:", JSON.stringify(body, null, 2));

    const validation = CreateIKUSchema.safeParse(body);

    if (!validation.success) {
      throw new ValidationError("Validation failed", validation.error.errors);
    }

    console.log(
      "[CREATE IKU] Validation passed:",
      JSON.stringify(validation.data, null, 2),
    );

    const useCase = resolveCreateIKUUseCase();
    const result = await useCase.execute({
      ...validation.data,
      timId: validation.data.timId ?? undefined,
    });

    if (!result.ok) {
      throw result.error;
    }

    await invalidatePlanningViews();

    return created(result.value.iku.toJSON());
  });
}
