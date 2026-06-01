/**
 * API Route: Rencana Kinerja Hierarchy
 *
 * Returns the full hierarchy: IKU → Tim → RK Ketua → Proyek → RK Anggota
 * Filtered by periodeId (required).
 */

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/infrastructure/database/prisma/client";
import { auth } from "@/infrastructure/auth/auth";
import { cacheAside, getCacheVersion } from "@/infrastructure/cache/cache-aside";
import { withApiTelemetry } from "@/interface-adapters/http/with-api-telemetry";

// GET /api/v1/rencana-kinerja?periodeId=...
/** GET — Daftar/filter resource. */
export async function GET(request: NextRequest) {
  return withApiTelemetry(request, async () => {
  try {
    const session = await auth();
    if (!session) {
      return { response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
    }

    const searchParams = request.nextUrl.searchParams;
    const periodeId = searchParams.get("periodeId");

    if (!periodeId) {
      return { response: NextResponse.json(
        { error: "periodeId is required" },
        { status: 400 },
      ) };
    }

    const version = await getCacheVersion("rencana-kinerja");
    const cached = await cacheAside({
      key: [
        "rencana-kinerja:v1",
        `user:${session.user?.id ?? "anonymous"}`,
        `pegawai:${session.user?.pegawai?.id ?? "none"}`,
        `role:${session.user?.pegawai?.role ?? "none"}`,
        `periode:${periodeId}`,
        `version:${version}`,
      ].join(":"),
      ttlSeconds: 120,
      load: async () => {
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
                pics: {
                  where: { isPrimary: true },
                  take: 1,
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
                    _count: {
                      select: {
                        aktivitas: {
                          where: { deletedAt: null },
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

    return data;
      },
    });

    return {
      response: NextResponse.json({
      success: true,
      data: cached.value,
      total: cached.value.length,
      }),
      cacheStatus: cached.cacheStatus,
    };
  } catch (error) {
    console.error("Error fetching rencana kinerja hierarchy:", error);
    return { response: NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    ) };
  }
  }, { route: "/api/v1/rencana-kinerja", slowMs: 500 });
}
