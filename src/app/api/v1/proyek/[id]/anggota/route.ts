/**
 * API Route: Proyek Anggota
 *
 * Handles listing and adding anggota (members) to a proyek.
 * Only pegawai from the same Tim can be added.
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/infrastructure/database/prisma/client';
import { PrismaAnggotaProyekRepository } from '@/infrastructure/database/repositories/PrismaAnggotaProyekRepository';
import { PrismaProyekRepository } from '@/infrastructure/database/repositories/PrismaProyekRepository';
import { AddAnggotaProyekUseCase } from '@/core/use-cases/proyek/AddAnggotaProyek';
import { AddAnggotaProyekSchema } from '@/shared/validations/proyek.validation';
import { auth } from '@/infrastructure/auth/auth';

type Params = { params: Promise<{ id: string }> };

// GET /api/v1/proyek/:id/anggota - List anggota proyek with pegawai details
export async function GET(request: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;

    const data = await prisma.anggotaProyek.findMany({
      where: { proyekId: id, deletedAt: null },
      include: {
        pegawai: {
          select: {
            id: true,
            nip: true,
            namaLengkap: true,
            jabatan: true,
          },
        },
      },
      orderBy: [{ role: 'asc' }, { createdAt: 'asc' }],
    });

    return NextResponse.json({
      success: true,
      data,
      total: data.length,
    });
  } catch (error) {
    console.error('Error fetching anggota proyek:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 },
    );
  }
}

// POST /api/v1/proyek/:id/anggota - Add anggota to proyek
export async function POST(request: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const body = await request.json();
    const validation = AddAnggotaProyekSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: validation.error.errors },
        { status: 400 },
      );
    }

    // Validate pegawai is in the same Tim as the proyek
    const proyek = await prisma.proyek.findUnique({
      where: { id },
      include: {
        rkKetua: {
          select: {
            timId: true,
            tim: {
              select: {
                anggota: {
                  where: { deletedAt: null },
                  select: { pegawaiId: true },
                },
              },
            },
          },
        },
      },
    });

    if (!proyek || proyek.deletedAt) {
      return NextResponse.json({ error: 'Proyek not found' }, { status: 404 });
    }

    const teamPegawaiIds = proyek.rkKetua.tim.anggota.map((a) => a.pegawaiId);
    if (!teamPegawaiIds.includes(validation.data.pegawaiId)) {
      return NextResponse.json(
        { error: 'Pegawai bukan anggota tim yang sama dengan proyek ini' },
        { status: 400 },
      );
    }

    const anggotaRepo = new PrismaAnggotaProyekRepository(prisma);
    const proyekRepo = new PrismaProyekRepository(prisma);
    const useCase = new AddAnggotaProyekUseCase(anggotaRepo, proyekRepo);
    const result = await useCase.execute({
      proyekId: id,
      ...validation.data,
    });

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json(
      { success: true, data: result.anggotaProyek?.toJSON() },
      { status: 201 },
    );
  } catch (error) {
    console.error('Error adding anggota proyek:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 },
    );
  }
}
