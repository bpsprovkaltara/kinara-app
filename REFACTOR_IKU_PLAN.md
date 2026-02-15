# Refactoring Plan: Remove RK JPT & RK Ketua, Rename IKI JPT → IKU

**Date**: February 11, 2025  
**Status**: Planning  
**Impact**: High - Major structural changes

## Overview

### Current Hierarchy
```
RKJPT (RK JPT) → IKIJPT (IKI JPT) → RKKetua (RK Ketua) → Proyek → RKAnggota → IKIAnggota → TaskItem
```

### New Hierarchy
```
IKU (renamed from IKIJPT) → Proyek → RKAnggota → IKIAnggota → TaskItem
```

### Changes Summary
1. **DELETE**: RKJPT model and all related code
2. **DELETE**: RKKetua model and all related code
3. **RENAME**: IKIJPT → IKU
4. **UPDATE**: Proyek now references IKU directly (instead of RKKetua)
5. **UPDATE**: Tim relationship moves from IKIJPT to IKU

## Database Schema Changes

### Step 1: Update Prisma Schema

#### 1.1 Remove Models
- ❌ Remove `RKJPT` model
- ❌ Remove `RKKetua` model

#### 1.2 Rename IKIJPT → IKU
```prisma
// OLD: model IKIJPT
model IKU {
  id             String  @id @default(uuid())
  organizationId String  @map("organization_id")
  periodeId      String  @map("periode_id")
  timId          String? @map("tim_id")  // Optional: dapat assign ke tim
  code           String  // "IKU-01"
  name           String  @db.VarChar(500)
  description    String? @db.Text
  target         Decimal @db.Decimal(5, 2) // Target persentase (0-100)
  sortOrder      Float   @default(65535) @map("sort_order")

  createdAt DateTime  @default(now()) @map("created_at")
  updatedAt DateTime  @updatedAt @map("updated_at")
  deletedAt DateTime? @map("deleted_at")

  organization Organization   @relation(fields: [organizationId], references: [id], onDelete: Cascade)
  periode      PeriodeKinerja @relation(fields: [periodeId], references: [id], onDelete: Cascade)
  tim          Tim?           @relation(fields: [timId], references: [id])

  // Relations
  proyek       Proyek[]
  targetAspek  TargetAspek[]

  @@unique([organizationId, periodeId, code, deletedAt])
  @@map("iku")  // Table name in database
}
```

#### 1.3 Update Proyek Model
```prisma
model Proyek {
  id          String       @id @default(uuid())
  ikuId       String       @map("iku_id")  // Changed from rkKetuaId
  picId       String       @map("pic_id")
  code        String
  name        String       @db.VarChar(500)
  description String?      @db.Text
  status      StatusProyek @default(DRAFT)
  startDate   DateTime?    @map("start_date") @db.Date
  endDate     DateTime?    @map("end_date") @db.Date
  sortOrder   Float        @default(65535) @map("sort_order")

  createdAt DateTime  @default(now()) @map("created_at")
  updatedAt DateTime  @updatedAt @map("updated_at")
  deletedAt DateTime? @map("deleted_at")

  iku       IKU     @relation(fields: [ikuId], references: [id], onDelete: Cascade)
  pic       Pegawai @relation(fields: [picId], references: [id])

  // Relations
  rkAnggota RKAnggota[]

  @@unique([ikuId, code, deletedAt])
  @@map("proyek")
}
```

#### 1.4 Update TargetAspek Model
```prisma
enum TargetAspekOwnerType {
  IKU           // Changed from IKI_KETUA
  IKI_ANGGOTA
}

model TargetAspek {
  id          String               @id @default(uuid())
  ownerType   TargetAspekOwnerType
  ownerId     String               @map("owner_id")
  aspek       AspekTarget
  targetValue Decimal              @db.Decimal(10, 2)
  satuan      String               @db.VarChar(50)
  description String?              @db.Text

  createdAt DateTime  @default(now()) @map("created_at")
  updatedAt DateTime  @updatedAt @map("updated_at")
  deletedAt DateTime? @map("deleted_at")

  // Polymorphic relations
  iku          IKU?         @relation(fields: [ikuId], references: [id], onDelete: Cascade)
  ikuId        String?      @map("iku_id")
  ikiAnggota   IKIAnggota?  @relation(fields: [ikiAnggotaId], references: [id], onDelete: Cascade)
  ikiAnggotaId String?      @map("iki_anggota_id")

  @@map("target_aspek")
}
```

#### 1.5 Update Tim Model
```prisma
model Tim {
  id             String  @id @default(uuid())
  organizationId String  @map("organization_id")
  name           String
  description    String? @db.Text
  isActive       Boolean @default(true) @map("is_active")

  createdAt DateTime  @default(now()) @map("created_at")
  updatedAt DateTime  @updatedAt @map("updated_at")
  deletedAt DateTime? @map("deleted_at")

  organization Organization @relation(fields: [organizationId], references: [id], onDelete: Cascade)

  // Relations
  anggota AnggotaTim[]
  iku     IKU[]        // Changed from ikiJpt

  @@map("tim")
}
```

#### 1.6 Update PeriodeKinerja Relations
```prisma
model PeriodeKinerja {
  // ... existing fields ...
  
  // Relations - REMOVE rkJpt and ikiJpt
  iku IKU[]  // Only IKU now

  @@unique([organizationId, year, deletedAt])
  @@map("periode_kinerja")
}
```

### Step 2: Database Migration Strategy

#### Option A: Fresh Migration (Development Only)
```bash
# 1. Backup existing data if needed
npm run db:seed  # Save seed script output

# 2. Reset database completely
npx prisma migrate reset --force

# 3. Create new migration
npx prisma migrate dev --name refactor_iku_structure

# 4. Re-seed with new structure
npm run db:seed
```

#### Option B: Data Migration (Production)
```sql
-- 1. Create new IKU table from IKIJPT
CREATE TABLE iku AS SELECT * FROM iki_jpt;

-- 2. Update Proyek to reference IKU
-- Add temporary column
ALTER TABLE proyek ADD COLUMN iku_id_temp UUID;

-- Populate from RKKetua -> IKIJPT chain
UPDATE proyek p
SET iku_id_temp = rk.iki_jpt_id
FROM rk_ketua rk
WHERE p.rk_ketua_id = rk.id;

-- Drop old FK and rename
ALTER TABLE proyek DROP COLUMN rk_ketua_id;
ALTER TABLE proyek RENAME COLUMN iku_id_temp TO iku_id;

-- 3. Update TargetAspek owner references
UPDATE target_aspek
SET owner_type = 'IKU'
WHERE owner_type = 'IKI_KETUA';

-- Map ikiKetuaId to ikuId
-- (complex migration based on IKIJPT -> RKJPT hierarchy)

-- 4. Drop old tables
DROP TABLE rk_ketua CASCADE;
DROP TABLE iki_jpt CASCADE;
DROP TABLE rk_jpt CASCADE;

-- 5. Rename iki_jpt to iku if using rename
ALTER TABLE iki_jpt RENAME TO iku;
```

## Code Changes

### Layer 1: Core Domain Entities

#### Files to DELETE
- ❌ `src/core/entities/RKJPT.ts`
- ❌ `src/core/entities/RKKetua.ts`
- ❌ `src/core/entities/IKIJPT.ts` (will be recreated as IKU.ts)

#### Files to CREATE
- ✅ `src/core/entities/IKU.ts`

```typescript
// src/core/entities/IKU.ts
export interface IKUProps {
  id: string;
  organizationId: string;
  periodeId: string;
  timId?: string;
  code: string;
  name: string;
  description?: string;
  target: number;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
}

export class IKU {
  constructor(private props: IKUProps) {
    this.validate();
  }

  private validate(): void {
    if (!this.props.code) throw new Error('Code is required');
    if (!this.props.name) throw new Error('Name is required');
    if (this.props.target < 0 || this.props.target > 100) {
      throw new Error('Target must be between 0 and 100');
    }
  }

  // Getters
  get id(): string { return this.props.id; }
  get organizationId(): string { return this.props.organizationId; }
  get periodeId(): string { return this.props.periodeId; }
  get timId(): string | undefined { return this.props.timId; }
  get code(): string { return this.props.code; }
  get name(): string { return this.props.name; }
  get description(): string | undefined { return this.props.description; }
  get target(): number { return this.props.target; }
  get sortOrder(): number { return this.props.sortOrder; }
  get createdAt(): Date { return this.props.createdAt; }
  get updatedAt(): Date { return this.props.updatedAt; }
  get deletedAt(): Date | undefined { return this.props.deletedAt; }

  // Methods
  update(updates: Partial<Omit<IKUProps, 'id' | 'createdAt'>>): IKU {
    return new IKU({ ...this.props, ...updates, updatedAt: new Date() });
  }

  softDelete(): IKU {
    return new IKU({ ...this.props, deletedAt: new Date(), updatedAt: new Date() });
  }

  toJSON(): IKUProps {
    return { ...this.props };
  }
}
```

#### Files to UPDATE
- ✅ `src/core/entities/Proyek.ts` - Change `rkKetuaId` to `ikuId`
- ✅ `src/core/entities/TargetAspek.ts` - Update owner types

### Layer 2: Core Repositories

#### Files to DELETE
- ❌ `src/core/repositories/IRKJPTRepository.ts`
- ❌ `src/core/repositories/IRKKetuaRepository.ts`
- ❌ `src/core/repositories/IIKIJPTRepository.ts`

#### Files to CREATE
- ✅ `src/core/repositories/IIKURepository.ts`

```typescript
// src/core/repositories/IIKURepository.ts
import { IKU } from '../entities/IKU';

export interface CreateIKUDTO {
  organizationId: string;
  periodeId: string;
  timId?: string;
  code: string;
  name: string;
  description?: string;
  target: number;
  sortOrder?: number;
}

export interface UpdateIKUDTO {
  timId?: string | null;
  code?: string;
  name?: string;
  description?: string;
  target?: number;
  sortOrder?: number;
}

export interface IKUFilters {
  organizationId?: string;
  periodeId?: string;
  timId?: string;
  search?: string;
  includeDeleted?: boolean;
  page?: number;
  limit?: number;
}

export interface IIKURepository {
  create(data: CreateIKUDTO): Promise<IKU>;
  findById(id: string): Promise<IKU | null>;
  findAll(filters?: IKUFilters): Promise<IKU[]>;
  update(id: string, data: UpdateIKUDTO): Promise<IKU>;
  softDelete(id: string): Promise<void>;
  restore(id: string): Promise<IKU>;
  count(filters?: IKUFilters): Promise<number>;
  codeExists(organizationId: string, periodeId: string, code: string, excludeId?: string): Promise<boolean>;
}
```

#### Files to UPDATE
- ✅ `src/core/repositories/IProyekRepository.ts` - Change `rkKetuaId` to `ikuId`
- ✅ `src/core/repositories/ITargetAspekRepository.ts` - Update owner types

### Layer 3: Core Use Cases

#### Directories to DELETE
- ❌ `src/core/use-cases/rk-jpt/`
- ❌ `src/core/use-cases/rk-ketua/`
- ❌ `src/core/use-cases/iki-jpt/`

#### Directory to CREATE
- ✅ `src/core/use-cases/iku/`
  - CreateIKU.ts
  - GetIKU.ts
  - ListIKU.ts
  - UpdateIKU.ts
  - DeleteIKU.ts

#### Files to UPDATE
- ✅ All use cases in `src/core/use-cases/proyek/` - Update to use `ikuId`
- ✅ `src/core/use-cases/target-aspek/` - Update owner type validation

### Layer 4: Infrastructure

#### Files to DELETE
- ❌ `src/infrastructure/database/repositories/PrismaRKJPTRepository.ts`
- ❌ `src/infrastructure/database/repositories/PrismaRKKetuaRepository.ts`
- ❌ `src/infrastructure/database/repositories/PrismaIKIJPTRepository.ts`

#### Files to CREATE
- ✅ `src/infrastructure/database/repositories/PrismaIKURepository.ts`

#### Files to UPDATE
- ✅ `src/infrastructure/database/repositories/PrismaProyekRepository.ts`
- ✅ `src/infrastructure/database/repositories/PrismaTargetAspekRepository.ts`

### Layer 5: Validation Schemas

#### Files to DELETE
- ❌ `src/shared/validations/rk-jpt.validation.ts`
- ❌ `src/shared/validations/rk-ketua.validation.ts`
- ❌ `src/shared/validations/iki-jpt.validation.ts`

#### Files to CREATE
- ✅ `src/shared/validations/iku.validation.ts`

```typescript
// src/shared/validations/iku.validation.ts
import { z } from 'zod';

export const CreateIKUSchema = z.object({
  organizationId: z.string().uuid(),
  periodeId: z.string().uuid(),
  timId: z.string().uuid().optional(),
  code: z.string().min(1).max(50),
  name: z.string().min(1).max(500),
  description: z.string().optional(),
  target: z.number().min(0).max(100),
  sortOrder: z.number().optional(),
});

export const UpdateIKUSchema = z.object({
  timId: z.string().uuid().nullable().optional(),
  code: z.string().min(1).max(50).optional(),
  name: z.string().min(1).max(500).optional(),
  description: z.string().optional(),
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

#### Files to UPDATE
- ✅ `src/shared/validations/proyek.validation.ts` - Change `rkKetuaId` to `ikuId`

### Layer 6: API Routes

#### Directories to DELETE
- ❌ `src/app/api/v1/rk-jpt/`
- ❌ `src/app/api/v1/rk-ketua/`
- ❌ `src/app/api/v1/iki-jpt/`

#### Directory to CREATE
- ✅ `src/app/api/v1/iku/`
  - `route.ts` - GET (list), POST (create)
  - `[id]/route.ts` - GET, PATCH, DELETE

#### Files to UPDATE
- ✅ `src/app/api/v1/proyek/route.ts` - Update validation and filters

### Layer 7: Presentation Hooks

#### Files to DELETE
- ❌ `src/presentation/hooks/use-rk-jpt.ts`
- ❌ `src/presentation/hooks/use-rk-ketua.ts`
- ❌ `src/presentation/hooks/use-iki-jpt.ts`

#### Files to CREATE
- ✅ `src/presentation/hooks/use-iku.ts`

```typescript
// src/presentation/hooks/use-iku.ts
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiGet, apiPost, apiPatch, apiDelete } from '@/shared/lib/api-client';

interface IKUData {
  id: string;
  organizationId: string;
  periodeId: string;
  timId?: string;
  code: string;
  name: string;
  description?: string;
  target: number;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  tim?: { id: string; name: string };
}

interface IKUListResponse {
  data: IKUData[];
  total: number;
}

const ikuKeys = {
  all: ['iku'] as const,
  lists: () => [...ikuKeys.all, 'list'] as const,
  list: (filters: any) => [...ikuKeys.lists(), filters] as const,
  details: () => [...ikuKeys.all, 'detail'] as const,
  detail: (id: string) => [...ikuKeys.details(), id] as const,
};

export function useIKUList(filters = {}) {
  return useQuery({
    queryKey: ikuKeys.list(filters),
    queryFn: () => apiGet<IKUListResponse>('/iku', filters as Record<string, string>),
  });
}

export function useIKU(id: string) {
  return useQuery({
    queryKey: ikuKeys.detail(id),
    queryFn: () => apiGet<IKUData>(`/iku/${id}`),
    enabled: !!id,
  });
}

export function useCreateIKU() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Record<string, unknown>) => apiPost<IKUData>('/iku', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ikuKeys.lists() });
    },
  });
}

export function useUpdateIKU() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: Record<string, unknown> & { id: string }) =>
      apiPatch<IKUData>(`/iku/${id}`, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ikuKeys.lists() });
      queryClient.invalidateQueries({ queryKey: ikuKeys.detail(variables.id) });
    },
  });
}

export function useDeleteIKU() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiDelete(`/iku/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ikuKeys.lists() });
    },
  });
}
```

#### Files to UPDATE
- ✅ `src/presentation/hooks/use-proyek.ts` - Update interfaces

### Layer 8: UI Pages

#### Pages to DELETE
- ❌ `src/app/(dashboard)/rk-jpt/page.tsx`
- ❌ `src/app/(dashboard)/rk-ketua/page.tsx`
- ❌ `src/app/(dashboard)/iki-jpt/page.tsx`

#### Pages to CREATE
- ✅ `src/app/(dashboard)/iku/page.tsx` - IKU list & CRUD
- ✅ `src/app/(dashboard)/iku/[id]/page.tsx` - IKU detail (optional)

#### Pages to UPDATE
- ✅ `src/app/(dashboard)/proyek/page.tsx` - Update IKU selection
- ✅ `src/app/(dashboard)/proyek/[id]/page.tsx` - Update breadcrumb & hierarchy display
- ✅ `src/app/(dashboard)/page.tsx` - Update dashboard stats

#### Navigation to UPDATE
- ✅ Update sidebar/navigation to remove RK JPT, RK Ketua links
- ✅ Add/Update IKU menu item

### Layer 9: Seed Data

#### File to UPDATE
- ✅ `prisma/seed.ts`

```typescript
// Updated hierarchy:
// 1. Create IKU (no RK JPT or RK Ketua)
const iku = await prisma.iKU.create({
  data: {
    organizationId: organization.id,
    periodeId: periode.id,
    timId: tim.id,  // Can assign to tim
    code: 'IKU-01',
    name: 'Meningkatkan Kualitas Pembelajaran Nasional',
    description: 'Indikator utama peningkatan kualitas pembelajaran',
    target: 40,
    sortOrder: 1,
  },
});

// 2. Create Proyek directly under IKU
const proyek = await prisma.proyek.create({
  data: {
    ikuId: iku.id,  // Direct reference to IKU
    picId: ketuaPegawai.id,
    code: 'PRJ-01',
    name: 'Pelatihan Guru Batch 1',
    description: 'Pelatihan batch pertama untuk 50 guru SD',
    status: 'BERJALAN',
    startDate: new Date('2026-02-01'),
    endDate: new Date('2026-06-30'),
    sortOrder: 1,
  },
});

// 3. Create TargetAspek for IKU
await prisma.targetAspek.createMany({
  data: [
    {
      ownerType: 'IKU',
      ownerId: iku.id,
      ikuId: iku.id,
      aspek: 'KUANTITAS',
      targetValue: 100,
      satuan: 'sekolah',
      description: '100 sekolah menerapkan metode pembelajaran inovatif',
    },
  ],
});

// Rest continues: RKAnggota → IKIAnggota → TaskItem
```

## Testing Strategy

### 1. Unit Tests
- [ ] Test IKU entity validation
- [ ] Test IKU repository methods
- [ ] Test IKU use cases
- [ ] Test Proyek with new ikuId reference

### 2. Integration Tests
- [ ] Test IKU CRUD API endpoints
- [ ] Test Proyek creation with ikuId
- [ ] Test cascading deletes (IKU → Proyek → RKAnggota)
- [ ] Test TargetAspek with new owner types

### 3. Manual Testing Checklist
- [ ] Can create IKU
- [ ] Can assign IKU to Tim (optional)
- [ ] Can create Proyek under IKU
- [ ] Can view IKU hierarchy in dashboard
- [ ] Can delete IKU (cascades to Proyek)
- [ ] Navigation works correctly
- [ ] Breadcrumbs show correct hierarchy
- [ ] Filters work in IKU list

## Migration Checklist

### Pre-Migration
- [ ] Backup production database
- [ ] Document current RK JPT, RK Ketua, IKI JPT records count
- [ ] Create data mapping strategy
- [ ] Test migration on staging environment

### Migration Steps
1. [ ] Update Prisma schema
2. [ ] Generate migration file
3. [ ] Review migration SQL
4. [ ] Run migration on test database
5. [ ] Verify data integrity
6. [ ] Update all code layers
7. [ ] Update seed script
8. [ ] Run tests
9. [ ] Deploy to staging
10. [ ] Verify on staging
11. [ ] Deploy to production

### Post-Migration
- [ ] Verify all IKU records created
- [ ] Verify all Proyek properly linked to IKU
- [ ] Verify TargetAspek updated
- [ ] Check cascade deletes work
- [ ] Monitor for errors
- [ ] Update documentation

## Rollback Plan

If issues are found:

```bash
# 1. Restore database from backup
pg_restore -d ekinerja_skp backup.sql

# 2. Revert code changes
git revert <commit-hash>

# 3. Restart services
pm2 restart all
```

## Documentation Updates

- [ ] Update API documentation
- [ ] Update user guide
- [ ] Update developer README
- [ ] Update CLAUDE.md with new structure
- [ ] Create migration notes

## Estimated Timeline

- **Planning**: 1 day
- **Schema & Core Changes**: 2 days
- **API & Infrastructure**: 2 days
- **UI Updates**: 2 days
- **Testing**: 2 days
- **Migration & Deployment**: 1 day

**Total**: ~10 days

## Risk Assessment

### High Risk
- Data loss during migration
- Broken foreign key relationships
- Cascade delete issues

### Medium Risk
- UI inconsistencies
- Navigation issues
- Performance degradation

### Low Risk
- Minor display issues
- Filter not working
- Sorting issues

## Success Criteria

- [ ] All old models (RKJPT, RKKetua, IKIJPT) removed
- [ ] IKU model working correctly
- [ ] Proyek → IKU relationship functional
- [ ] No TypeScript errors
- [ ] All tests passing
- [ ] UI fully functional
- [ ] Migration completed without data loss
- [ ] Performance acceptable

---

**Author**: Implementation Team  
**Version**: 1.0  
**Last Updated**: February 11, 2025