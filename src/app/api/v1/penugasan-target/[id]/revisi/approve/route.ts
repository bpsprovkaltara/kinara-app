/**
 * API Route: POST /api/v1/penugasan-target/[id]/revisi/approve
 *
 * Ketua Tim Prov menyetujui revisi target penugasan.
 */

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/infrastructure/auth/auth";
import { PenugasanTargetIdSchema } from "@/shared/validations/penugasan-target.validation";
import { resolveApprovePenugasanTargetUseCase } from "@/application/composition/penugasan-target";
import { ValidationError } from "@/application/errors/ValidationError";
import { AuthorizationError } from "@/application/errors/AuthorizationError";
import { ok } from "@/interface-adapters/http/api-response";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";

/** POST /api/v1/penugasan-target/[id]/revisi/approve */
export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  return withErrorMapping(async () => {
    const session = await auth();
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

    const useCase = resolveApprovePenugasanTargetUseCase();
    const result = await useCase.execute({
      penugasanTargetId: id,
      actorPegawaiId: pegawaiId,
    });

    if (!result.ok) {
      throw result.error;
    }

    return ok(result.value.penugasanTarget.toJSON());
  });
}
