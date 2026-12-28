/**
 * API Route: POST /api/v1/iku/[id]/revisi
 *
 * KEPALA Kab/Kota mengajukan revisi target IKU anak.
 * Status berubah ke USULAN_REVISI, targetUsulan diisi.
 */

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/infrastructure/auth/auth";
import { auditorWriteDenial } from '@/interface-adapters/http/auditor-write-denial';
import { IKUIdSchema } from "@/shared/validations/iku.validation";
import { resolveAjukanRevisiTargetIKUUseCase } from "@/application/composition/iku";
import { ValidationError } from "@/application/errors/ValidationError";
import { AuthorizationError } from "@/application/errors/AuthorizationError";
import { ok } from "@/interface-adapters/http/api-response";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { getUnitKerjaIdFromSession } from "@/application/policies/unit-scope-policy";
import { z } from "zod";
import { unwrap } from '@/interface-adapters/http/unwrap';
import { isKepala, isSuperAdmin } from '@/application/policies/role-policy';

const AjukanRevisiSchema = z.object({
  targetUsulan: z
    .number()
    .min(0, "Target usulan harus >= 0")
    .max(100, "Target usulan harus <= 100"),
});

/** POST /api/v1/iku/[id]/revisi — Kab/Kota ajukan revisi target IKU */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  return withErrorMapping(async () => {
    const session = await auth();
    const auditorDenial = auditorWriteDenial(session);
    if (auditorDenial) return auditorDenial;
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Hanya Kepala yang boleh mengajukan revisi
    if (!isKepala(session)) {
      throw new AuthorizationError("Hanya Kepala yang dapat mengajukan revisi target IKU");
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

    const body = await request.json();
    const validation = AjukanRevisiSchema.safeParse(body);
    if (!validation.success) {
      throw new ValidationError("Validasi gagal", validation.error.errors);
    }

    const useCase = resolveAjukanRevisiTargetIKUUseCase();
    const result = unwrap(await useCase.execute({
      ikuId: id,
      targetUsulan: validation.data.targetUsulan,
      actorUnitKerjaId: unitKerjaId,
      actorSemuaSatker: isSuperAdmin(session),
    }));


    return ok(result.iku.toJSON());
  });
}
