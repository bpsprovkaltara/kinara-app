/**
 * API Route: /api/v1/penugasan-target
 *
 * GET  — List penugasan target (filter: sumberTimId, targetTimId, status)
 * POST — Buat penugasan target baru (Ketua Tim Prov → Ketua Tim Kab/Kota)
 */

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/infrastructure/auth/auth";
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
    const memberships = await prisma.anggotaTim.findMany({
      where: { pegawaiId, deletedAt: null },
      select: { timId: true },
    });
    const allowedTimIds = memberships.map((m) => m.timId);

    const useCase = resolveListPenugasanTargetUseCase();
    const result = await useCase.execute({
      filters: { ...validation.data, allowedTimIds },
    });

    if (!result.ok) {
      throw result.error;
    }

    return ok(result.value.data.map((pt) => pt.toJSON()), {
      total: result.value.total,
    });
  });
}

/** POST /api/v1/penugasan-target — Buat penugasan target baru */
export async function POST(request: NextRequest) {
  return withErrorMapping(async () => {
    const session = await auth();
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
    const result = await useCase.execute({
      ...validation.data,
      satuan: validation.data.satuan,
      actorPegawaiId: pegawaiId,
    });

    if (!result.ok) {
      throw result.error;
    }

    return created(result.value.penugasanTarget.toJSON());
  });
}
