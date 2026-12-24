/**
 * API Route: Tim Anggota [anggotaId] Status (issue #54)
 *
 * Mengubah status lapangan (SESUAI/TIDAK_AKTIF) + catatan satu baris
 * AnggotaTim. Terpisah dari PATCH .../anggota/[anggotaId] (yang hanya untuk
 * ubah peran isKetua, khusus Kepala/Bagian Umum) agar blast radius otorisasi yang
 * lebih luas di sini (self/ketua/Kepala/Bagian Umum) tidak memperluas gate isKetua.
 *
 * Policy: pegawai boleh mengubah statusnya sendiri, ketua tim boleh mengubah
 * status anggota TIM ITU, Kepala/Bagian Umum boleh mengubah siapa pun. Selainnya 403.
 * Tim/anggota di luar scope URL → 404 (tidak membocorkan keberadaan, sama
 * seperti route tim lain). Keanggotaan yang sudah berakhir → 409 (use case).
 */

import { NextRequest, NextResponse } from "next/server";
import { resolveUpdateAnggotaTimStatusUseCase } from "@/application/composition/tim";
import { ValidationError } from "@/application/errors/ValidationError";
import { AuthorizationError } from "@/application/errors/AuthorizationError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok } from "@/interface-adapters/http/api-response";
import { UpdateAnggotaTimStatusSchema } from "@/shared/validations/tim.validation";
import { auth } from "@/infrastructure/auth/auth";
import { auditorWriteDenial } from '@/interface-adapters/http/auditor-write-denial';
import { NotFoundError } from "@/application/errors/NotFoundError";
import { isKepala, isKepalaOrUmum } from '@/application/policies/role-policy';
import { findAnggotaTimInTim } from '@/application/policies/access-tim-policy';
import { isKetuaTim } from '@/application/policies/team-membership';
import { prisma } from '@/infrastructure/database/prisma/client';
import { getPegawaiIdFromSession } from '@/interface-adapters/http/session';
import { unwrap } from '@/interface-adapters/http/unwrap';

type Params = { params: Promise<{ id: string; anggotaId: string }> };

// PATCH /api/v1/tim/:id/anggota/:anggotaId/status
/**
 * PATCH — Ubah status lapangan + catatan. Pegawai boleh mengubah miliknya
 * sendiri, ketua tim boleh mengubah anggota tim itu, Kepala/Bagian Umum boleh
 * mengubah siapa pun. Selainnya ditolak 403.
 */
export async function PATCH(request: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await auth();
    const auditorDenial = auditorWriteDenial(session);
    if (auditorDenial) return auditorDenial;
    if (!session || !session.user?.pegawai) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id: timId, anggotaId } = await params;
    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Baris harus milik tim di URL (IDOR) — dicek sebelum validasi body atau
    // hak akses, dan sengaja TIDAK memfilter deletedAt supaya keanggotaan yang
    // sudah berakhir tetap ditemukan (409 lewat use case), bukan disamarkan 404.
    const anggotaRow = await findAnggotaTimInTim(prisma, anggotaId, timId);
    if (!anggotaRow) {
      throw new NotFoundError("Anggota tim not found");
    }

    // Gate: diri sendiri, ketua tim ini, atau Kepala/Bagian Umum. Selainnya 403.
    const isSelf = anggotaRow.pegawaiId === pegawaiId;
    const isKetuaOfThisTim = isSelf ? false : await isKetuaTim(prisma, pegawaiId, timId);
    const isPrivileged = isKepala(session) || isKepalaOrUmum(session);
    if (!isSelf && !isKetuaOfThisTim && !isPrivileged) {
      throw new AuthorizationError(
        "Forbidden: hanya pegawai yang bersangkutan, ketua tim, atau Kepala/Bagian Umum yang dapat mengubah status keanggotaan",
      );
    }

    const body = await request.json();
    const validation = UpdateAnggotaTimStatusSchema.safeParse(body);
    if (!validation.success) {
      throw new ValidationError("Validation failed", validation.error.errors);
    }

    const useCase = resolveUpdateAnggotaTimStatusUseCase();
    const result = unwrap(await useCase.execute({
      id: anggotaId,
      status: validation.data.status,
      catatan: validation.data.catatan,
      statusDiubahOlehId: pegawaiId,
      actorUserId: session.user.id,
    }));

    return ok(result.anggotaTim?.toJSON());
  });
}
