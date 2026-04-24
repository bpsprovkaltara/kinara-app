/**
 * API Route: Task Item Bulk Create
 *
 * Handles bulk creation of Task Items for Ketua Tim.
 */

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaTaskItemRepository } from "@/infrastructure/database/repositories/PrismaTaskItemRepository";
import { BulkCreateTaskItemUseCase } from "@/core/use-cases/task-item/BulkCreateTaskItem";
import { bulkCreateTaskItemSchema } from "@/shared/validations/task-item.validation";
import { auth } from "@/infrastructure/auth/auth";
import {
  getPegawaiIdFromSession,
  canAccessRKAnggota,
} from "@/shared/utils/check-authorization";

function hasAdminRole(session: any): boolean {
  const role = session?.user?.pegawai?.role;
  return role === "PPK" || role === "ADMIN_HR" || role === "ADMIN";
}

// POST /api/v1/task-item/bulk - Bulk create task items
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
    const validation = bulkCreateTaskItemSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: "Validation failed", details: validation.error.errors },
        { status: 400 },
      );
    }

    const { tasks } = validation.data;

    // Authorization: check access for each unique rkAnggotaId
    if (!hasAdminRole(session)) {
      const uniqueRKAnggotaIds = [...new Set(tasks.map((t) => t.rkAnggotaId))];
      for (const rkAnggotaId of uniqueRKAnggotaIds) {
        const { canAccess } = await canAccessRKAnggota(
          prisma,
          pegawaiId,
          rkAnggotaId,
        );
        if (!canAccess) {
          return NextResponse.json(
            {
              error: `Forbidden: no access to RK Anggota ${rkAnggotaId}`,
            },
            { status: 403 },
          );
        }
      }
    }

    const repository = new PrismaTaskItemRepository(prisma);
    const useCase = new BulkCreateTaskItemUseCase(repository);
    const parsedTasks = tasks.map(({ startDate, dueDate, ...rest }) => ({
      ...rest,
      startDate: startDate ? new Date(startDate) : undefined,
      dueDate: dueDate ? new Date(dueDate) : undefined,
    }));
    const result = await useCase.execute({ tasks: parsedTasks });

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json(
      {
        success: true,
        data: result.taskItems?.map((item) => item.toJSON()),
        total: result.taskItems?.length ?? 0,
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("Error bulk creating task items:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
