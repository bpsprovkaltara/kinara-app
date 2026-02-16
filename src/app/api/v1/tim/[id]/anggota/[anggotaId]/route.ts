/**
 * API Route: Tim Anggota [anggotaId]
 *
 * Handles removing an anggota (member) from a tim.
 */

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaAnggotaTimRepository } from "@/infrastructure/database/repositories/PrismaAnggotaTimRepository";
import { RemoveAnggotaTimUseCase } from "@/core/use-cases/tim/RemoveAnggotaTim";
import { auth } from "@/infrastructure/auth/auth";

type Params = { params: Promise<{ id: string; anggotaId: string }> };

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
