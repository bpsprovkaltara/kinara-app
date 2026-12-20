/**
 * API Route: POST /api/v1/penugasan-target/[id]/revisi
 *
 * Ketua Tim Kab/Kota mengajukan revisi target nilai penugasan.
 */

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/infrastructure/auth/auth";
import { auditorWriteDenial } from '@/interface-adapters/http/auditor-write-denial';
import {
  PenugasanTargetIdSchema,
  AjukanRevisiPenugasanTargetSchema,
} from "@/shared/validations/penugasan-target.validation";
import { resolveAjukanRevisiPenugasanTargetUseCase } from "@/application/composition/penugasan-target";
import { ValidationError } from "@/application/errors/ValidationError";
import { AuthorizationError } from "@/application/errors/AuthorizationError";
import { ok } from "@/interface-adapters/http/api-response";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { unwrap } from '@/interface-adapters/http/unwrap';

/** POST /api/v1/penugasan-target/[id]/revisi */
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

    const pegawaiId = session.user?.pegawai?.id;
    if (!pegawaiId) {
      throw new AuthorizationError("Pegawai tidak ditemukan di session");
    }

    const { id } = await params;
    const idValidation = PenugasanTargetIdSchema.safeParse({ id });
    if (!idValidation.success) {
      throw new ValidationError("ID tidak valid", idValidation.error.errors);
    }

    const body = await request.json();
    const validation = AjukanRevisiPenugasanTargetSchema.safeParse(body);
    if (!validation.success) {
      throw new ValidationError("Validasi gagal", validation.error.errors);
    }

    const useCase = resolveAjukanRevisiPenugasanTargetUseCase();
    const result = unwrap(await useCase.execute({
      penugasanTargetId: id,
      targetUsulan: validation.data.targetUsulan,
      actorPegawaiId: pegawaiId,
    }));


    return ok(result.penugasanTarget.toJSON());
  });
}
