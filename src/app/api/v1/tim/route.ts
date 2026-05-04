/**
 * API Route: Tim
 *
 * Handles CRUD operations for tim (teams) following Clean Architecture.
 */

import { NextRequest, NextResponse } from 'next/server';
import { CreateTimSchema } from '@/shared/validations/tim.validation';
import { auth } from '@/infrastructure/auth/auth';
import { ValidationError } from '@/application/errors/ValidationError';
import { resolveCreateTimUseCase, resolveListTimUseCase } from '@/application/composition/tim';
import { created, ok } from '@/interface-adapters/http/api-response';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';

// GET /api/v1/tim - List all tim with relations
export async function GET(request: NextRequest) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const searchParams = request.nextUrl.searchParams;
    const search = searchParams.get('search') || undefined;
    const page = parseInt(searchParams.get('page') || '1', 10);
    const limit = parseInt(searchParams.get('limit') || '20', 10);
    const useCase = resolveListTimUseCase();
    const result = await useCase.execute({
      filters: {
        name: search,
        page,
        limit,
      },
    });

    if (!result.ok) {
      throw result.error;
    }

    return ok(
      result.value.data.map((tim) => tim.toJSON()),
      { total: result.value.total },
    );
  });
}

// POST /api/v1/tim - Create new tim
export async function POST(request: NextRequest) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const validation = CreateTimSchema.safeParse(body);

    if (!validation.success) {
      throw new ValidationError('Validation failed', validation.error.errors);
    }

    const useCase = resolveCreateTimUseCase();
    const result = await useCase.execute(validation.data);

    if (!result.ok) {
      throw result.error;
    }

    return created(result.value.tim.toJSON());
  });
}
