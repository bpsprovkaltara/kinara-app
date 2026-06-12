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
import { hasAdminRole } from "@/shared/utils/has-admin-role";

type Params = { params: Promise<{ id: string; anggotaId: string }> };

// PATCH /api/v1/tim/:id/anggota/:anggotaId
/** PATCH — Memperbarui resource. Hanya PPK dan ADMIN_HR yang diizinkan mengubah keanggotaan tim. */
export async function PATCH(request: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session || !session.user?.pegawai) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { anggotaId } = await params;

    // Gate: hanya PPK dan ADMIN_HR yang boleh mengubah komposisi tim
    if (!hasAdminRole(session)) {
      throw new AuthorizationError(
        "Forbidden: Hanya PPK atau ADMIN_HR yang dapat mengelola anggota tim",
      );
    }
    const body = await request.json();
    const validation = UpdateAnggotaTimSchema.safeParse(body);

    if (!validation.success) {
      throw new ValidationError("Validation failed", validation.error.errors);
    }

    const useCase = resolveUpdateAnggotaTimUseCase();
    const result = await useCase.execute({
      id: anggotaId,
      isKetua: validation.data.isKetua,
    });

    if (!result.success) {
      throw new ValidationError(result.error ?? "Gagal memperbarui anggota tim");
    }

    return ok(result.anggotaTim?.toJSON());
  });
}

// DELETE /api/v1/tim/:id/anggota/:anggotaId
/** DELETE — Menghapus resource (soft delete bila berlaku). Hanya PPK dan ADMIN_HR yang diizinkan menghapus anggota tim. */
export async function DELETE(request: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session || !session.user?.pegawai) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { anggotaId } = await params;

    // Gate: hanya PPK dan ADMIN_HR yang boleh menghapus anggota tim
    if (!hasAdminRole(session)) {
      throw new AuthorizationError(
        "Forbidden: Hanya PPK atau ADMIN_HR yang dapat menghapus anggota tim",
      );
    }

    const useCase = resolveRemoveAnggotaTimUseCase();
    const result = await useCase.execute({ id: anggotaId });

    if (!result.success) {
      throw new ValidationError(result.error ?? "Gagal menghapus anggota tim");
    }

    return ok(null);
  });
}
