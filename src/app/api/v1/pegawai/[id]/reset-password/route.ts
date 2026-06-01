/**
 * API Route: Pegawai [id] Reset Password
 *
 * Handles admin-initiated password reset for a pegawai's user account.
 * Authorization: PPK or ADMIN_HR role required.
 */

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaPegawaiRepository } from "@/infrastructure/database/repositories/PrismaPegawaiRepository";
import { resetPasswordSchema } from "@/shared/validations/pegawai.validation";
import { hashPassword } from "@/shared/utils/password";
import { auth } from "@/infrastructure/auth/auth";

type Params = { params: Promise<{ id: string }> };

function hasAdminRole(session: any): boolean {
  const role = session?.user?.pegawai?.role;
  return role === "PPK" || role === "ADMIN_HR";
}

/** PATCH — Memperbarui resource. */
export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!hasAdminRole(session)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { id } = await params;
    const body = await request.json();
    const validation = resetPasswordSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: "Validation failed", details: validation.error.errors },
        { status: 400 },
      );
    }

    const repository = new PrismaPegawaiRepository(prisma);
    const pegawai = await repository.findById(id);

    if (!pegawai) {
      return NextResponse.json({ error: "Pegawai tidak ditemukan" }, { status: 404 });
    }

    if (pegawai.deletedAt) {
      return NextResponse.json(
        { error: "Tidak dapat mereset password pegawai yang sudah dihapus" },
        { status: 400 },
      );
    }

    const hashed = await hashPassword(validation.data.newPassword);
    await repository.resetPassword(id, hashed);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error resetting pegawai password:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
