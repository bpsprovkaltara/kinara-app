/**
 * API Route: Pegawai [id] Toggle Active
 *
 * Handles activating/deactivating a pegawai's user account.
 * Authorization: PPK or ADMIN_HR role required.
 */

import { NextRequest, NextResponse } from "next/server";
import { resolvePegawaiRepository } from "@/application/composition/pegawai";
import { ValidationError } from "@/application/errors/ValidationError";
import { AuthorizationError } from "@/application/errors/AuthorizationError";
import { NotFoundError } from "@/application/errors/NotFoundError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok } from "@/interface-adapters/http/api-response";
import { ToggleActiveSchema } from "@/shared/validations/pegawai.validation";
import { auth } from "@/infrastructure/auth/auth";

type Params = { params: Promise<{ id: string }> };

function hasAdminRole(session: any): boolean {
  const role = session?.user?.pegawai?.role;
  return role === 'PPK' || role === 'ADMIN_HR';
}

/** PATCH — Memperbarui resource. */
export async function PATCH(request: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!hasAdminRole(session)) {
      throw new AuthorizationError("Forbidden");
    }

    const { id } = await params;
    const body = await request.json();
    const validation = ToggleActiveSchema.safeParse(body);

    if (!validation.success) {
      throw new ValidationError("Validation failed", validation.error.errors);
    }

    const repository = resolvePegawaiRepository();
    const pegawai = await repository.findById(id);

    if (!pegawai) {
      throw new NotFoundError("Pegawai tidak ditemukan");
    }

    if (pegawai.deletedAt) {
      throw new ValidationError(
        "Tidak dapat mengubah status pegawai yang sudah dihapus",
      );
    }

    const updated = await repository.toggleActive(id, validation.data.isActive);

    return ok(updated.toJSON());
  });
}
