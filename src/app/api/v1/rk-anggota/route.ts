/**
 * API Route: RK Anggota
 *
 * Handles CRUD operations for RK Anggota (Rencana Kerja Anggota).
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/infrastructure/database/prisma/client';
import { PrismaRKAnggotaRepository } from '@/infrastructure/database/repositories/PrismaRKAnggotaRepository';
import { CreateRKAnggotaUseCase } from '@/core/use-cases/rk-anggota/CreateRKAnggota';
import { ListRKAnggotaUseCase } from '@/core/use-cases/rk-anggota/ListRKAnggota';
import { CreateRKAnggotaSchema } from '@/shared/validations/rk-anggota.validation';
import { auth } from '@/infrastructure/auth/auth';
import { getPegawaiIdFromSession, canAccessRKAnggota } from '@/shared/utils/check-authorization';

// GET /api/v1/rk-anggota - List all RK Anggota
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const currentPegawaiId = getPegawaiIdFromSession(session);
    if (!currentPegawaiId) {
      return NextResponse.json({ error: 'Pegawai not found in session' }, { status: 401 });
    }

    const searchParams = request.nextUrl.searchParams;
    const proyekId = searchParams.get('proyekId') || undefined;
    const anggotaPegawaiId = searchParams.get('pegawaiId') || undefined;
    const page = parseInt(searchParams.get('page') || '1', 10);
    const limit = parseInt(searchParams.get('limit') || '20', 10);

    // Cek apakah user adalah admin (PPK / ADMIN_HR) — admin bypass semua cek akses
    const ADMIN_ROLES = ['PPK', 'ADMIN_HR'];
    const currentPegawai = await prisma.pegawai.findUnique({
      where: { id: currentPegawaiId },
      select: { role: true },
    });
    const isAdmin = ADMIN_ROLES.includes(currentPegawai?.role ?? '');

    // Authorization: Check access to the Proyek if proyekId is provided (skip for admin)
    if (proyekId && !isAdmin) {
      const proyek = await prisma.proyek.findUnique({
        where: { id: proyekId },
        select: {
          rkKetua: {
            select: {
              timId: true,
              tim: {
                select: {
                  anggota: {
                    where: {
                      pegawaiId: currentPegawaiId,
                      deletedAt: null,
                    },
                  },
                },
              },
            },
          },
        },
      });

      // User must be member of the team
      if (!proyek || (proyek.rkKetua?.tim?.anggota?.length ?? 0) === 0) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
    }

    const repository = new PrismaRKAnggotaRepository(prisma);
    const useCase = new ListRKAnggotaUseCase(repository);
    const result = await useCase.execute({
      filters: { proyekId, anggotaPegawaiId, page, limit },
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
    console.error('Error fetching RK Anggota:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// POST /api/v1/rk-anggota - Create new RK Anggota
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const currentPegawaiId = getPegawaiIdFromSession(session);
    if (!currentPegawaiId) {
      return NextResponse.json({ error: 'Pegawai not found in session' }, { status: 401 });
    }

    // Cek apakah user adalah admin — admin bypass semua cek akses
    const ADMIN_ROLES = ['PPK', 'ADMIN_HR'];
    const currentPegawai = await prisma.pegawai.findUnique({
      where: { id: currentPegawaiId },
      select: { role: true },
    });
    const isAdminUser = ADMIN_ROLES.includes(currentPegawai?.role ?? '');

    const body = await request.json();
    const validation = CreateRKAnggotaSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: validation.error.errors },
        { status: 400 }
      );
    }

    // Authorization: Check access to the parent Proyek
    const { proyekId, pegawaiIds } = validation.data;

    if (!isAdminUser) {
      // isSelfOnly: user hanya mendaftarkan dirinya sendiri
      const isSelfOnly = pegawaiIds.length === 1 && pegawaiIds[0] === currentPegawaiId;

      if (!isSelfOnly) {
        // Jika bukan self-only, hanya Ketua Tim yang boleh assign anggota lain
        const proyek = await prisma.proyek.findUnique({
          where: { id: proyekId },
          select: {
            rkKetua: {
              select: {
                tim: {
                  select: {
                    anggota: {
                      where: {
                        pegawaiId: currentPegawaiId,
                        isKetua: true,
                        deletedAt: null,
                      },
                    },
                  },
                },
              },
            },
          },
        });

        if (!proyek) {
          return NextResponse.json({ error: 'Proyek not found' }, { status: 404 });
        }

        const isKetua = (proyek.rkKetua?.tim?.anggota?.length ?? 0) > 0;
        if (!isKetua) {
          return NextResponse.json(
            { error: 'Forbidden: Hanya Ketua Tim yang dapat mendaftarkan anggota lain' },
            { status: 403 }
          );
        }
      } else {
        // Self-create: pastikan proyek memang ada
        const proyekExists = await prisma.proyek.findUnique({
          where: { id: proyekId },
          select: { id: true },
        });
        if (!proyekExists) {
          return NextResponse.json({ error: 'Proyek not found' }, { status: 404 });
        }
      }
    } else {
      // Admin: hanya pastikan proyek ada
      const proyekExists = await prisma.proyek.findUnique({
        where: { id: proyekId },
        select: { id: true },
      });
      if (!proyekExists) {
        return NextResponse.json({ error: 'Proyek not found' }, { status: 404 });
      }
    }

    const repository = new PrismaRKAnggotaRepository(prisma);
    const useCase = new CreateRKAnggotaUseCase(repository);
    const result = await useCase.execute(validation.data);

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json(
      {
        success: true,
        data: result.rkAnggota?.toJSON(),
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error creating RK Anggota:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
