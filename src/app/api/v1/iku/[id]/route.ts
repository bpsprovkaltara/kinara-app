/**
 * API Route: IKU (Indikator Kinerja Utama) - Single Item
 *
 * Handles get, update, and delete operations for a single IKU.
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/infrastructure/database/prisma/client';
import { PrismaIKURepository } from '@/infrastructure/database/repositories/PrismaIKURepository';
import { GetIKUUseCase } from '@/core/use-cases/iku/GetIKU';
import { UpdateIKUUseCase } from '@/core/use-cases/iku/UpdateIKU';
import { DeleteIKUUseCase } from '@/core/use-cases/iku/DeleteIKU';
import { IKUIdSchema, UpdateIKUSchema } from '@/shared/validations/iku.validation';
import { auth } from '@/infrastructure/auth/auth';

function hasAdminRole(session: any): boolean {
  const orgs = session?.user?.organizations;
  if (!orgs || !Array.isArray(orgs)) return false;
  return orgs.some((org: any) => org.role === 'PPK' || org.role === 'ADMIN_HR');
}

// GET /api/v1/iku/[id] - Get single IKU
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!hasAdminRole(session)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = await params;
    const validation = IKUIdSchema.safeParse({ id });
    if (!validation.success) {
      return NextResponse.json(
        { error: 'Invalid ID', details: validation.error.errors },
        { status: 400 }
      );
    }

    const repository = new PrismaIKURepository(prisma);
    const useCase = new GetIKUUseCase(repository);
    const result = await useCase.execute({ id });

    if (!result.success) {
      return NextResponse.json(
        { error: result.error },
        { status: result.error === 'IKU not found' ? 404 : 400 }
      );
    }

    return NextResponse.json({
      success: true,
      data: result.iku?.toJSON(),
    });
  } catch (error) {
    console.error('Error fetching IKU:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// PATCH /api/v1/iku/[id] - Update IKU
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!hasAdminRole(session)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = await params;
    const idValidation = IKUIdSchema.safeParse({ id });
    if (!idValidation.success) {
      return NextResponse.json(
        { error: 'Invalid ID', details: idValidation.error.errors },
        { status: 400 }
      );
    }

    const body = await request.json();
    const validation = UpdateIKUSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: validation.error.errors },
        { status: 400 }
      );
    }

    const repository = new PrismaIKURepository(prisma);
    const useCase = new UpdateIKUUseCase(repository);
    const result = await useCase.execute({
      id,
      data: validation.data,
    });

    if (!result.success) {
      return NextResponse.json(
        { error: result.error },
        { status: result.error === 'IKU not found' ? 404 : 400 }
      );
    }

    return NextResponse.json({
      success: true,
      data: result.iku?.toJSON(),
    });
  } catch (error) {
    console.error('Error updating IKU:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// DELETE /api/v1/iku/[id] - Soft delete IKU
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!hasAdminRole(session)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = await params;
    const validation = IKUIdSchema.safeParse({ id });
    if (!validation.success) {
      return NextResponse.json(
        { error: 'Invalid ID', details: validation.error.errors },
        { status: 400 }
      );
    }

    const repository = new PrismaIKURepository(prisma);
    const useCase = new DeleteIKUUseCase(repository);
    const result = await useCase.execute({ id });

    if (!result.success) {
      return NextResponse.json(
        { error: result.error },
        { status: result.error === 'IKU not found' ? 404 : 400 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'IKU deleted successfully',
    });
  } catch (error) {
    console.error('Error deleting IKU:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
