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
  const orgs = session?.user?.organizations;
  if (!orgs || !Array.isArray(orgs)) return false;
  return orgs.some((org: any) => org.role === 'PPK' || org.role === 'ADMIN_HR');
}

// GET /api/v1/pegawai - List pegawai with pagination
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    console.log('🔍 [Pegawai API] Session:', JSON.stringify(session, null, 2));

    if (!session) {
      console.log('❌ [Pegawai API] No session found');
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const hasAdmin = hasAdminRole(session);
    console.log('🔍 [Pegawai API] hasAdminRole:', hasAdmin);
    console.log('🔍 [Pegawai API] Organizations:', session.user?.organizations);

    if (!hasAdmin) {
      console.log('❌ [Pegawai API] User does not have admin role');
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const searchParams = request.nextUrl.searchParams;
    const filterInput = {
      organizationId: searchParams.get('organizationId') || undefined,
      unitKerjaId: searchParams.get('unitKerjaId') || undefined,
      status: searchParams.get('status') || undefined,
      jenisJabatan: searchParams.get('jenisJabatan') || undefined,
      search: searchParams.get('search') || undefined,
      page: searchParams.get('page') || undefined,
      limit: searchParams.get('limit') || undefined,
    };

    console.log('🔍 [Pegawai API] Filters:', filterInput);

    const validation = PegawaiFilterSchema.safeParse(filterInput);
    if (!validation.success) {
      console.log('❌ [Pegawai API] Validation failed:', validation.error.errors);
      return NextResponse.json(
        { error: 'Invalid filters', details: validation.error.errors },
        { status: 400 }
      );
    }

    const repository = new PrismaPegawaiRepository(prisma);
    const useCase = new ListPegawaiUseCase(repository);
    const result = await useCase.execute({ filters: validation.data });

    console.log('✅ [Pegawai API] Result:', { success: result.success, total: result.total, dataLength: result.data.length });

    if (!result.success) {
      console.log('❌ [Pegawai API] UseCase failed:', result.error);
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    const response = {
      success: true,
      data: result.data.map((p) => p.toJSON()),
      total: result.total,
    };

    console.log('✅ [Pegawai API] Sending response with', response.data.length, 'pegawai');

    return NextResponse.json(response);
  } catch (error) {
    console.error('💥 [Pegawai API] Error fetching pegawai:', error);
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
