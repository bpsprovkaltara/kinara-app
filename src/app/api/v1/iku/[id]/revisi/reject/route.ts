/**
 * API Route: POST /api/v1/iku/[id]/revisi/reject
 *
 * KEPALA Prov menolak usulan revisi target IKU anak.
 * Efek: target tetap, targetUsulan dibersihkan, status DITOLAK.
 */

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/infrastructure/auth/auth";
import { auditorWriteDenial } from '@/interface-adapters/http/auditor-write-denial';
import { IKUIdSchema } from "@/shared/validations/iku.validation";
import { resolveRejectRevisiTargetIKUUseCase } from "@/application/composition/iku";
import { ValidationError } from "@/application/errors/ValidationError";
import { AuthorizationError } from "@/application/errors/AuthorizationError";
import { ok } from "@/interface-adapters/http/api-response";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { getUnitKerjaIdFromSession } from "@/application/policies/unit-scope-policy";
import { unwrap } from '@/interface-adapters/http/unwrap';
import { isKepala, isSuperAdmin } from '@/application/policies/role-policy';

/** POST /api/v1/iku/[id]/revisi/reject — KEPALA Prov tolak revisi target IKU */
export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  return withErrorMapping(async () => {
    const session = await auth();
    const auditorDenial = auditorWriteDenial(session);
    if (auditorDenial) return auditorDenial;
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Hanya Kepala yang boleh menolak revisi
    if (!isKepala(session)) {
      throw new AuthorizationError("Hanya Kepala yang dapat menolak revisi target IKU");
    }

    const unitKerjaId = getUnitKerjaIdFromSession(session);
    if (!unitKerjaId) {
      throw new AuthorizationError("Unit kerja tidak ditemukan di session");
    }

    const { id } = await params;
    const idValidation = IKUIdSchema.safeParse({ id });
    if (!idValidation.success) {
      throw new ValidationError("ID tidak valid", idValidation.error.errors);
    }

    const useCase = resolveRejectRevisiTargetIKUUseCase();
    const result = unwrap(await useCase.execute({
      ikuId: id,
      actorUnitKerjaId: unitKerjaId,
      actorSemuaSatker: isSuperAdmin(session),
    }));


    return ok(result.iku.toJSON());
  });
}
