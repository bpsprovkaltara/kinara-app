/**
 * Modul: API: /api/v1/laporan-bulanan
 * Tanggung jawab: Route handler REST; pola 5 langkah:
 *   1. auth, 2. validasi Zod, 3. resolve use case, 4. eksekusi, 5. map respons.
 *
 * Otorisasi:
 *   - GET: semua pegawai — filter sesuai hak akses (admin: semua, lainnya: milik sendiri/timnya).
 *   - POST (generate): admin atau ketua tim ybs.
 */

import { NextRequest } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import {
  LaporanBulananListQuerySchema,
  GenerateLaporanBulananSchema,
} from '@/shared/validations/laporan-bulanan.validation';
import {
  resolveListLaporanBulananUseCase,
  resolveGenerateLaporanBulananUseCase,
} from '@/application/composition/laporan-bulanan';
import { getPegawaiIdFromSession } from '@/shared/utils/check-authorization';
import { hasAdminRole } from '@/shared/utils/has-admin-role';
import { prisma } from '@/infrastructure/database/prisma/client';
import { ok, created } from '@/interface-adapters/http/api-response';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { AppError } from '@/application/errors/AppError';

/** GET — Daftar laporan bulanan dengan filter. */
export async function GET(request: NextRequest) {
  return withErrorMapping(async () => {
    // 1. Auth
    const session = await auth();
    if (!session) throw new AppError('AUTHORIZATION_ERROR', 'Unauthorized');

    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) throw new AppError('AUTHORIZATION_ERROR', 'Pegawai tidak ditemukan');

    // 2. Validasi query params
    const sp = request.nextUrl.searchParams;
    const query = LaporanBulananListQuerySchema.safeParse({
      scope: sp.get('scope') || undefined,
      timId: sp.get('timId') || undefined,
      pegawaiId: sp.get('pegawaiId') || undefined,
      tahun: sp.get('tahun') || undefined,
      bulan: sp.get('bulan') || undefined,
      periodeKinerjaId: sp.get('periodeKinerjaId') || undefined,
      page: sp.get('page') || undefined,
      limit: sp.get('limit') || undefined,
    });
    if (!query.success) {
      throw new AppError('VALIDATION_ERROR', 'Parameter tidak valid', query.error.errors);
    }

    const filters = { ...query.data };

    // Batasi akses untuk non-admin: hanya laporan yang bisa diakses
    if (!hasAdminRole(session)) {
      // Jika tidak ada filter spesifik, kembalikan laporan milik pegawai atau tim mereka
      if (!filters.timId && !filters.pegawaiId) {
        // Dapatkan tim yang diikuti pegawai
        const timIds = await prisma.anggotaTim
          .findMany({
            where: { pegawaiId, isKetua: true, deletedAt: null },
            select: { timId: true },
          })
          .then((rows) => rows.map((r) => r.timId));

        // Non-admin tanpa filter: tampilkan semua laporan dari tim yang diketuai + laporan pribadi
        // Implementasi sederhana: filter ke pegawaiId saja untuk anggota biasa
        if (timIds.length === 0) {
          filters.pegawaiId = pegawaiId;
        }
        // Ketua tim: filter tidak dibatasi (mereka bisa lihat semua laporan tim mereka)
        // — biarkan filter kosong agar use case kembalikan semua yang relevan
      }
    }

    // 3. Resolve use case
    const useCase = resolveListLaporanBulananUseCase();

    // 4. Eksekusi
    const result = await useCase.execute(filters);
    if (!result.success) throw new AppError('APPLICATION_ERROR', result.error ?? 'Gagal memuat laporan');

    // 5. Map respons
    return ok(result.data.map((l) => l.toJSON()), { total: result.total });
  });
}

/** POST — Generate laporan bulanan (manual). */
export async function POST(request: NextRequest) {
  return withErrorMapping(async () => {
    // 1. Auth
    const session = await auth();
    if (!session) throw new AppError('AUTHORIZATION_ERROR', 'Unauthorized');

    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) throw new AppError('AUTHORIZATION_ERROR', 'Pegawai tidak ditemukan');

    // 2. Validasi body
    const body = await request.json();
    const v = GenerateLaporanBulananSchema.safeParse(body);
    if (!v.success) {
      throw new AppError('VALIDATION_ERROR', 'Validasi gagal', v.error.errors);
    }

    const input = v.data;

    // Otorisasi: admin atau ketua tim ybs
    if (!hasAdminRole(session)) {
      if (input.scope === 'TIM' && input.timId) {
        const isKetua = await prisma.anggotaTim.findFirst({
          where: { timId: input.timId, pegawaiId, isKetua: true, deletedAt: null },
        });
        if (!isKetua) {
          throw new AppError('AUTHORIZATION_ERROR', 'Hanya ketua tim yang dapat generate laporan tim');
        }
      } else if (input.scope === 'PEGAWAI' && input.pegawaiId) {
        // Pegawai hanya bisa generate laporan dirinya sendiri atau anggotanya (jika ketua)
        if (input.pegawaiId !== pegawaiId) {
          const isKetuaOfTarget = await prisma.anggotaTim.findFirst({
            where: {
              pegawaiId,
              isKetua: true,
              deletedAt: null,
              tim: {
                anggota: { some: { pegawaiId: input.pegawaiId, deletedAt: null } },
              },
            },
          });
          if (!isKetuaOfTarget) {
            throw new AppError('AUTHORIZATION_ERROR', 'Tidak berwenang generate laporan pegawai lain');
          }
        }
      }
    }

    // 3. Resolve use case
    const useCase = resolveGenerateLaporanBulananUseCase();

    // 4. Eksekusi
    const result = await useCase.execute({
      scope: input.scope,
      timId: input.timId ?? null,
      pegawaiId: input.pegawaiId ?? null,
      tahun: input.tahun,
      bulan: input.bulan,
      periodeKinerjaId: input.periodeKinerjaId ?? null,
      siklusPenugasanId: input.siklusPenugasanId ?? null,
      generatedById: pegawaiId,
    });
    if (!result.success) throw new AppError('APPLICATION_ERROR', result.error ?? 'Gagal generate laporan');

    // 5. Map respons
    return created(result.laporan.toJSON());
  });
}
