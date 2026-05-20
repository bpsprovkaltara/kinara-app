/**
 * API Route: Proyek
 *
 * Handles CRUD operations for Proyek (Projects).
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/infrastructure/database/prisma/client';
import { PrismaProyekRepository } from '@/infrastructure/database/repositories/PrismaProyekRepository';
import { CreateProyekUseCase } from '@/core/use-cases/proyek/CreateProyek';
import { CreateProyekSchema } from '@/shared/validations/proyek.validation';
import { auth } from '@/infrastructure/auth/auth';
import { getPegawaiIdFromSession } from '@/shared/utils/check-authorization';
import { evaluateProyekAccessPolicy } from '@/application/policies/access-proyek-policy';

// GET /api/v1/proyek - List all proyek with relations
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const searchParams = request.nextUrl.searchParams;
    const rkKetuaId = searchParams.get('rkKetuaId') || undefined;
    const picId = searchParams.get('picId') || undefined;
    const search = searchParams.get('search') || undefined;

    const page = parseInt(searchParams.get('page') || '1', 10);
    const limit = parseInt(searchParams.get('limit') || '20', 10);

    const repository = new PrismaProyekRepository(prisma);
    const filters = { rkKetuaId, picId, page, limit };
    const [data, total] = await Promise.all([
      repository.findAll(filters),
      repository.count(filters),
    ]);

    return NextResponse.json({ success: true, data, total });
  } catch (error) {
    console.error('Error fetching proyek:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// POST /api/v1/proyek - Create new proyek
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) {
      return NextResponse.json({ error: 'Pegawai not found in session' }, { status: 401 });
    }

    const body = await request.json();
    const validation = CreateProyekSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: validation.error.errors },
        { status: 400 }
      );
    }

    const decision = await evaluateProyekAccessPolicy(prisma, pegawaiId, validation.data.rkKetuaId);
    if (!decision.allowed) {
      return NextResponse.json({ error: decision.reason || 'Forbidden' }, { status: 403 });
    }

    const repository = new PrismaProyekRepository(prisma);
    const useCase = new CreateProyekUseCase(repository);
    const result = await useCase.execute(validation.data);

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    // Trigger Notification
    if (result.proyek) {
      const picPegawai = await prisma.pegawai.findUnique({
        where: { id: validation.data.picId },
        select: { userId: true }
      });
      if (picPegawai?.userId) {
        const { createNotification } = await import('@/application/services/notification-service');
        await createNotification(
          picPegawai.userId,
          'Ditugaskan Sebagai PIC Proyek',
          `Anda ditugaskan sebagai PIC untuk proyek baru: "${result.proyek.name}" (${result.proyek.code}).`,
          '/proyek'
        ).catch(err => console.error(err));
      }
    }

    return NextResponse.json(
      {
        success: true,
        data: result.proyek?.toJSON(),
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error creating proyek:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
