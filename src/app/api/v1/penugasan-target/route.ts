/**
 * API Route: /api/v1/penugasan-target
 *
 * GET  — List penugasan target (filter: sumberTimId, targetTimId, status)
 * POST — Buat penugasan target baru (Ketua Tim Prov → Ketua Tim Kab/Kota)
 */

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/infrastructure/auth/auth";
import { auditorWriteDenial } from '@/interface-adapters/http/auditor-write-denial';
import {
  CreatePenugasanTargetSchema,
  PenugasanTargetFilterSchema,
} from "@/shared/validations/penugasan-target.validation";
import {
  resolveCreatePenugasanTargetUseCase,
  resolveListPenugasanTargetUseCase,
} from "@/application/composition/penugasan-target";
import { ValidationError } from "@/application/errors/ValidationError";
import { AuthorizationError } from "@/application/errors/AuthorizationError";
import { ok, created } from "@/interface-adapters/http/api-response";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { prisma } from "@/infrastructure/database/prisma/client";
import { unwrap } from '@/interface-adapters/http/unwrap';
import { getMemberTimIds } from "@/application/policies/team-membership";

/** GET /api/v1/penugasan-target — Daftar penugasan target */
export async function GET(request: NextRequest) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const pegawaiId = session.user?.pegawai?.id;
    if (!pegawaiId) {
      throw new AuthorizationError("Pegawai tidak ditemukan di session");
    }

    const searchParams = request.nextUrl.searchParams;
    const filterInput = {
      sumberTimId: searchParams.get("sumberTimId") || undefined,
      targetTimId: searchParams.get("targetTimId") || undefined,
      status: searchParams.get("status") || undefined,
      page: searchParams.get("page") || undefined,
      limit: searchParams.get("limit") || undefined,
    };

    const validation = PenugasanTargetFilterSchema.safeParse(filterInput);
    if (!validation.success) {
      throw new ValidationError("Filter tidak valid", validation.error.errors);
    }

    // Scope keamanan (cegah IDOR): aktor hanya boleh melihat penugasan yang
    // menyentuh tim keanggotaannya. allowedTimIds dipaksa dari server, tidak
    // bisa di-override lewat query param. Tanpa tim → daftar kosong.
    const allowedTimIds = await getMemberTimIds(prisma, pegawaiId);

    const useCase = resolveListPenugasanTargetUseCase();
    const result = unwrap(await useCase.execute({
      filters: { ...validation.data, allowedTimIds },
    }));


    return ok(result.data.map((pt) => pt.toJSON()), {
      total: result.total,
    });
  });
}

/** POST /api/v1/penugasan-target — Buat penugasan target baru */
export async function POST(request: NextRequest) {
  return withErrorMapping(async () => {
    const session = await auth();
    const auditorDenial = auditorWriteDenial(session);
    if (auditorDenial) return auditorDenial;
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const pegawaiId = session.user?.pegawai?.id;
    if (!pegawaiId) {
      throw new AuthorizationError("Pegawai tidak ditemukan di session");
    }

    const body = await request.json();
    const validation = CreatePenugasanTargetSchema.safeParse(body);
    if (!validation.success) {
      throw new ValidationError("Validasi gagal", validation.error.errors);
    }

    const useCase = resolveCreatePenugasanTargetUseCase();
    const result = unwrap(await useCase.execute({
      ...validation.data,
      satuan: validation.data.satuan,
      actorPegawaiId: pegawaiId,
    }));


    return created(result.penugasanTarget.toJSON());
  });
}
