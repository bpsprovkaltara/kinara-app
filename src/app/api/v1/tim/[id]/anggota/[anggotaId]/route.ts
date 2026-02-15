/**
 * API Route: Tim Anggota [anggotaId]
 *
 * Handles removing an anggota (member) from a tim.
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/infrastructure/database/prisma/client';
import { PrismaAnggotaTimRepository } from '@/infrastructure/database/repositories/PrismaAnggotaTimRepository';
import { RemoveAnggotaTimUseCase } from '@/core/use-cases/tim/RemoveAnggotaTim';
import { auth } from '@/infrastructure/auth/auth';

type Params = { params: Promise<{ id: string; anggotaId: string }> };

// DELETE /api/v1/tim/:id/anggota/:anggotaId
export async function DELETE(request: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { anggotaId } = await params;
    const repository = new PrismaAnggotaTimRepository(prisma);
    const useCase = new RemoveAnggotaTimUseCase(repository);
    const result = await useCase.execute({ id: anggotaId });

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error removing anggota tim:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
