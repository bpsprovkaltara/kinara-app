/**
 * API Route: POST /api/v1/iku/[id]/revisi/approve
 *
 * KEPALA Prov menyetujui usulan revisi target IKU anak.
 * Efek: target := targetUsulan, status DISETUJUI.
 */

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/infrastructure/auth/auth";
import { auditorWriteDenial } from '@/interface-adapters/http/auditor-write-denial';
import { IKUIdSchema } from "@/shared/validations/iku.validation";
import { resolveApproveRevisiTargetIKUUseCase } from "@/application/composition/iku";
import { ValidationError } from "@/application/errors/ValidationError";
import { AuthorizationError } from "@/application/errors/AuthorizationError";
import { ok } from "@/interface-adapters/http/api-response";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { getUnitKerjaIdFromSession } from "@/application/policies/unit-scope-policy";
import { unwrap } from '@/interface-adapters/http/unwrap';
import { isKepala, isSuperAdmin } from '@/application/policies/role-policy';

/** POST /api/v1/iku/[id]/revisi/approve — KEPALA Prov setujui revisi target IKU */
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

    // Hanya Kepala yang boleh menyetujui revisi
    if (!isKepala(session)) {
      throw new AuthorizationError("Hanya Kepala yang dapat menyetujui revisi target IKU");
    }

    const pegawaiId = session.user?.pegawai?.id;
    if (!pegawaiId) {
      throw new AuthorizationError("Pegawai tidak ditemukan di session");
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

    const useCase = resolveApproveRevisiTargetIKUUseCase();
    const result = unwrap(await useCase.execute({
      ikuId: id,
      actorPegawaiId: pegawaiId,
      actorUnitKerjaId: unitKerjaId,
      actorSemuaSatker: isSuperAdmin(session),
    }));


    return ok(result.iku.toJSON());
  });
}
