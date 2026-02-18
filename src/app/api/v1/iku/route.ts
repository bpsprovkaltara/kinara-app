/**
 * API Route: IKU (Indikator Kinerja Utama)
 *
 * Handles list and create operations for IKU.
 */

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaIKURepository } from "@/infrastructure/database/repositories/PrismaIKURepository";
import { CreateIKUUseCase } from "@/core/use-cases/iku/CreateIKU";
import { ListIKUUseCase } from "@/core/use-cases/iku/ListIKU";
import {
  CreateIKUSchema,
  IKUFilterSchema,
} from "@/shared/validations/iku.validation";
import { auth } from "@/infrastructure/auth/auth";

function hasAdminRole(session: any): boolean {
  const role = session?.user?.pegawai?.role;
  return role === "PPK" || role === "ADMIN_HR";
}

// GET /api/v1/iku - List IKU with pagination and filters
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!hasAdminRole(session)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const searchParams = request.nextUrl.searchParams;
    const filterInput = {
      periodeId: searchParams.get("periodeId") || undefined,
      timId: searchParams.get("timId") || undefined,
      search: searchParams.get("search") || undefined,
      page: searchParams.get("page") || undefined,
      limit: searchParams.get("limit") || undefined,
    };

    const validation = IKUFilterSchema.safeParse(filterInput);
    if (!validation.success) {
      return NextResponse.json(
        { error: "Invalid filters", details: validation.error.errors },
        { status: 400 },
      );
    }

    const repository = new PrismaIKURepository(prisma);
    const useCase = new ListIKUUseCase(repository);
    const result = await useCase.execute({ filters: validation.data });

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      data: result.data?.map((iku) => iku.toJSON()),
      total: result.total,
    });
  } catch (error) {
    console.error("Error fetching IKU:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}

// POST /api/v1/iku - Create new IKU
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!hasAdminRole(session)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();
    console.log("[CREATE IKU] Request body:", JSON.stringify(body, null, 2));

    const validation = CreateIKUSchema.safeParse(body);

    if (!validation.success) {
      console.error("[CREATE IKU] Validation failed:", validation.error.errors);
      return NextResponse.json(
        { error: "Validation failed", details: validation.error.errors },
        { status: 400 },
      );
    }

    console.log(
      "[CREATE IKU] Validation passed:",
      JSON.stringify(validation.data, null, 2),
    );

    const repository = new PrismaIKURepository(prisma);
    const useCase = new CreateIKUUseCase(repository);
    const result = await useCase.execute({
      ...validation.data,
      timId: validation.data.timId ?? undefined,
    });

    if (!result.success) {
      console.error("[CREATE IKU] UseCase failed:", result.error);
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    console.log("[CREATE IKU] Success! Created IKU:", result.iku?.toJSON());

    return NextResponse.json(
      {
        success: true,
        data: result.iku?.toJSON(),
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("Error creating IKU:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
