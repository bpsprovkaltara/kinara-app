# Refactor IKU → IKI-JPT + Add RK-JPT Model

**Status**: Planning
**Created**: 2026-02-15
**Author**: System Architecture Team

---

## Context

Based on **PENYESUAIAN.md**, the application needs to restructure the performance management hierarchy to align with BPS organizational structure:

### Current Structure
```
IKU (Indikator Kinerja Utama)
 └── RKKetua → IKIKetua → Proyek → RKAnggota → IKIAnggota → TaskItem
```

### Required New Structure
```
JPT Pegawai (Jabatan Pimpinan Tinggi)
 └── RK-JPT (Rencana Kerja JPT) — NEW MODEL
      └── IKI-JPT (Indikator Kinerja Individu JPT) — RENAMED FROM IKU
           └── Tim (assigned)
                └── RK Ketua → IKI Ketua → Proyek → RK Anggota → IKI Anggota → Task Item
```

### Key Changes from PENYESUAIAN.md

- **Line 3**: Each JPT official has multiple RK-JPT, each RK-JPT has multiple IKI-JPT
- **Line 4**: "iki jpt = iku (ganti iku menjadi iki-jpt)" — IKU must be renamed to IKI-JPT
- **Line 6**: Each IKI-JPT is assigned to a team, then team leader creates RK Ketua

### Why This Refactoring

The current IKU model represents organization-wide indicators tied directly to performance periods. The new structure introduces an intermediate layer (RK-JPT) that represents individual JPT officials' work plans, making the hierarchy more aligned with organizational accountability (each unit kerja has a JPT who creates RK-JPT, which contains multiple IKI-JPT indicators that are then assigned to teams).

---

## Implementation Plan

This refactoring has **2 major phases** executed in sequence:

### PHASE 1: Create RK-JPT Model (New Feature)
Add new model without breaking existing code.

### PHASE 2: Rename IKU → IKI-JPT (Comprehensive Refactoring)
Rename across 27+ files, update relationships, migrate data.

---

## PHASE 1: Create RK-JPT Model

### 1.1 Database Schema

**File**: `prisma/schema.prisma`

**Add new model** (after UnitKerja model, around line 172):

```prisma
// ============================================================================
// RK JPT (Rencana Kerja JPT)
// ============================================================================

model RKJPT {
  id             String  @id @default(uuid())
  pegawaiId      String  @map("pegawai_id")     // Must be jenisJabatan = 'JPT'
  organizationId String  @map("organization_id")
  periodeId      String  @map("periode_id")
  unitKerjaId    String  @map("unit_kerja_id")
  code           String  // "RK-JPT-01"
  name           String  @db.VarChar(500)
  description    String? @db.Text
  sortOrder      Float   @default(65535) @map("sort_order")

  createdAt DateTime  @default(now()) @map("created_at")
  updatedAt DateTime  @updatedAt @map("updated_at")
  deletedAt DateTime? @map("deleted_at")

  // Relations
  pegawai      Pegawai        @relation(fields: [pegawaiId], references: [id])
  organization Organization   @relation(fields: [organizationId], references: [id], onDelete: Cascade)
  periode      PeriodeKinerja @relation(fields: [periodeId], references: [id], onDelete: Cascade)
  unitKerja    UnitKerja      @relation(fields: [unitKerjaId], references: [id])

  // Has many (added in Phase 2)
  ikiJpt IKIJPT[]

  @@unique([pegawaiId, periodeId, code, deletedAt])
  @@map("rk_jpt")
}
```

**Add to related models**:

1. **Pegawai model** (line 218): Add `rkJpt RKJPT[]`
2. **Organization model** (line 114): Add `rkJpt RKJPT[]`
3. **PeriodeKinerja model** (line 263): Add `rkJpt RKJPT[]`
4. **UnitKerja model** (line 167): Add `rkJpt RKJPT[]`

### 1.2 Core Layer - Entity

**Create**: `src/core/entities/RKJPT.ts`

- `RKJPTProps` interface with all fields
- `RKJPT` class with:
  - Constructor with validation (code required, name required, pegawaiId required, unitKerjaId required)
  - Getters for all properties
  - `update()`, `softDelete()`, `restore()`, `toJSON()` methods

### 1.3 Core Layer - Repository Interface

**Create**: `src/core/repositories/IRKJPTRepository.ts`

- `CreateRKJPTDTO` - pegawaiId, organizationId, periodeId, unitKerjaId, code, name, description?, sortOrder?
- `UpdateRKJPTDTO` - name?, description?, sortOrder? (partial)
- `RKJPTFilters` - pegawaiId?, organizationId?, periodeId?, unitKerjaId?, includeDeleted?
- `IRKJPTRepository` interface with 8 methods:
  - create, findById, findAll, update, softDelete, restore, codeExists, count

### 1.4 Infrastructure Layer - Prisma Repository

**Create**: `src/infrastructure/database/repositories/PrismaRKJPTRepository.ts`

Follow pattern from PrismaIKURepository with:
- Soft delete filtering (WHERE deletedAt IS NULL)
- Code uniqueness check: `codeExists(pegawaiId, periodeId, code, excludeId?)`
- Include relations: pegawai, organization, periode, unitKerja
- `toDomain()` mapper method

### 1.5 Use Cases

**Create folder**: `src/core/use-cases/rk-jpt/`

**Create 5 use case files**:

1. **CreateRKJPT.ts**
   - Validate pegawai.jenisJabatan === 'JPT' (only JPT officials can create RK-JPT)
   - Check code uniqueness via codeExists
   - Create RKJPT entity

2. **ListRKJPT.ts**
   - Accept filters: pegawaiId, organizationId, periodeId, unitKerjaId
   - Return array + count

3. **GetRKJPT.ts**
   - Find by ID
   - Return null if not found

4. **UpdateRKJPT.ts**
   - Partial update (name, description, sortOrder)
   - Return updated entity

5. **DeleteRKJPT.ts**
   - Soft delete
   - Return success boolean

### 1.6 Validation Schema

**Create**: `src/shared/validations/rk-jpt.validation.ts`

```typescript
export const CreateRKJPTSchema = z.object({
  pegawaiId: z.string().uuid(),
  organizationId: z.string().uuid(),
  periodeId: z.string().uuid(),
  unitKerjaId: z.string().uuid(),
  code: z.string().min(1).max(50),
  name: z.string().min(1).max(500),
  description: z.string().optional(),
  sortOrder: z.number().optional(),
});

export const UpdateRKJPTSchema = z.object({
  name: z.string().min(1).max(500).optional(),
  description: z.string().optional(),
  sortOrder: z.number().optional(),
});
```

### 1.7 API Routes

**Create**: `src/app/api/v1/rk-jpt/route.ts`

- **GET** `/api/v1/rk-jpt` - List with filters (organizationId, periodeId, pegawaiId, unitKerjaId)
- **POST** `/api/v1/rk-jpt` - Create (validate JPT role, check code uniqueness)

**Create**: `src/app/api/v1/rk-jpt/[id]/route.ts`

- **GET** `/api/v1/rk-jpt/:id` - Get single
- **PATCH** `/api/v1/rk-jpt/:id` - Update
- **DELETE** `/api/v1/rk-jpt/:id` - Soft delete

### 1.8 Frontend - React Hooks

**Create**: `src/presentation/hooks/use-rk-jpt.ts`

React Query hooks:
- `useRKJPTList(filters)` - enabled when organizationId available
- `useRKJPT(id)` - enabled when id available
- `useCreateRKJPT()` - invalidate lists on success
- `useUpdateRKJPT()` - invalidate lists + detail on success
- `useDeleteRKJPT()` - invalidate lists on success

### 1.9 Frontend - Page Component

**Create**: `src/app/(dashboard)/rk-jpt/page.tsx`

Follow pattern from `src/app/(dashboard)/iku/page.tsx`:
- AppShell with breadcrumb
- Search bar + Create button (only for JPT officials)
- Table with columns: Code, Name, JPT, Unit Kerja, Periode, Actions
- Create dialog: pegawaiId (dropdown filtered by jenisJabatan = 'JPT'), unitKerjaId, code, name, description
- Edit dialog: same fields except pegawaiId (immutable)
- Delete confirmation dialog
- Error/success toasts

### 1.10 Navigation

**Update**: `src/presentation/components/layout/sidebar.tsx` (line 42-44)

```typescript
if (isPPK) {
  perencanaanItems.push({ href: "/rk-jpt", label: "RK-JPT", icon: FileText });
  perencanaanItems.push({ href: "/iku", label: "IKU", icon: Target }); // Will become "IKI-JPT" in Phase 2
}
```

**Update**: `src/presentation/components/layout/mobile-sidebar.tsx`

Same changes as sidebar.tsx

---

## PHASE 2: Rename IKU → IKI-JPT

This phase renames IKU across **27+ files** and updates all relationships.

### 2.1 Database Schema Changes

**File**: `prisma/schema.prisma`

**Rename IKU model to IKIJPT** (line 354-377):

```prisma
// ============================================================================
// IKI JPT (Indikator Kinerja Individu JPT) - formerly IKU
// ============================================================================

model IKIJPT {
  id             String  @id @default(uuid())
  rkJptId        String  @map("rk_jpt_id")      // NEW: parent RK-JPT
  timId          String? @map("tim_id")         // NEW: assigned team (optional)
  organizationId String  @map("organization_id") // Keep for query performance
  periodeId      String  @map("periode_id")     // Keep for query performance
  code           String  // "IKI-JPT-01"
  name           String  @db.VarChar(500)
  description    String? @db.Text
  target         Decimal @db.Decimal(5, 2)      // Target percentage (0-100)
  sortOrder      Float   @default(65535) @map("sort_order")

  createdAt DateTime  @default(now()) @map("created_at")
  updatedAt DateTime  @updatedAt @map("updated_at")
  deletedAt DateTime? @map("deleted_at")

  // Relations
  rkJpt        RKJPT          @relation(fields: [rkJptId], references: [id], onDelete: Cascade)
  tim          Tim?           @relation(fields: [timId], references: [id])
  organization Organization   @relation(fields: [organizationId], references: [id], onDelete: Cascade)
  periode      PeriodeKinerja @relation(fields: [periodeId], references: [id], onDelete: Cascade)

  // Has many
  rkKetua     RKKetua[]
  targetAspek TargetAspek[]

  @@unique([rkJptId, code, deletedAt])
  @@map("iki_jpt")
}
```

**Update RKKetua model** (line 383-405):

```prisma
model RKKetua {
  id          String   @id @default(uuid())
  ikiJptId    String   @map("iki_jpt_id")  // RENAMED from ikuId
  timId       String   @map("tim_id")
  // ... rest unchanged

  ikiJpt IKIJPT @relation(fields: [ikiJptId], references: [id], onDelete: Cascade)  // RENAMED from iku
  tim    Tim    @relation(fields: [timId], references: [id], onDelete: Cascade)

  @@unique([ikiJptId, code, deletedAt])  // UPDATED from ikuId
  @@map("rk_ketua")
}
```

**Update TargetAspek enum** (line 296-300):

```prisma
enum TargetAspekOwnerType {
  IKI_JPT      // RENAMED from IKU
  IKI_KETUA
  IKI_ANGGOTA
}
```

**Update TargetAspek model** (line 549-572):

```prisma
model TargetAspek {
  // ... other fields

  // Polymorphic relations
  ikiJpt       IKIJPT?     @relation(fields: [ikiJptId], references: [id], onDelete: Cascade)  // RENAMED
  ikiJptId     String?     @map("iki_jpt_id")                                                   // RENAMED from ikuId
  ikiKetua     IKIKetua?   @relation(fields: [ikiKetuaId], references: [id], onDelete: Cascade)
  ikiKetuaId   String?     @map("iki_ketua_id")
  ikiAnggota   IKIAnggota? @relation(fields: [ikiAnggotaId], references: [id], onDelete: Cascade)
  ikiAnggotaId String?     @map("iki_anggota_id")

  @@unique([ownerType, ownerId, aspek, deletedAt])
  @@map("target_aspek")
}
```

**Update Tim model** (line 327):

```prisma
model Tim {
  // ... other fields

  anggota  AnggotaTim[]
  rkKetua  RKKetua[]
  ikiJpt   IKIJPT[]      // NEW: teams can have IKI-JPT assigned
}
```

**Update Organization model** (line 114):

```prisma
ikiJpt IKIJPT[]  // RENAMED from iku
```

**Update PeriodeKinerja model** (line 263):

```prisma
ikiJpt IKIJPT[]  // RENAMED from iku
```

### 2.2 Database Migration Strategy

**Create 4 sequential migrations**:

1. **Migration: Create rk_jpt table**
   ```sql
   CREATE TABLE "rk_jpt" (...);
   -- Add indexes and constraints
   ```

2. **Migration: Rename iku to iki_jpt**
   ```sql
   ALTER TABLE "iku" RENAME TO "iki_jpt";
   ALTER TABLE "iki_jpt" ADD COLUMN "rk_jpt_id" TEXT;  -- Nullable initially
   ALTER TABLE "iki_jpt" ADD COLUMN "tim_id" TEXT;
   -- Update unique constraint from [periodeId, code] to [rkJptId, code]
   ```

3. **Migration: Update foreign keys in rk_ketua**
   ```sql
   ALTER TABLE "rk_ketua" RENAME COLUMN "iku_id" TO "iki_jpt_id";
   -- Update FK constraint
   -- Update unique constraint
   ```

4. **Migration: Update target_aspek**
   ```sql
   ALTER TYPE "TargetAspekOwnerType" RENAME VALUE 'IKU' TO 'IKI_JPT';
   ALTER TABLE "target_aspek" RENAME COLUMN "iku_id" TO "iki_jpt_id";
   UPDATE "target_aspek" SET "owner_type" = 'IKI_JPT' WHERE "owner_type" = 'IKU';
   ```

**Data Migration Script**: `prisma/migrations/migrate-iku-to-ikijpt.ts`

```typescript
/**
 * For each unique (organizationId, periodeId) in existing IKU:
 * 1. Find JPT official for that organization
 * 2. Create RK-JPT record: "RK-JPT-Migration-2026"
 * 3. Update all IKU from that org/periode to set rkJptId
 */
async function migrateIKUToIKIJPT() {
  // Group IKU by (organizationId, periodeId)
  // Create one RK-JPT per group
  // Link all IKU in group to that RK-JPT
}
```

### 2.3 Core Layer - File Renames

**Rename files and update all class names, interfaces, types**:

1. **Entity**:
   - `src/core/entities/IKU.ts` → `IKIJPT.ts`
   - Update: `IKU` class → `IKIJPT`, `IKUProps` → `IKIJPTProps`
   - Add fields: `rkJptId: string`, `timId?: string`

2. **Repository Interface**:
   - `src/core/repositories/IIKURepository.ts` → `IIKIJPTRepository.ts`
   - Update: `IIKURepository` → `IIKIJPTRepository`
   - Update DTOs: `CreateIKUDTO` → `CreateIKIJPTDTO`, etc.
   - Add `rkJptId` (required) and `timId` (optional) to DTOs

3. **Repository Implementation**:
   - `src/infrastructure/database/repositories/PrismaIKURepository.ts` → `PrismaIKIJPTRepository.ts`
   - Update class name and Prisma references: `prisma.iKU` → `prisma.iKIJPT`

4. **Use Cases** (rename folder and 5 files):
   - `src/core/use-cases/iku/` → `iki-jpt/`
   - `CreateIKU.ts` → `CreateIKIJPT.ts`
   - `GetIKU.ts` → `GetIKIJPT.ts`
   - `ListIKU.ts` → `ListIKIJPT.ts`
   - `UpdateIKU.ts` → `UpdateIKIJPT.ts`
   - `DeleteIKU.ts` → `DeleteIKIJPT.ts`
   - Update all class names, imports, request/response types

5. **Validation Schema**:
   - `src/shared/validations/iku.validation.ts` → `iki-jpt.validation.ts`
   - Update: `CreateIKUSchema` → `CreateIKIJPTSchema`, `UpdateIKUSchema` → `UpdateIKIJPTSchema`
   - Add `rkJptId: z.string().uuid()` to CreateSchema
   - Add `timId: z.string().uuid().optional()` to both schemas

6. **API Routes**:
   - `src/app/api/v1/iku/` → `iki-jpt/`
   - Update `route.ts` and `[id]/route.ts`
   - Update endpoint path: `/api/v1/iku` → `/api/v1/iki-jpt`
   - Update imports, use cases, types

7. **Frontend Page**:
   - `src/app/(dashboard)/iku/` → `iki-jpt/`
   - Update `page.tsx`: all UI text ("IKU" → "IKI-JPT"), imports, hooks
   - Add RK-JPT selection dropdown in create/edit dialogs
   - Add Team assignment dropdown (optional)

8. **React Hooks**:
   - `src/presentation/hooks/use-iku.ts` → `use-iki-jpt.ts`
   - Update hook names: `useIKU` → `useIKIJPT`, `useIKUList` → `useIKIJPTList`, etc.
   - Update query keys: `['iku']` → `['iki-jpt']`
   - Update API path: `/api/v1/iku` → `/api/v1/iki-jpt`

### 2.4 Update References in Other Models

**RKKetua files (8 files to update)**:

1. `src/core/entities/RKKetua.ts` - Field: `ikuId` → `ikiJptId`
2. `src/core/repositories/IRKKetuaRepository.ts` - DTOs: `ikuId` → `ikiJptId`
3. `src/infrastructure/database/repositories/PrismaRKKetuaRepository.ts` - Prisma refs: `iku` → `ikiJpt`
4. All 5 use cases in `src/core/use-cases/rk-ketua/` - Update field names
5. `src/shared/validations/rk-ketua.validation.ts` - Schema: `ikuId` → `ikiJptId`
6. `src/app/api/v1/rk-ketua/route.ts` and `[id]/route.ts` - Query params, field names
7. `src/presentation/hooks/use-rk-ketua.ts` - Type references
8. `src/app/(dashboard)/rk-ketua/page.tsx` - UI references

**TargetAspek files (6 files to update)**:

1. `src/core/entities/TargetAspek.ts` - Enum: `IKU` → `IKI_JPT`, field: `ikuId` → `ikiJptId`
2. `src/core/repositories/ITargetAspekRepository.ts` - DTOs update
3. `src/infrastructure/database/repositories/PrismaTargetAspekRepository.ts` - Prisma refs
4. All use cases in `src/core/use-cases/target-aspek/` - Update enum and field
5. `src/shared/validations/target-aspek.validation.ts` - Enum value
6. `src/app/api/v1/target-aspek/route.ts` - Validation

### 2.5 Update Seed Data

**File**: `prisma/seed.ts`

**Update lines 269-295** (IKU creation):

```typescript
// 1. Create RK-JPT first
const rkJpt = await prisma.rKJPT.create({
  data: {
    pegawaiId: adminPegawai.id,  // Assuming adminPegawai is JPT
    organizationId: organization.id,
    periodeId: periode.id,
    unitKerjaId: unitKerja.id,
    code: "RK-JPT-01",
    name: "Rencana Kerja Kepala Dinas 2026",
    description: "Rencana kerja JPT untuk tahun anggaran 2026",
    sortOrder: 1,
  },
});

// 2. Create IKI-JPT (formerly IKU) under RK-JPT
const ikiJpt = await prisma.iKIJPT.create({
  data: {
    rkJptId: rkJpt.id,
    timId: tim.id,  // Assign to team
    organizationId: organization.id,
    periodeId: periode.id,
    code: "IKI-JPT-01",
    name: "Meningkatkan Kualitas Pembelajaran Nasional",
    description: "Indikator utama peningkatan kualitas pembelajaran",
    target: 40,
    sortOrder: 1,
  },
});

const ikiJpt2 = await prisma.iKIJPT.create({
  data: {
    rkJptId: rkJpt.id,
    timId: tim.id,
    organizationId: organization.id,
    periodeId: periode.id,
    code: "IKI-JPT-02",
    name: "Meningkatkan Akses Pendidikan",
    description: "Indikator peningkatan akses dan pemerataan pendidikan",
    target: 30,
    sortOrder: 2,
  },
});
```

**Update RKKetua creation** (line 298):

```typescript
const rkKetua = await prisma.rKKetua.create({
  data: {
    ikiJptId: ikiJpt.id,  // Changed from ikuId
    timId: tim.id,
    // ... rest same
  },
});
```

**Update TargetAspek creation** (lines 440-473):

```typescript
await prisma.targetAspek.create({
  data: {
    ownerType: "IKI_JPT",  // Changed from "IKU"
    ownerId: ikiJpt.id,
    ikiJptId: ikiJpt.id,   // Changed from ikuId
    // ... rest same
  },
});
```

### 2.6 UI Navigation Updates

**File**: `src/presentation/components/layout/sidebar.tsx` (line 43)

```typescript
if (isPPK) {
  perencanaanItems.push({ href: "/rk-jpt", label: "RK-JPT", icon: FileText });
  perencanaanItems.push({ href: "/iki-jpt", label: "IKI-JPT", icon: Target });  // Changed from "/iku"
}
```

**File**: `src/presentation/components/layout/mobile-sidebar.tsx`

Same changes as sidebar.tsx

---

## Critical Files for Implementation

### Phase 1 (RK-JPT):
1. **prisma/schema.prisma** - Add RKJPT model and relations
2. **src/core/entities/RKJPT.ts** - Domain entity
3. **src/infrastructure/database/repositories/PrismaRKJPTRepository.ts** - Data access
4. **src/app/api/v1/rk-jpt/route.ts** - API endpoints
5. **src/app/(dashboard)/rk-jpt/page.tsx** - UI page

### Phase 2 (IKU → IKI-JPT):
1. **prisma/schema.prisma** - Rename IKU to IKIJPT, update all relations
2. **prisma/migrations/migrate-iku-to-ikijpt.ts** - Data migration script
3. **src/core/entities/IKIJPT.ts** - Renamed entity
4. **src/infrastructure/database/repositories/PrismaIKIJPTRepository.ts** - Renamed repository
5. **src/app/api/v1/iki-jpt/route.ts** - Renamed API routes

---

## Implementation Sequence

### Week 1: RK-JPT Implementation (No Breaking Changes)
1. **Day 1-2**: Add RKJPT model to schema, create entity + repository
2. **Day 3**: Create use cases + validation schema
3. **Day 4**: Create API routes + test with Postman
4. **Day 5**: Create frontend hooks + page component

### Week 2: IKU → IKI-JPT Preparation
1. **Day 1-2**: Rename core layer files (entities, repositories, use cases)
2. **Day 3**: Write migration scripts (schema + data migration)
3. **Day 4**: Update all references (RKKetua, TargetAspek)
4. **Day 5**: Update frontend (hooks, pages, navigation)

### Week 3: Migration Execution
1. **Day 1**: Test migration in development database
2. **Day 2**: Run migration on staging, verify data integrity
3. **Day 3**: Integration testing (full hierarchy flow)
4. **Day 4**: Production migration + monitoring
5. **Day 5**: Post-migration cleanup + documentation

---

## Key Design Decisions

1. **Denormalized Fields in IKI-JPT**: Keep `organizationId` and `periodeId` in IKI-JPT for query performance, even though inherited from RK-JPT.

2. **Code Format**: Use hyphens in display ("RK-JPT-01", "IKI-JPT-01") for consistency with existing codes.

3. **Team Assignment**: `timId` is optional in IKI-JPT - allows creation without team assignment, JPT can assign later.

4. **Authorization**: Only JPT officials (jenisJabatan = 'JPT') can create RK-JPT. Validate in API layer.

5. **Data Migration**: Create default RK-JPT for each (organizationId, periodeId) pair from existing IKU data, preserving all existing records.

6. **Cascading Deletes**: Deleting RK-JPT soft-deletes all child IKI-JPT, which cascade to RKKetua → IKIKetua → etc.

---

## Verification Checklist

### Phase 1: RK-JPT
- [ ] Schema migration creates rk_jpt table successfully
- [ ] Can create RK-JPT via API (POST /api/v1/rk-jpt)
- [ ] Can list RK-JPT filtered by pegawaiId, periodeId
- [ ] Frontend page shows RK-JPT list with JPT name, unit kerja
- [ ] Only JPT officials can create RK-JPT (authorization check)
- [ ] Code uniqueness validation works (per pegawaiId + periodeId)

### Phase 2: IKI-JPT Rename
- [ ] Schema migration renames iku → iki_jpt table
- [ ] All 27+ files renamed without compilation errors
- [ ] Data migration creates default RK-JPT and links existing IKU
- [ ] All existing IKI-JPT have rkJptId populated
- [ ] RKKetua references updated (ikuId → ikiJptId)
- [ ] TargetAspek ownerType updated (IKU → IKI_JPT)
- [ ] API endpoints work: GET/POST/PATCH/DELETE /api/v1/iki-jpt
- [ ] Frontend page shows IKI-JPT with parent RK-JPT
- [ ] Can create IKI-JPT under RK-JPT
- [ ] Can assign IKI-JPT to team (optional timId)
- [ ] Seed data creates full hierarchy: RK-JPT → IKI-JPT → Tim → RK Ketua
- [ ] Navigation updated: sidebar shows "RK-JPT" and "IKI-JPT"

### Integration Tests
- [ ] Create RK-JPT → Create IKI-JPT → Assign to Team → Team leader creates RK Ketua (full flow)
- [ ] Soft delete RK-JPT cascades to IKI-JPT
- [ ] Filters work: GET /api/v1/iki-jpt?rkJptId=X&timId=Y
- [ ] Authorization: Non-JPT cannot create RK-JPT (403 error)

---

## Files Summary

### Total Files to Create (Phase 1): ~10 files
- 1 schema update (prisma/schema.prisma)
- 1 entity (RKJPT.ts)
- 1 repository interface (IRKJPTRepository.ts)
- 1 repository implementation (PrismaRKJPTRepository.ts)
- 5 use cases (CreateRKJPT, GetRKJPT, ListRKJPT, UpdateRKJPT, DeleteRKJPT)
- 1 validation schema (rk-jpt.validation.ts)
- 2 API routes (route.ts, [id]/route.ts)
- 1 React hook (use-rk-jpt.ts)
- 1 page component (page.tsx)
- 2 navigation updates (sidebar.tsx, mobile-sidebar.tsx)

### Total Files to Modify/Rename (Phase 2): ~27+ files
- 1 schema update (prisma/schema.prisma)
- 8 core layer renames (entity, repository, 5 use cases, validation)
- 1 infrastructure rename (PrismaIKIJPTRepository.ts)
- 3 API routes (iki-jpt/route.ts, [id]/route.ts)
- 1 React hook rename (use-iki-jpt.ts)
- 1 page rename (iki-jpt/page.tsx)
- 8 RKKetua file updates
- 6 TargetAspek file updates
- 1 seed data update (seed.ts)
- 2 navigation updates

---

## Risk Mitigation

### High-Risk Operations
1. **Database Migrations**: Test thoroughly in development before production
2. **Data Migration**: Backup database before running migration script
3. **Breaking Changes**: Phase 2 requires downtime or careful deployment strategy
4. **Foreign Key Updates**: Ensure all references updated atomically

### Rollback Plan
1. Keep database backup before Phase 2 migration
2. Version control all code changes
3. Test rollback procedure in staging
4. Document rollback SQL scripts
5. Plan for data reconciliation if needed

---

## Next Steps

1. Review and approve this plan
2. Create feature branch: `feature/refactor-iku-to-ikijpt`
3. Start Phase 1 implementation
4. After Phase 1 is stable and deployed, begin Phase 2
5. Monitor production after each phase deployment

---

**Document Version**: 1.0
**Last Updated**: 2026-02-15
