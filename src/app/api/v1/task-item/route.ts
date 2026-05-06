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
import { createTaskItemSchema } from "@/shared/validations/task-item.validation";
import { auth } from "@/infrastructure/auth/auth";
import {
  getPegawaiIdFromSession,
  canAccessRKAnggota,
  getAccessibleRKAnggotaIds,
} from "@/shared/utils/check-authorization";

function hasAdminRole(session: any): boolean {
  const role = session?.user?.pegawai?.role;
  return role === "PPK" || role === "ADMIN_HR" || role === "ADMIN";
}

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
    const timId = searchParams.get("timId") || undefined;
    const requestedPegawaiId = searchParams.get("pegawaiId") || undefined;
    const status = searchParams.get("status") || undefined;
    const page = parseInt(searchParams.get("page") || "1", 10);
    const limit = parseInt(searchParams.get("limit") || "20", 10);

    const isAdmin = hasAdminRole(session);
    let effectiveRkAnggotaId = rkAnggotaId;
    let effectiveRkAnggotaIds: string[] | undefined = undefined;
    let effectivePegawaiId = requestedPegawaiId;

    // Authorization: Admin can access all, others need specific access
    if (!isAdmin) {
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
        const accessibleIds = await getAccessibleRKAnggotaIds(prisma, pegawaiId);
        if (accessibleIds.length === 0) {
          return NextResponse.json({
            success: true,
            data: [],
            total: 0,
          });
        }
        effectiveRkAnggotaIds = accessibleIds;

        if (!timId) {
          effectivePegawaiId = pegawaiId;
        } else if (requestedPegawaiId && requestedPegawaiId !== pegawaiId) {
          return NextResponse.json({ error: "Forbidden" }, { status: 403 });
        }
      }
    }

    const repository = new PrismaTaskItemRepository(prisma);
    const useCase = new ListTaskItemUseCase(repository);
    const result = await useCase.execute({
      filters: { 
        rkAnggotaId: effectiveRkAnggotaId, 
        rkAnggotaIds: effectiveRkAnggotaIds,
        timId,
        pegawaiId: effectivePegawaiId,
        status, 
        page, 
        limit 
      },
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
    const validation = createTaskItemSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: "Validation failed", details: validation.error.errors },
        { status: 400 },
      );
    }

    // Authorization: Admin can create for any RK Anggota, others need specific access
    const { rkAnggotaId } = validation.data;
    if (!hasAdminRole(session)) {
      const { canAccess } = await canAccessRKAnggota(
        prisma,
        pegawaiId,
        rkAnggotaId,
      );
      if (!canAccess) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
    }

    const repository = new PrismaTaskItemRepository(prisma);
    const useCase = new CreateTaskItemUseCase(repository);
    const { startDate, dueDate, ...rest } = validation.data;
    const result = await useCase.execute({
      ...rest,
      startDate: startDate ? new Date(startDate) : undefined,
      dueDate: dueDate ? new Date(dueDate) : undefined,
    });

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
