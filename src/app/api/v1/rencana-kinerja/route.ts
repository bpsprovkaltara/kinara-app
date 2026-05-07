/**
 * API Route: Rencana Kinerja Hierarchy
 *
 * Returns the full hierarchy: IKU → Tim → RK Ketua → Proyek → RK Anggota
 * Filtered by periodeId (required).
 */

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/infrastructure/database/prisma/client";
import { auth } from "@/infrastructure/auth/auth";

// GET /api/v1/rencana-kinerja?periodeId=...
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const searchParams = request.nextUrl.searchParams;
    const periodeId = searchParams.get("periodeId");

    if (!periodeId) {
      return NextResponse.json(
        { error: "periodeId is required" },
        { status: 400 },
      );
    }

    const ikuList = await prisma.iKU.findMany({
      where: {
        periodeId,
        deletedAt: null,
      },
      orderBy: { sortOrder: "asc" },
      select: {
        id: true,
        code: true,
        name: true,
        target: true,
        description: true,
        tim: {
          select: {
            id: true,
            name: true,
          },
        },
        rkKetua: {
          where: { deletedAt: null },
          orderBy: { sortOrder: "asc" },
          select: {
            id: true,
            code: true,
            name: true,
            status: true,
            description: true,
            tim: {
              select: {
                id: true,
                name: true,
                anggota: {
                  where: { deletedAt: null },
                  select: {
                    id: true,
                    isKetua: true,
                    pegawai: {
                      select: {
                        id: true,
                        namaLengkap: true,
                        jabatan: true,
                      },
                    },
                  },
                },
              },
            },
            proyek: {
              where: { deletedAt: null },
              orderBy: { sortOrder: "asc" },
              select: {
                id: true,
                code: true,
                name: true,
                status: true,
                description: true,
                startDate: true,
                endDate: true,
                pic: {
                  select: {
                    id: true,
                    namaLengkap: true,
                    jabatan: true,
                  },
                },
                rkAnggota: {
                  where: { deletedAt: null },
                  orderBy: { sortOrder: "asc" },
                  select: {
                    id: true,
                    code: true,
                    name: true,
                    status: true,
                    description: true,
                    anggota: {
                      where: { deletedAt: null },
                      select: {
                        pegawai: {
                          select: {
                            id: true,
                            namaLengkap: true,
                            jabatan: true,
                          },
                        },
                      },
                    },
                    kegiatan: {
                      where: { deletedAt: null },
                      select: {
                        _count: {
                          select: {
                            aktivitas: { where: { deletedAt: null } },
                          },
                        },
                      },
                    },
                  },
                },
                _count: {
                  select: {
                    rkAnggota: {
                      where: { deletedAt: null },
                    },
                  },
                },
              },
            },
            _count: {
              select: {
                proyek: {
                  where: { deletedAt: null },
                },
              },
            },
          },
        },
        _count: {
          select: {
            rkKetua: {
              where: { deletedAt: null },
            },
          },
        },
      },
    });

    // Serialize Decimal fields
    const data = ikuList.map((iku) => ({
      ...iku,
      target: Number(iku.target),
    }));

    return NextResponse.json({
      success: true,
      data,
      total: data.length,
    });
  } catch (error) {
    console.error("Error fetching rencana kinerja hierarchy:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
