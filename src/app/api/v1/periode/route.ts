/**
 * API Route: PeriodeKinerja
 *
 * Handles list operations for PeriodeKinerja.
 */

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/infrastructure/database/prisma/client";
import { auth } from "@/infrastructure/auth/auth";

// GET /api/v1/periode - List PeriodeKinerja
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const searchParams = request.nextUrl.searchParams;
    const isActive = searchParams.get("isActive");

    const where: any = {
      deletedAt: null,
    };

    if (isActive === "true") {
      where.isActive = true;
    }

    const [periods, total] = await Promise.all([
      prisma.periodeKinerja.findMany({
        where,
        orderBy: [{ isActive: "desc" }, { year: "desc" }],
        select: {
          id: true,
          name: true,
          year: true,
          jenis: true,
          status: true,
          isActive: true,
          startDate: true,
          endDate: true,
          createdAt: true,
          updatedAt: true,
        },
      }),
      prisma.periodeKinerja.count({ where }),
    ]);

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
