# IKU Refactoring - Next Steps Implementation Guide

**Current Status**: Core Domain Complete (40%)  
**Next Phase**: Infrastructure → API → UI  
**Estimated Time**: 10-12 hours remaining

---

## Phase 5: Infrastructure Layer (Priority 1)

### Step 5.1: Create PrismaIKURepository

**File**: `src/infrastructure/database/repositories/PrismaIKURepository.ts`

```typescript
import { PrismaClient } from '@prisma/client';
import { IIKURepository, CreateIKUDTO, UpdateIKUDTO, IKUFilters } from '@/core/repositories/IIKURepository';
import { IKU } from '@/core/entities/IKU';

export class PrismaIKURepository implements IIKURepository {
  constructor(private prisma: PrismaClient) {}

  private toDomain(record: any): IKU {
    return new IKU({
      id: record.id,
      organizationId: record.organizationId,
      periodeId: record.periodeId,
      timId: record.timId,
      code: record.code,
      name: record.name,
      description: record.description,
      target: Number(record.target),
      sortOrder: record.sortOrder,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
      deletedAt: record.deletedAt,
    });
  }

  async create(data: CreateIKUDTO): Promise<IKU> {
    const record = await this.prisma.iKU.create({
      data: {
        organizationId: data.organizationId,
        periodeId: data.periodeId,
        timId: data.timId,
        code: data.code,
        name: data.name,
        description: data.description,
        target: data.target,
        sortOrder: data.sortOrder ?? 65535,
      },
    });
    return this.toDomain(record);
  }

  async findById(id: string): Promise<IKU | null> {
    const record = await this.prisma.iKU.findUnique({ where: { id } });
    return record ? this.toDomain(record) : null;
  }

  async findAll(filters?: IKUFilters): Promise<IKU[]> {
    const where: any = {};
    if (filters?.organizationId) where.organizationId = filters.organizationId;
    if (filters?.periodeId) where.periodeId = filters.periodeId;
    if (filters?.timId) where.timId = filters.timId;
    if (!filters?.includeDeleted) where.deletedAt = null;
    if (filters?.search) {
      where.OR = [
        { name: { contains: filters.search, mode: 'insensitive' } },
        { code: { contains: filters.search, mode: 'insensitive' } },
      ];
    }

    const page = filters?.page || 1;
    const limit = filters?.limit || 20;

    const records = await this.prisma.iKU.findMany({
      where,
      orderBy: { sortOrder: 'asc' },
      skip: (page - 1) * limit,
      take: limit,
    });

    return records.map((r) => this.toDomain(r));
  }

  async update(id: string, data: UpdateIKUDTO): Promise<IKU> {
    const record = await this.prisma.iKU.update({
      where: { id },
      data: {
        timId: data.timId !== undefined ? data.timId : undefined,
        code: data.code,
        name: data.name,
        description: data.description,
        target: data.target,
        sortOrder: data.sortOrder,
      },
    });
    return this.toDomain(record);
  }

  async softDelete(id: string): Promise<void> {
    await this.prisma.iKU.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }

  async restore(id: string): Promise<IKU> {
    const record = await this.prisma.iKU.update({
      where: { id },
      data: { deletedAt: null },
    });
    return this.toDomain(record);
  }

  async codeExists(organizationId: string, periodeId: string, code: string, excludeId?: string): Promise<boolean> {
    const where: any = { organizationId, periodeId, code, deletedAt: null };
    if (excludeId) where.id = { not: excludeId };
    const count = await this.prisma.iKU.count({ where });
    return count > 0;
  }

  async count(filters?: IKUFilters): Promise<number> {
    const where: any = {};
    if (filters?.organizationId) where.organizationId = filters.organizationId;
    if (filters?.periodeId) where.periodeId = filters.periodeId;
    if (!filters?.includeDeleted) where.deletedAt = null;
    return this.prisma.iKU.count({ where });
  }
}
```

### Step 5.2: Update PrismaRKKetuaRepository

**File**: `src/infrastructure/database/repositories/PrismaRKKetuaRepository.ts`

**Changes needed**:
1. Replace `ikiJptId` with `ikuId` in all occurrences
2. Update include relations from `ikiJpt` to `iku`
3. Update codeExists method signature

**Command**:
```bash
# Quick find and replace
cd src/infrastructure/database/repositories/
sed -i '' 's/ikiJptId/ikuId/g' PrismaRKKetuaRepository.ts
sed -i '' 's/ikiJpt:/iku:/g' PrismaRKKetuaRepository.ts
sed -i '' 's/ikiJpt\./iku\./g' PrismaRKKetuaRepository.ts
```

### Step 5.3: Delete Old Repositories

```bash
rm src/infrastructure/database/repositories/PrismaRKJPTRepository.ts
rm src/infrastructure/database/repositories/PrismaIKIJPTRepository.ts
```

### Step 5.4: Verify Infrastructure

```bash
npm run type-check
# Should show no errors in infrastructure layer
```

---

## Phase 6: Validation Schemas (Priority 2)

### Step 6.1: Create iku.validation.ts

**File**: `src/shared/validations/iku.validation.ts`

```typescript
import { z } from 'zod';

export const CreateIKUSchema = z.object({
  organizationId: z.string().uuid('Invalid organization ID'),
  periodeId: z.string().uuid('Invalid periode ID'),
  timId: z.string().uuid('Invalid tim ID').optional(),
  code: z.string().min(1, 'Code is required').max(50, 'Code too long'),
  name: z.string().min(1, 'Name is required').max(500, 'Name too long'),
  description: z.string().max(2000, 'Description too long').optional(),
  target: z.number().min(0, 'Target must be at least 0').max(100, 'Target cannot exceed 100'),
  sortOrder: z.number().optional(),
});

export const UpdateIKUSchema = z.object({
  timId: z.string().uuid('Invalid tim ID').nullable().optional(),
  code: z.string().min(1).max(50).optional(),
  name: z.string().min(1).max(500).optional(),
  description: z.string().max(2000).optional(),
  target: z.number().min(0).max(100).optional(),
  sortOrder: z.number().optional(),
}).partial();

export const IKUFilterSchema = z.object({
  organizationId: z.string().uuid().optional(),
  periodeId: z.string().uuid().optional(),
  timId: z.string().uuid().optional(),
  search: z.string().optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

export type CreateIKUInput = z.infer<typeof CreateIKUSchema>;
export type UpdateIKUInput = z.infer<typeof UpdateIKUSchema>;
export type IKUFilters = z.infer<typeof IKUFilterSchema>;
```

### Step 6.2: Update rk-ketua.validation.ts

```bash
cd src/shared/validations/
sed -i '' 's/ikiJptId/ikuId/g' rk-ketua.validation.ts
```

### Step 6.3: Delete Old Validation Files

```bash
rm src/shared/validations/rk-jpt.validation.ts
rm src/shared/validations/iki-jpt.validation.ts
```

---

## Phase 7: API Routes (Priority 3)

### Step 7.1: Create IKU API Route

**File**: `src/app/api/v1/iku/route.ts`

```typescript
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/infrastructure/database/prisma/client';
import { PrismaIKURepository } from '@/infrastructure/database/repositories/PrismaIKURepository';
import { CreateIKUUseCase } from '@/core/use-cases/iku/CreateIKU';
import { ListIKUUseCase } from '@/core/use-cases/iku/ListIKU';
import { CreateIKUSchema, IKUFilterSchema } from '@/shared/validations/iku.validation';
import { auth } from '@/infrastructure/auth/auth';

// GET /api/v1/iku
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const searchParams = request.nextUrl.searchParams;
    const filterInput = {
      organizationId: searchParams.get('organizationId') || undefined,
      periodeId: searchParams.get('periodeId') || undefined,
      timId: searchParams.get('timId') || undefined,
      search: searchParams.get('search') || undefined,
      page: searchParams.get('page') || undefined,
      limit: searchParams.get('limit') || undefined,
    };

    const validation = IKUFilterSchema.safeParse(filterInput);
    if (!validation.success) {
      return NextResponse.json(
        { error: 'Invalid filters', details: validation.error.errors },
        { status: 400 }
      );
    }

    const repository = new PrismaIKURepository(prisma);
    const useCase = new ListIKUUseCase(repository);
    const result = await useCase.execute({ filters: validation.data });

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      data: result.data?.map((iku) => iku.toJSON()),
      total: result.total,
    });
  } catch (error) {
    console.error('Error fetching IKU:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// POST /api/v1/iku
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const validation = CreateIKUSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: validation.error.errors },
        { status: 400 }
      );
    }

    const repository = new PrismaIKURepository(prisma);
    const useCase = new CreateIKUUseCase(repository);
    const result = await useCase.execute(validation.data);

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json(
      { success: true, data: result.iku?.toJSON() },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error creating IKU:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
```

**File**: `src/app/api/v1/iku/[id]/route.ts`

Create similar structure with GET, PATCH, DELETE for single IKU operations.

### Step 7.2: Update RK Ketua API Routes

```bash
cd src/app/api/v1/rk-ketua/
sed -i '' 's/ikiJptId/ikuId/g' route.ts
sed -i '' 's/ikiJptId/ikuId/g' [id]/route.ts
```

### Step 7.3: Delete Old API Routes

```bash
rm -rf src/app/api/v1/rk-jpt
rm -rf src/app/api/v1/iki-jpt
```

---

## Phase 8: Presentation Hooks (Priority 4)

### Step 8.1: Create use-iku.ts

**File**: `src/presentation/hooks/use-iku.ts`

Follow the same pattern as `use-pegawai.ts` or other hooks. Key points:
- Query keys structure
- useIKUList with filters
- useIKU for single item
- Mutations for create/update/delete
- Proper TypeScript interfaces

### Step 8.2: Update use-rk-ketua.ts

Replace `ikiJptId` with `ikuId` in filters and interfaces.

### Step 8.3: Delete Old Hooks

```bash
rm src/presentation/hooks/use-rk-jpt.ts
rm src/presentation/hooks/use-iki-jpt.ts
```

---

## Phase 9: UI Pages (Priority 5)

### Step 9.1: Create IKU Management Page

**File**: `src/app/(dashboard)/iku/page.tsx`

Features needed:
- List view with table
- Filters: organization, periode, tim, search
- Create dialog/modal
- Edit dialog/modal
- Delete confirmation
- Pagination
- Status badges
- Links to RK Ketua

### Step 9.2: Update RK Ketua Page

**File**: `src/app/(dashboard)/rk-ketua/page.tsx`

Updates needed:
- Change IKU dropdown (not IKIJPT)
- Update filters to use `ikuId`
- Update breadcrumbs
- Update hierarchy display

### Step 9.3: Delete Old Pages

```bash
rm -rf src/app/(dashboard)/rk-jpt
rm -rf src/app/(dashboard)/iki-jpt
```

---

## Testing Commands

```bash
# Type check
npm run type-check

# Build
npm run build

# Run tests
npm test

# Dev server
npm run dev
```

---

## Verification Checklist

After each phase:

- [ ] No TypeScript errors
- [ ] Build succeeds
- [ ] Database queries work
- [ ] API endpoints return correct data
- [ ] UI renders without errors
- [ ] CRUD operations functional
- [ ] Navigation works
- [ ] No console errors

---

## Quick Reference

### Find & Replace Commands

```bash
# Core domain (already done)
# Infrastructure
find src/infrastructure -type f -name "*.ts" -exec sed -i '' 's/ikiJptId/ikuId/g' {} +
find src/infrastructure -type f -name "*.ts" -exec sed -i '' 's/ikiJpt:/iku:/g' {} +

# API routes
find src/app/api/v1 -type f -name "*.ts" -exec sed -i '' 's/ikiJptId/ikuId/g' {} +

# Hooks
find src/presentation/hooks -type f -name "*.ts" -exec sed -i '' 's/ikiJptId/ikuId/g' {} +

# UI
find src/app/\(dashboard\) -type f -name "*.tsx" -exec sed -i '' 's/ikiJptId/ikuId/g' {} +
```

---

## Progress Tracking

Update `IKU_REFACTOR_PROGRESS.md` after completing each phase:

```markdown
### 5. Infrastructure Layer (100% ✅)
- [x] Created PrismaIKURepository
- [x] Updated PrismaRKKetuaRepository
- [x] Deleted old repositories
```

---

## Need Help?

Reference files:
- `REFACTOR_IKU_SUMMARY.md` - Complete overview
- `IKU_REFACTORING_GUIDE.md` - Quick guide
- `IKU_REFACTOR_PROGRESS.md` - Current progress
- `CLAUDE.md` - Project structure

---

**Estimated completion time**: 10-12 hours  
**Current status**: Ready to continue with Infrastructure layer  
**No blockers**: All dependencies resolved