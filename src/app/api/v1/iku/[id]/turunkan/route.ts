/**
 * API Route: POST /api/v1/iku/[id]/turunkan
 *
 * KEPALA Prov menurunkan IKU ke semua satker Kab/Kota turunan.
 * Idempoten: Kab/Kota yang sudah punya IKU anak di-skip.
 */

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/infrastructure/auth/auth";
import { auditorWriteDenial } from '@/interface-adapters/http/auditor-write-denial';
import { IKUIdSchema } from "@/shared/validations/iku.validation";
import { resolveTurunkanIKUUseCase } from "@/application/composition/iku";
import { ValidationError } from "@/application/errors/ValidationError";
import { AuthorizationError } from "@/application/errors/AuthorizationError";
import { ok } from "@/interface-adapters/http/api-response";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { getUnitKerjaIdFromSession } from "@/application/policies/unit-scope-policy";
import { unwrap } from '@/interface-adapters/http/unwrap';
import { isKepala, isSuperAdmin } from '@/application/policies/role-policy';

/** POST /api/v1/iku/[id]/turunkan — Turunkan IKU induk ke semua Kab/Kota */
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

    // Hanya Kepala yang boleh menurunkan IKU
    if (!isKepala(session)) {
      throw new AuthorizationError("Hanya Kepala yang dapat menurunkan IKU");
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

    const useCase = resolveTurunkanIKUUseCase();
    const result = unwrap(await useCase.execute({
      ikuId: id,
      actorPegawaiId: pegawaiId,
      actorUnitKerjaId: unitKerjaId,
      actorSemuaSatker: isSuperAdmin(session),
    }));


    return ok(
      {
        created: result.created.map((iku) => iku.toJSON()),
        skipped: result.skipped,
      },
      { message: `Berhasil menurunkan IKU ke ${result.created.length} satker, ${result.skipped} dilewati` },
    );
  });
}
