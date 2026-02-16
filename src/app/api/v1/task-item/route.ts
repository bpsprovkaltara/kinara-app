/**
 * API Route: Task Item
 *
 * Handles CRUD operations for Task Items.
 */

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaTaskItemRepository } from "@/infrastructure/database/repositories/PrismaTaskItemRepository";
import { CreateTaskItemUseCase } from "@/core/use-cases/task-item/CreateTaskItem";
import { ListTaskItemUseCase } from "@/core/use-cases/task-item/ListTaskItem";
import { CreateTaskItemSchema } from "@/shared/validations/task-item.validation";
import { auth } from "@/infrastructure/auth/auth";
import {
  getPegawaiIdFromSession,
  canAccessRKAnggota,
  getAccessibleRKAnggotaIds,
} from "@/shared/utils/check-authorization";

// GET /api/v1/task-item - List all task items
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) {
      return NextResponse.json(
        { error: "Pegawai not found in session" },
        { status: 401 },
      );
    }

    const searchParams = request.nextUrl.searchParams;
    const rkAnggotaId = searchParams.get("rkAnggotaId") || undefined;
    const status = searchParams.get("status") || undefined;

    // Authorization: Check access to the specified RK Anggota
    if (rkAnggotaId) {
      const { canAccess } = await canAccessRKAnggota(
        prisma,
        pegawaiId,
        rkAnggotaId,
      );
      if (!canAccess) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
    } else {
      // If no rkAnggotaId filter, restrict to accessible RK Anggota only
      const accessibleIds = await getAccessibleRKAnggotaIds(prisma, pegawaiId);
      if (accessibleIds.length === 0) {
        return NextResponse.json({
          success: true,
          data: [],
          total: 0,
        });
      }
    }

    const repository = new PrismaTaskItemRepository(prisma);
    const useCase = new ListTaskItemUseCase(repository);
    const result = await useCase.execute({
      filters: { rkAnggotaId, status },
    });

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      data: result.data.map((item) => item.toJSON()),
      total: result.total,
    });
  } catch (error) {
    console.error("Error fetching task items:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}

// POST /api/v1/task-item - Create new task item
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) {
      return NextResponse.json(
        { error: "Pegawai not found in session" },
        { status: 401 },
      );
    }

    const body = await request.json();
    const validation = CreateTaskItemSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: "Validation failed", details: validation.error.errors },
        { status: 400 },
      );
    }

    // Authorization: Check access to the target RK Anggota
    const { rkAnggotaId } = validation.data;
    const { canAccess } = await canAccessRKAnggota(
      prisma,
      pegawaiId,
      rkAnggotaId,
    );
    if (!canAccess) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const repository = new PrismaTaskItemRepository(prisma);
    const useCase = new CreateTaskItemUseCase(repository);
    const result = await useCase.execute(validation.data);

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json(
      {
        success: true,
        data: result.taskItem?.toJSON(),
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("Error creating task item:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
