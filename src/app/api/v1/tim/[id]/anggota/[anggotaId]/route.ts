/**
 * API Route: Tim Anggota [anggotaId]
 *
 * Handles updating and removing an anggota (member) from a tim.
 */

import { NextRequest, NextResponse } from "next/server";
import {
  resolveUpdateAnggotaTimUseCase,
  resolveRemoveAnggotaTimUseCase,
} from "@/application/composition/tim";
import { ValidationError } from "@/application/errors/ValidationError";
import { AuthorizationError } from "@/application/errors/AuthorizationError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok } from "@/interface-adapters/http/api-response";
import { UpdateAnggotaTimSchema } from "@/shared/validations/tim.validation";
import { auth } from "@/infrastructure/auth/auth";
import { auditorWriteDenial } from '@/interface-adapters/http/auditor-write-denial';
import { NotFoundError } from "@/application/errors/NotFoundError";
import { isKepalaOrUmum } from '@/application/policies/role-policy';
import { isAnggotaOfTim } from '@/application/policies/access-tim-policy';
import { prisma } from '@/infrastructure/database/prisma/client';
import { unwrap } from '@/interface-adapters/http/unwrap';

type Params = { params: Promise<{ id: string; anggotaId: string }> };

// PATCH /api/v1/tim/:id/anggota/:anggotaId
/** PATCH — Memperbarui resource. Hanya Kepala dan UMUM yang diizinkan mengubah keanggotaan tim. */
export async function PATCH(request: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await auth();
    const auditorDenial = auditorWriteDenial(session);
    if (auditorDenial) return auditorDenial;
    if (!session || !session.user?.pegawai) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id, anggotaId } = await params;

    // Gate: hanya KEPALA dan UMUM yang boleh mengubah komposisi tim
    if (!isKepalaOrUmum(session)) {
      throw new AuthorizationError(
        "Forbidden: Hanya Kepala atau Bagian Umum yang dapat mengelola anggota tim",
      );
    }
    // Use case hanya mengenal anggotaId; pastikan record itu milik tim di URL.
    if (!(await isAnggotaOfTim(prisma, anggotaId, id))) {
      throw new NotFoundError("Anggota tim not found");
    }
    const body = await request.json();
    const validation = UpdateAnggotaTimSchema.safeParse(body);

    if (!validation.success) {
      throw new ValidationError("Validation failed", validation.error.errors);
    }

    const useCase = resolveUpdateAnggotaTimUseCase();
    const result = unwrap(await useCase.execute({
      id: anggotaId,
      isKetua: validation.data.isKetua,
    }));


    return ok(result.anggotaTim?.toJSON());
  });
}

// DELETE /api/v1/tim/:id/anggota/:anggotaId
/** DELETE — Menghapus resource (soft delete bila berlaku). Hanya Kepala dan UMUM yang diizinkan menghapus anggota tim. */
export async function DELETE(request: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await auth();
    const auditorDenial = auditorWriteDenial(session);
    if (auditorDenial) return auditorDenial;
    if (!session || !session.user?.pegawai) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id, anggotaId } = await params;

    // Gate: hanya KEPALA dan UMUM yang boleh menghapus anggota tim
    if (!isKepalaOrUmum(session)) {
      throw new AuthorizationError(
        "Forbidden: Hanya Kepala atau Bagian Umum yang dapat menghapus anggota tim",
      );
    }
    if (!(await isAnggotaOfTim(prisma, anggotaId, id))) {
      throw new NotFoundError("Anggota tim not found");
    }

    const useCase = resolveRemoveAnggotaTimUseCase();
    const result = unwrap(await useCase.execute({ id: anggotaId }));


    return ok(null);
  });
}
