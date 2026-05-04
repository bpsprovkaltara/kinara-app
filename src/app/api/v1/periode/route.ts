/**
 * API Route: PeriodeKinerja
 *
 * Handles list operations for PeriodeKinerja.
 */

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaPeriodeKinerjaRepository } from "@/infrastructure/database/repositories/PrismaPeriodeKinerjaRepository";
import { auth } from "@/infrastructure/auth/auth";
import { getCachedPeriodeKinerja } from "@/application/services/cached-data-service";

// GET /api/v1/periode - List PeriodeKinerja
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const searchParams = request.nextUrl.searchParams;
    const isActive = searchParams.get("isActive");
    const page = parseInt(searchParams.get('page') || '1', 10);
    const limit = parseInt(searchParams.get('limit') || '20', 10);

    const repository = new PrismaPeriodeKinerjaRepository(prisma);
    const filters = {
      isActive: isActive === 'true' ? true : isActive === 'false' ? false : undefined,
      page,
      limit,
    };

    const { data: periods, total } = await getCachedPeriodeKinerja(filters);

    return NextResponse.json({
      success: true,
      data: periods,
      total,
    });
  } catch (error) {
    console.error("Error fetching periode:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
