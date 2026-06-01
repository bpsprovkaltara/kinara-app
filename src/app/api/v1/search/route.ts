/**
 * Modul: API: /api/v1/search
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/infrastructure/database/prisma/client';
import { auth } from '@/infrastructure/auth/auth';
import { cacheAside, getCacheVersion } from '@/infrastructure/cache/cache-aside';
import { withApiTelemetry } from '@/interface-adapters/http/with-api-telemetry';
import {
  buildAktivitasListScope,
  buildPegawaiListScope,
  buildProyekListScope,
  buildRKAnggotaListScope,
  buildRKKetuaListScope,
  buildTimListScope,
} from '@/shared/utils/api-list-scope';

/** GET — Daftar/filter resource. */
export async function GET(request: NextRequest) {
  return withApiTelemetry(request, async () => {
    try {
      const session = await auth();
      if (!session) {
        return { response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
      }

      const searchParams = request.nextUrl.searchParams;
      const query = searchParams.get('q') || '';
      const limitParam = Number.parseInt(searchParams.get('limit') || '5', 10);
      const limit = Number.isFinite(limitParam) && limitParam > 0
        ? Math.min(limitParam, 10)
        : 5;

      if (query.trim().length < 2) {
        return {
          response: NextResponse.json({
            success: true,
            data: { proyek: [], rkAnggota: [], rkKetua: [], tim: [], pegawai: [], aktivitas: [] },
          }),
        };
      }

      const q = query.trim();
      const searchVersion = await getCacheVersion('search');
      const cached = await cacheAside({
        key: [
          'search:v1',
          `user:${session.user?.id ?? 'anonymous'}`,
          `pegawai:${session.user?.pegawai?.id ?? 'none'}`,
          `role:${session.user?.pegawai?.role ?? 'none'}`,
          `q:${q.toLowerCase()}`,
          `limit:${limit}`,
          `version:${searchVersion}`,
        ].join(':'),
        ttlSeconds: 60,
        load: async () => {

          const [proyek, rkAnggota, rkKetua, tim, pegawai, aktivitas] = await Promise.all([
            prisma.proyek.findMany({
              where: {
                AND: [
                  {
                    OR: [
                      { name: { contains: q, mode: 'insensitive' } },
                      { code: { contains: q, mode: 'insensitive' } },
                    ],
                    deletedAt: null,
                  },
                  buildProyekListScope(session),
                ],
              },
              take: limit,
              select: { id: true, name: true, code: true },
            }),
            prisma.rKAnggota.findMany({
              where: {
                AND: [
                  {
                    OR: [
                      { name: { contains: q, mode: 'insensitive' } },
                      { code: { contains: q, mode: 'insensitive' } },
                    ],
                    deletedAt: null,
                  },
                  buildRKAnggotaListScope(session),
                ],
              },
              take: limit,
              select: { id: true, name: true, code: true },
            }),
            prisma.rKKetua.findMany({
              where: {
                AND: [
                  {
                    OR: [
                      { name: { contains: q, mode: 'insensitive' } },
                      { code: { contains: q, mode: 'insensitive' } },
                    ],
                    deletedAt: null,
                  },
                  buildRKKetuaListScope(session),
                ],
              },
              take: limit,
              select: { id: true, name: true, code: true },
            }),
            prisma.tim.findMany({
              where: {
                AND: [
                  { name: { contains: q, mode: 'insensitive' }, deletedAt: null },
                  buildTimListScope(session),
                ],
              },
              take: limit,
              select: { id: true, name: true },
            }),
            prisma.pegawai.findMany({
              where: {
                AND: [
                  {
                    OR: [
                      { namaLengkap: { contains: q, mode: 'insensitive' } },
                      { nip: { contains: q, mode: 'insensitive' } },
                    ],
                    deletedAt: null,
                  },
                  buildPegawaiListScope(session),
                ],
              },
              take: limit,
              select: { id: true, namaLengkap: true, nip: true, jabatan: true },
            }),
            prisma.aktivitas.findMany({
              where: {
                AND: [
                  {
                    OR: [
                      { name: { contains: q, mode: 'insensitive' } },
                      { code: { contains: q, mode: 'insensitive' } },
                    ],
                    deletedAt: null,
                  },
                  buildAktivitasListScope(session),
                ],
              },
              take: limit,
              select: { id: true, name: true, code: true, status: true },
            }),
          ]);

          return {
            proyek,
            rkAnggota,
            rkKetua,
            tim,
            pegawai,
            aktivitas,
          };
        },
      });

      return {
        response: NextResponse.json({
          success: true,
          data: cached.value,
        }),
        cacheStatus: cached.cacheStatus,
      };
    } catch (error) {
      console.error('Error performing global search:', error);
      return {
        response: NextResponse.json(
          { error: 'Internal server error' },
          { status: 500 }
        ),
      };
    }
  }, { route: '/api/v1/search', slowMs: 300 });
}
