/**
 * API Route: Tim Anggota [anggotaId]
 *
 * Handles updating and removing an anggota (member) from a tim.
 */

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaAnggotaTimRepository } from "@/infrastructure/database/repositories/PrismaAnggotaTimRepository";
import { PrismaPegawaiRepository } from "@/infrastructure/database/repositories/PrismaPegawaiRepository";
import { RemoveAnggotaTimUseCase } from "@/core/use-cases/tim/RemoveAnggotaTim";
import { UpdateAnggotaTimUseCase } from "@/core/use-cases/tim/UpdateAnggotaTim";
import { UpdateAnggotaTimSchema } from "@/shared/validations/tim.validation";
import { auth } from "@/infrastructure/auth/auth";
import { isKetuaTim } from "@/shared/utils/check-authorization";

type Params = { params: Promise<{ id: string; anggotaId: string }> };

// PATCH /api/v1/tim/:id/anggota/:anggotaId
/** PATCH — Memperbarui resource. */
export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session || !session.user?.pegawai) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id: timId, anggotaId } = await params;

    const role = session.user.pegawai.role;
    const pegawaiId = session.user.pegawai.id;
    
    const isAuthorized = ['PPK', 'ADMIN_HR', 'ATASAN'].includes(role);
    const isKetua = await isKetuaTim(prisma, pegawaiId, timId);

    if (!isAuthorized && !isKetua) {
      return NextResponse.json(
        { error: "Forbidden: Hanya Admin, Admin HR, atau Ketua Tim yang dapat mengelola anggota" },
        { status: 403 }
      );
    }
    const body = await request.json();
    const validation = UpdateAnggotaTimSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: "Validation failed", details: validation.error.errors },
        { status: 400 },
      );
    }

    const repository = new PrismaAnggotaTimRepository(prisma);
    const pegawaiRepository = new PrismaPegawaiRepository(prisma);
    const useCase = new UpdateAnggotaTimUseCase(repository, pegawaiRepository);
    const result = await useCase.execute({
      id: anggotaId,
      isKetua: validation.data.isKetua,
    });

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      data: result.anggotaTim?.toJSON(),
    });
  } catch (error) {
    console.error("[PATCH anggota] Unexpected error:", error);
    return NextResponse.json(
      {
        error: "Internal server error",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 },
    );
  }
}

// DELETE /api/v1/tim/:id/anggota/:anggotaId
/** DELETE — Menghapus resource (soft delete bila berlaku). */
export async function DELETE(request: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session || !session.user?.pegawai) {
      console.error("[DELETE anggota] Unauthorized - no session");
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id: timId, anggotaId } = await params;

    const role = session.user.pegawai.role;
    const currentPegawaiId = session.user.pegawai.id;
    
    const isAuthorized = ['PPK', 'ADMIN_HR', 'ATASAN'].includes(role);
    const isKetua = await isKetuaTim(prisma, currentPegawaiId, timId);

    if (!isAuthorized && !isKetua) {
      return NextResponse.json(
        { error: "Forbidden: Hanya Admin, Admin HR, atau Ketua Tim yang dapat menghapus anggota" },
        { status: 403 }
      );
    }

    console.log("[DELETE anggota] Attempting to remove:", {
      timId,
      anggotaId,
      user: session.user?.email,
    });

    const repository = new PrismaAnggotaTimRepository(prisma);
    const useCase = new RemoveAnggotaTimUseCase(repository);
    const result = await useCase.execute({ id: anggotaId });

    if (!result.success) {
      console.error("[DELETE anggota] Use case failed:", result.error);
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    console.log("[DELETE anggota] Success - anggota removed:", anggotaId);
    return NextResponse.json({ success: true, data: null });
  } catch (error) {
    console.error("[DELETE anggota] Unexpected error:", error);
    return NextResponse.json(
      {
        error: "Internal server error",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 },
    );
  }
}
