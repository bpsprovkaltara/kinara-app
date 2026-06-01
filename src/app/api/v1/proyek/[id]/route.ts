/**
 * API Route: Proyek [id]
 *
 * Handles GET, PATCH, DELETE for a specific Proyek.
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/infrastructure/database/prisma/client';
import { PrismaProyekRepository } from '@/infrastructure/database/repositories/PrismaProyekRepository';
import { UpdateProyekUseCase } from '@/core/use-cases/proyek/UpdateProyek';
import { DeleteProyekUseCase } from '@/core/use-cases/proyek/DeleteProyek';
import { UpdateProyekSchema } from '@/shared/validations/proyek.validation';
import { auth } from '@/infrastructure/auth/auth';
import { getPegawaiIdFromSession } from '@/shared/utils/check-authorization';
import { evaluateProyekEditAccessPolicy } from '@/application/policies/access-proyek-policy';
import { invalidatePlanningViews } from '@/infrastructure/cache/api-cache-invalidation';
import { buildProyekListScope } from '@/shared/utils/api-list-scope';

type Params = { params: Promise<{ id: string }> };

// GET /api/v1/proyek/:id - with relations
/** GET — Detail satu resource. */
export async function GET(request: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;

    const data = await prisma.proyek.findFirst({
      where: {
        AND: [{ id, deletedAt: null }, buildProyekListScope(session)],
      },
      include: {
        rkKetua: {
          select: {
            id: true,
            code: true,
            name: true,
            tim: {
              select: {
                id: true,
                name: true,
                anggota: {
                  where: { deletedAt: null },
                  select: { pegawaiId: true },
                },
              },
            },
            iku: { select: { id: true, code: true, name: true } },
          },
        },
        pics: {
          include: {
            pegawai: {
              select: {
                id: true,
                userId: true,
                namaLengkap: true,
                jabatan: true,
              },
            },
          },
          orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
        },
        _count: {
          select: { rkAnggota: true, kegiatan: true },
        },
      },
    });

    if (!data) {
      return NextResponse.json({ error: 'Proyek not found' }, { status: 404 });
    }

    const primaryPic = data.pics?.find((p) => p.isPrimary) ?? data.pics?.[0];
    return NextResponse.json({
      success: true,
      data: {
        ...data,
        pic: primaryPic?.pegawai ?? null,
      },
    });
  } catch (error) {
    console.error('Error fetching proyek:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// PATCH /api/v1/proyek/:id
/** PATCH — Memperbarui resource. */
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
    const body = await request.json();
    const validation = UpdateProyekSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: validation.error.errors },
        { status: 400 }
      );
    }

    const decision = await evaluateProyekEditAccessPolicy(prisma, pegawaiId, id);
    if (!decision.allowed) {
      return NextResponse.json({ error: decision.reason || 'Forbidden' }, { status: 403 });
    }

    const proyek = await prisma.proyek.findUnique({
      where: { id },
      select: {
        id: true,
        status: true,
        name: true,
        code: true,
        pics: {
          where: { isPrimary: true },
          take: 1,
          select: { pegawai: { select: { userId: true } } },
        },
      }
    });

    if (!proyek) {
      return NextResponse.json({ error: 'Proyek not found' }, { status: 404 });
    }

    const repository = new PrismaProyekRepository(prisma);
    const useCase = new UpdateProyekUseCase(repository);
    const result = await useCase.execute({ id, data: validation.data });

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    // Trigger Notifications
    if (validation.data.status && validation.data.status !== proyek.status) {
      const { createNotification } = await import('@/application/services/notification-service');
      const statusText = validation.data.status === 'SELESAI' ? 'selesai' : validation.data.status.toLowerCase();
      
      // Notify the PIC
      if (proyek.pics?.[0]?.pegawai?.userId) {
        await createNotification(
          proyek.pics[0].pegawai.userId,
          `Status Proyek Diperbarui: ${validation.data.status}`,
          `Proyek "${proyek.name}" (${proyek.code}) kini berstatus ${statusText}.`,
          '/proyek'
        ).catch(err => console.error(err));
      }

      // If status is SELESAI, notify all pegawai in RK Anggota under this project
      if (validation.data.status === 'SELESAI') {
        const members = await prisma.anggotaRKAnggota.findMany({
          where: { rkAnggota: { proyekId: id }, deletedAt: null },
          include: { pegawai: true }
        });
        for (const member of members) {
          if (member.pegawai?.userId && member.pegawai.userId !== proyek.pics?.[0]?.pegawai?.userId) {
            await createNotification(
              member.pegawai.userId,
              'Proyek Selesai',
              `Proyek "${proyek.name}" (${proyek.code}) di mana Anda terlibat telah selesai.`,
              '/proyek'
            ).catch(err => console.error(err));
          }
        }
      }
    }

    await invalidatePlanningViews();

    return NextResponse.json({ success: true, data: result.proyek?.toJSON() });
  } catch (error) {
    console.error('Error updating proyek:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// DELETE /api/v1/proyek/:id
/** DELETE — Menghapus resource (soft delete bila berlaku). */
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

    const decision = await evaluateProyekEditAccessPolicy(prisma, pegawaiId, id);
    if (!decision.allowed) {
      return NextResponse.json({ error: decision.reason || 'Forbidden' }, { status: 403 });
    }

    const repository = new PrismaProyekRepository(prisma);
    const useCase = new DeleteProyekUseCase(repository);
    const result = await useCase.execute({ id });

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    await invalidatePlanningViews();

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting proyek:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
