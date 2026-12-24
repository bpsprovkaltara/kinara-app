/**
 * API Route: IKU (Indikator Kinerja Utama)
 *
 * Handles list and create operations for IKU.
 *
 * Aturan otorisasi unit (Fase 0 — Multi-Unit Cascade):
 * - GET: Kepala, Bagian Umum, dan ketua tim aktif dapat membaca. KEPALA Prov melihat unit sendiri + turunan;
 *   KEPALA Kab/Kota hanya unit sendiri.
 * - POST: Hanya KEPALA. Hanya boleh membuat IKU untuk unit sendiri (writeUnitIds).
 */

import { NextRequest, NextResponse } from "next/server";
import {
  CreateIKUSchema,
  IKUFilterSchema,
} from "@/shared/validations/iku.validation";
import { auth } from "@/infrastructure/auth/auth";
import { auditorWriteDenial } from '@/interface-adapters/http/auditor-write-denial';
import { ValidationError } from "@/application/errors/ValidationError";
import { AuthorizationError } from "@/application/errors/AuthorizationError";
import {
  resolveCreateIKUUseCase,
  resolveListIKUUseCase,
} from "@/application/composition/iku";
import { created, ok } from "@/interface-adapters/http/api-response";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { invalidatePlanningViews } from "@/infrastructure/cache/api-cache-invalidation";
import { unitScopeOf, getUnitKerjaIdFromSession } from "@/application/policies/unit-scope-policy";
import { isKepala, canAccessIKU } from "@/application/policies/role-policy";
import { prisma } from "@/infrastructure/database/prisma/client";
import { isKetuaOfAnyActiveTim } from "@/application/policies/team-membership";
import { buildPaginationMeta } from "@/shared/utils/pagination";
import { unwrap } from '@/interface-adapters/http/unwrap';

// GET /api/v1/iku - List IKU with pagination and filters
/** GET — Daftar/filter resource. Membatasi hasil sesuai readUnitIds aktor. */
export async function GET(request: NextRequest) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Ketua tim aktif boleh membaca IKU untuk menyusun RK Ketua; statusnya dari keanggotaan tim.
    const actorPegawaiId = session.user?.pegawai?.id;
    if (!canAccessIKU(session) && !(actorPegawaiId && (await isKetuaOfAnyActiveTim(prisma, actorPegawaiId)))) {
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

    // Batasi hasil berdasarkan unit yang dapat dibaca aktor
    const unitKerjaId = getUnitKerjaIdFromSession(session);
    const scope = await unitScopeOf(prisma, unitKerjaId);

    const useCase = resolveListIKUUseCase();
    const result = unwrap(await useCase.execute({
      filters: {
        ...validation.data,
        // KEPALA Prov melihat semua unit di bawahnya; Kab/Kota hanya unit sendiri
        unitKerjaIds: scope.readUnitIds.length > 0 ? scope.readUnitIds : undefined,
      },
    }));


    const { page, limit } = validation.data;
    return ok(result.data.map((iku) => iku.toJSON()), {
      total: result.total,
      pagination: buildPaginationMeta({ page, limit, total: result.total }),
    });
  });
}

// POST /api/v1/iku - Create new IKU
/** POST — Membuat resource. KEPALA hanya dapat membuat IKU untuk unit sendiri. */
export async function POST(request: NextRequest) {
  return withErrorMapping(async () => {
    const session = await auth();
    const auditorDenial = auditorWriteDenial(session);
    if (auditorDenial) return auditorDenial;
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!isKepala(session)) {
      throw new AuthorizationError("Forbidden");
    }

    const body = await request.json();
    const validation = CreateIKUSchema.safeParse(body);

    if (!validation.success) {
      throw new ValidationError("Validation failed", validation.error.errors);
    }

    // Verifikasi aktor hanya boleh membuat IKU untuk unit kerjanya sendiri
    const actorUnitKerjaId = getUnitKerjaIdFromSession(session);
    const scope = await unitScopeOf(prisma, actorUnitKerjaId);
    const targetUnitKerjaId = validation.data.unitKerjaId ?? actorUnitKerjaId;

    if (!targetUnitKerjaId || !scope.writeUnitIds.includes(targetUnitKerjaId)) {
      throw new AuthorizationError(
        "Tidak berwenang membuat IKU untuk unit kerja lain",
      );
    }

    const useCase = resolveCreateIKUUseCase();
    const result = unwrap(await useCase.execute({
      ...validation.data,
      unitKerjaId: targetUnitKerjaId,
      timId: validation.data.timId ?? undefined,
    }));


    await invalidatePlanningViews();

    return created(result.iku.toJSON());
  });
}
