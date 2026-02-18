/**
 * API Route: Tim Anggota [anggotaId]
 *
 * Handles updating and removing an anggota (member) from a tim.
 */

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaAnggotaTimRepository } from "@/infrastructure/database/repositories/PrismaAnggotaTimRepository";
import { RemoveAnggotaTimUseCase } from "@/core/use-cases/tim/RemoveAnggotaTim";
import { UpdateAnggotaTimUseCase } from "@/core/use-cases/tim/UpdateAnggotaTim";
import { UpdateAnggotaTimSchema } from "@/shared/validations/tim.validation";
import { auth } from "@/infrastructure/auth/auth";

type Params = { params: Promise<{ id: string; anggotaId: string }> };

// PATCH /api/v1/tim/:id/anggota/:anggotaId
export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { anggotaId } = await params;
    const body = await request.json();
    const validation = UpdateAnggotaTimSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: "Validation failed", details: validation.error.errors },
        { status: 400 },
      );
    }

    const repository = new PrismaAnggotaTimRepository(prisma);
    const useCase = new UpdateAnggotaTimUseCase(repository);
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
export async function DELETE(request: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session) {
      console.error("[DELETE anggota] Unauthorized - no session");
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id: timId, anggotaId } = await params;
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
