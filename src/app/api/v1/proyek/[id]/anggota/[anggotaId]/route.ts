/**
 * API Route: Proyek Anggota [anggotaId]
 *
 * Handles removing an anggota (member) from a proyek.
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/infrastructure/database/prisma/client';
import { PrismaAnggotaProyekRepository } from '@/infrastructure/database/repositories/PrismaAnggotaProyekRepository';
import { RemoveAnggotaProyekUseCase } from '@/core/use-cases/proyek/RemoveAnggotaProyek';
import { auth } from '@/infrastructure/auth/auth';

type Params = { params: Promise<{ id: string; anggotaId: string }> };

// DELETE /api/v1/proyek/:id/anggota/:anggotaId
export async function DELETE(request: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { anggotaId } = await params;

    const repository = new PrismaAnggotaProyekRepository(prisma);
    const useCase = new RemoveAnggotaProyekUseCase(repository);
    const result = await useCase.execute({ id: anggotaId });

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({ success: true, data: null });
  } catch (error) {
    console.error('Error removing anggota proyek:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 },
    );
  }
}
