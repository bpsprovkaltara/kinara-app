/**
 * API Route: Pegawai
 *
 * Handles list and create operations for Pegawai.
 * Authorization: PPK or ADMIN_HR role required.
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/infrastructure/database/prisma/client';
import { PrismaPegawaiRepository } from '@/infrastructure/database/repositories/PrismaPegawaiRepository';
import { CreatePegawaiUseCase } from '@/core/use-cases/pegawai/CreatePegawai';
import { ListPegawaiUseCase } from '@/core/use-cases/pegawai/ListPegawai';
import { CreatePegawaiSchema, PegawaiFilterSchema } from '@/shared/validations/pegawai.validation';
import { auth } from '@/infrastructure/auth/auth';

function hasAdminRole(session: any): boolean {
  const role = session?.user?.pegawai?.role;
  return role === 'PPK' || role === 'ADMIN_HR' || role === 'ADMIN';
}

function canListPegawai(session: any): boolean {
  const role = session?.user?.pegawai?.role;
  return hasAdminRole(session) || role === 'KETUA_TIM';
}

// GET /api/v1/pegawai - List pegawai with pagination
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!canListPegawai(session)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const searchParams = request.nextUrl.searchParams;
    const filterInput = {
      unitKerjaId: searchParams.get('unitKerjaId') || undefined,
      status: searchParams.get('status') || undefined,
      jenisJabatan: searchParams.get('jenisJabatan') || undefined,
      search: searchParams.get('search') || undefined,
      page: searchParams.get('page') || undefined,
      limit: searchParams.get('limit') || undefined,
    };

    const validation = PegawaiFilterSchema.safeParse(filterInput);
    if (!validation.success) {
      return NextResponse.json(
        { error: 'Invalid filters', details: validation.error.errors },
        { status: 400 }
      );
    }

    const repository = new PrismaPegawaiRepository(prisma);
    const useCase = new ListPegawaiUseCase(repository);
    const result = await useCase.execute({ filters: validation.data });

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      data: result.data.map((p) => p.toJSON()),
      total: result.total,
    });
  } catch (error) {
    console.error('Error fetching pegawai:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// POST /api/v1/pegawai - Create new pegawai with user account
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!hasAdminRole(session)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await request.json();
    const validation = CreatePegawaiSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: validation.error.errors },
        { status: 400 }
      );
    }

    const repository = new PrismaPegawaiRepository(prisma);
    const useCase = new CreatePegawaiUseCase(repository);
    const result = await useCase.execute(validation.data);

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json(
      {
        success: true,
        data: result.pegawai?.toJSON(),
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error creating pegawai:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
