/**
 * API Route: IKU (Indikator Kinerja Utama) - Single Item
 *
 * Handles get, update, and delete operations for a single IKU.
 *
 * Aturan otorisasi unit (Fase 0 — Multi-Unit Cascade):
 * - GET: PPK/ADMIN_HR/ATASAN dapat membaca. PPK Prov dapat melihat IKU turunan.
 * - PATCH/DELETE: Hanya PPK. Hanya boleh mengubah IKU milik unit sendiri (writeUnitIds).
 */

import { NextRequest, NextResponse } from 'next/server';
import { IKUIdSchema, UpdateIKUSchema } from '@/shared/validations/iku.validation';
import { auth } from '@/infrastructure/auth/auth';
import { resolveDeleteIKUUseCase, resolveGetIKUUseCase, resolveUpdateIKUUseCase } from '@/application/composition/iku';
import { ValidationError } from '@/application/errors/ValidationError';
import { AuthorizationError } from '@/application/errors/AuthorizationError';
import { ok } from '@/interface-adapters/http/api-response';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { invalidatePlanningViews } from '@/infrastructure/cache/api-cache-invalidation';
import { unitScopeOf, getUnitKerjaIdFromSession } from '@/shared/utils/unit-scope';
import { prisma } from '@/infrastructure/database/prisma/client';

function hasAdminRole(session: any): boolean {
  const role = session?.user?.pegawai?.role;
  return role === 'PPK';
}

function canReadIKU(session: any): boolean {
  const role = session?.user?.pegawai?.role;
  return ['PPK', 'ADMIN_HR', 'ATASAN'].includes(role);
}

// GET /api/v1/iku/[id] - Get single IKU
/** GET — Detail satu resource. PPK Prov dapat membaca IKU turunan. */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!canReadIKU(session)) {
      throw new AuthorizationError('Forbidden');
    }

    const { id } = await params;
    const validation = IKUIdSchema.safeParse({ id });
    if (!validation.success) {
      throw new ValidationError('Invalid ID', validation.error.errors);
    }

    const useCase = resolveGetIKUUseCase();
    const result = await useCase.execute({ id });

    if (!result.ok) {
      throw result.error;
    }

    // PPK Prov boleh membaca IKU turunan — verifikasi readUnitIds
    const actorUnitKerjaId = getUnitKerjaIdFromSession(session);
    const scope = await unitScopeOf(prisma, actorUnitKerjaId);
    const ikuUnitKerjaId = result.value.iku.unitKerjaId;

    if (
      ikuUnitKerjaId &&
      scope.readUnitIds.length > 0 &&
      !scope.readUnitIds.includes(ikuUnitKerjaId)
    ) {
      throw new AuthorizationError('Tidak berwenang mengakses IKU ini');
    }

    return ok(result.value.iku.toJSON());
  });
}

// PATCH /api/v1/iku/[id] - Update IKU
/** PATCH — Memperbarui resource. Hanya boleh mengubah IKU unit sendiri. */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!hasAdminRole(session)) {
      throw new AuthorizationError('Forbidden');
    }

    const { id } = await params;
    const idValidation = IKUIdSchema.safeParse({ id });
    if (!idValidation.success) {
      throw new ValidationError('Invalid ID', idValidation.error.errors);
    }

    const body = await request.json();
    const validation = UpdateIKUSchema.safeParse(body);

    if (!validation.success) {
      throw new ValidationError('Validation failed', validation.error.errors);
    }

    // Ambil IKU terlebih dahulu untuk cek unit kerja
    const getUseCase = resolveGetIKUUseCase();
    const getResult = await getUseCase.execute({ id });
    if (!getResult.ok) {
      throw getResult.error;
    }

    // PPK Kab/Kota hanya boleh mengubah IKU unit sendiri
    const actorUnitKerjaId = getUnitKerjaIdFromSession(session);
    const scope = await unitScopeOf(prisma, actorUnitKerjaId);
    const ikuUnitKerjaId = getResult.value.iku.unitKerjaId;

    if (
      ikuUnitKerjaId &&
      !scope.writeUnitIds.includes(ikuUnitKerjaId)
    ) {
      throw new AuthorizationError('Tidak berwenang mengubah IKU unit kerja lain');
    }

    const useCase = resolveUpdateIKUUseCase();
    const result = await useCase.execute({
      id,
      data: validation.data,
    });

    if (!result.ok) {
      throw result.error;
    }

    return ok(result.value.iku.toJSON());
  });
}

// DELETE /api/v1/iku/[id] - Soft delete IKU
/** DELETE — Menghapus resource (soft delete). Hanya boleh menghapus IKU unit sendiri. */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!hasAdminRole(session)) {
      throw new AuthorizationError('Forbidden');
    }

    const { id } = await params;
    const validation = IKUIdSchema.safeParse({ id });
    if (!validation.success) {
      throw new ValidationError('Invalid ID', validation.error.errors);
    }

    // Ambil IKU untuk cek unit kerja sebelum hapus
    const getUseCase = resolveGetIKUUseCase();
    const getResult = await getUseCase.execute({ id });
    if (!getResult.ok) {
      throw getResult.error;
    }

    // PPK Kab/Kota hanya boleh menghapus IKU unit sendiri
    const actorUnitKerjaId = getUnitKerjaIdFromSession(session);
    const scope = await unitScopeOf(prisma, actorUnitKerjaId);
    const ikuUnitKerjaId = getResult.value.iku.unitKerjaId;

    if (
      ikuUnitKerjaId &&
      !scope.writeUnitIds.includes(ikuUnitKerjaId)
    ) {
      throw new AuthorizationError('Tidak berwenang menghapus IKU unit kerja lain');
    }

    const useCase = resolveDeleteIKUUseCase();
    const result = await useCase.execute({ id });

    if (!result.ok) {
      throw result.error;
    }

    await invalidatePlanningViews();

    return ok(null, { message: 'IKU deleted successfully' });
  });
}
