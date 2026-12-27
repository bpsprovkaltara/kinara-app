/**
 * API Route: Pegawai [id] Reset Password
 *
 * Handles admin-initiated password reset for a pegawai's user account.
 * Authorization: KEPALA or UMUM role required.
 */

import { NextRequest, NextResponse } from "next/server";
import { resolvePegawaiRepository } from "@/application/composition/pegawai";
import { ValidationError } from "@/application/errors/ValidationError";
import { AuthorizationError } from "@/application/errors/AuthorizationError";
import { NotFoundError } from "@/application/errors/NotFoundError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { resetPasswordSchema } from "@/shared/validations/pegawai.validation";
import { resolvePasswordHasher } from "@/application/composition/auth";
import { auth } from "@/infrastructure/auth/auth";
import { auditorWriteDenial } from '@/interface-adapters/http/auditor-write-denial';
import { assertCanManageRoles, isKepalaOrUmum } from "@/application/policies/role-policy";

type Params = { params: Promise<{ id: string }> };

/** PATCH — Memperbarui resource. */
export async function PATCH(request: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await auth();
    const auditorDenial = auditorWriteDenial(session);
    if (auditorDenial) return auditorDenial;
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!isKepalaOrUmum(session)) {
      throw new AuthorizationError("Forbidden");
    }

    const { id } = await params;
    const body = await request.json();
    const validation = resetPasswordSchema.safeParse(body);

    if (!validation.success) {
      throw new ValidationError("Validation failed", validation.error.errors);
    }

    const repository = resolvePegawaiRepository();
    const pegawai = await repository.findById(id);

    // findById sudah memfilter deletedAt: null — pegawai terhapus berakhir 404 di sini.
    if (!pegawai) {
      throw new NotFoundError("Pegawai tidak ditemukan");
    }
    assertCanManageRoles(session, pegawai.role);

    const hashed = await resolvePasswordHasher().hash(validation.data.newPassword);
    await repository.resetPassword(id, hashed);

    return NextResponse.json({ success: true });
  });
}
