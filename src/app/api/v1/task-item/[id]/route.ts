/**
 * API Route: Task Item [id]
 *
 * Handles GET, PATCH, DELETE for a specific Task Item.
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/infrastructure/database/prisma/client';
import { PrismaTaskItemRepository } from '@/infrastructure/database/repositories/PrismaTaskItemRepository';
import { GetTaskItemUseCase } from '@/core/use-cases/task-item/GetTaskItem';
import { UpdateTaskItemUseCase } from '@/core/use-cases/task-item/UpdateTaskItem';
import { DeleteTaskItemUseCase } from '@/core/use-cases/task-item/DeleteTaskItem';
import { updateTaskItemSchema } from '@/shared/validations/task-item.validation';
import { auth } from '@/infrastructure/auth/auth';
import { getPegawaiIdFromSession } from '@/shared/utils/check-authorization';
import { evaluateTaskItemAccessPolicy } from '@/application/policies/access-task-item-policy';

function hasAdminRole(session: any): boolean {
  const role = session?.user?.pegawai?.role;
  return role === "PPK" || role === "ADMIN_HR" || role === "ADMIN";
}

type Params = { params: Promise<{ id: string }> };

// GET /api/v1/task-item/:id
export async function GET(request: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) {
      return NextResponse.json({ error: 'Pegawai not found in session' }, { status: 401 });
    }

    const { id } = await params;

    // Authorization: Admin can access all, others need specific access
    if (!hasAdminRole(session)) {
      const decision = await evaluateTaskItemAccessPolicy(prisma, pegawaiId, id);
      if (!decision.allowed) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
    }

    const repository = new PrismaTaskItemRepository(prisma);
    const useCase = new GetTaskItemUseCase(repository);
    const result = await useCase.execute({ id });

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: result.taskItem?.toJSON() });
  } catch (error) {
    console.error('Error fetching task item:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// PATCH /api/v1/task-item/:id
export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) {
      return NextResponse.json({ error: 'Pegawai not found in session' }, { status: 401 });
    }

    const { id } = await params;

    // Authorization: Admin can access all, others need specific access
    if (!hasAdminRole(session)) {
      const decision = await evaluateTaskItemAccessPolicy(prisma, pegawaiId, id);
      if (!decision.allowed) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
    }

    const body = await request.json();
    const validation = updateTaskItemSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: validation.error.errors },
        { status: 400 }
      );
    }

    const repository = new PrismaTaskItemRepository(prisma);
    const useCase = new UpdateTaskItemUseCase(repository);
    const { startDate, dueDate, completedAt, ...rest } = validation.data;
    const result = await useCase.execute({
      id,
      data: {
        ...rest,
        startDate: startDate ? new Date(startDate) : undefined,
        dueDate: dueDate ? new Date(dueDate) : undefined,
        completedAt: completedAt ? new Date(completedAt) : undefined,
      },
    });

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({ success: true, data: result.taskItem?.toJSON() });
  } catch (error) {
    console.error('Error updating task item:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// DELETE /api/v1/task-item/:id
export async function DELETE(request: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) {
      return NextResponse.json({ error: 'Pegawai not found in session' }, { status: 401 });
    }

    const { id } = await params;

    // Authorization: Admin can access all, others need specific access
    if (!hasAdminRole(session)) {
      const decision = await evaluateTaskItemAccessPolicy(prisma, pegawaiId, id);
      if (!decision.allowed) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
    }

    const repository = new PrismaTaskItemRepository(prisma);
    const useCase = new DeleteTaskItemUseCase(repository);
    const result = await useCase.execute({ id });

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting task item:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
