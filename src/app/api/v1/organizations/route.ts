/**
 * API Route: Organizations
 *
 * Handles CRUD operations for organizations following Clean Architecture.
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/infrastructure/database/prisma/client';
import { PrismaOrganizationRepository } from '@/infrastructure/database/repositories/PrismaOrganizationRepository';
import { CreateOrganizationUseCase } from '@/core/use-cases/organization/CreateOrganization';
import { ListOrganizationsUseCase } from '@/core/use-cases/organization/ListOrganizations';
import { CreateOrganizationSchema } from '@/shared/validations/organization.validation';
import { auth } from '@/infrastructure/auth/auth';

// GET /api/v1/organizations - List all organizations
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Get query params
    const searchParams = request.nextUrl.searchParams;
    const name = searchParams.get('name') || undefined;

    // Create repository and use case
    const repository = new PrismaOrganizationRepository(prisma);
    const useCase = new ListOrganizationsUseCase(repository);

    // Execute use case
    const result = await useCase.execute({
      filters: { name },
    });

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      data: result.organizations.map((org) => org.toJSON()),
      total: result.total,
    });
  } catch (error) {
    console.error('Error fetching organizations:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// POST /api/v1/organizations - Create new organization
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Parse and validate request body
    const body = await request.json();
    const validation = CreateOrganizationSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: validation.error.errors },
        { status: 400 }
      );
    }

    // Create repository and use case
    const repository = new PrismaOrganizationRepository(prisma);
    const useCase = new CreateOrganizationUseCase(repository);

    // Execute use case
    const result = await useCase.execute({
      ...validation.data,
      createdById: session.user.id,
    });

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json(
      {
        success: true,
        data: result.organization?.toJSON(),
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error creating organization:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
