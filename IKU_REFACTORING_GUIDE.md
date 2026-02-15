# IKU Refactoring Quick Guide

**Date**: February 11, 2025  
**Status**: ✅ Database Complete | ⏳ Code Layer Pending

---

## What Changed?

### Before
```
RKJPT → IKIJPT → RKKetua → Proyek → RKAnggota → IKIAnggota → TaskItem
```

### After
```
IKU → RKKetua → Proyek → RKAnggota → IKIAnggota → TaskItem
```

**Key Changes:**
1. ❌ **REMOVED**: RKJPT model (entire layer deleted)
2. ✅ **RENAMED**: IKIJPT → IKU (Indikator Kinerja Utama)
3. ✅ **UPDATED**: RKKetua now references `ikuId` (was `ikiJptId`)

---

## Database Changes ✅ COMPLETE

### Schema Updates
```prisma
// OLD (DELETED)
model RKJPT { ... }
model IKIJPT { ... }

// NEW
model IKU {
  id             String  @id @default(uuid())
  organizationId String
  periodeId      String
  timId          String?  // Optional Tim assignment
  code           String   // "IKU-01"
  name           String
  target         Decimal  // 0-100%
  
  // Relations
  rkKetua RKKetua[]
  
  @@map("iku")
}

model RKKetua {
  ikuId String @map("iku_id")  // Changed from ikiJptId
  iku   IKU    @relation(...)
}
```

### Migration Executed
```bash
npm run db:generate    # ✅ Done
npx prisma db push     # ✅ Done
npm run db:seed        # ✅ Done
```

### Verification
```bash
npx tsx -e "
import { PrismaClient } from '@prisma/client';
const p = new PrismaClient();
p.iKU.findMany().then(r => console.log('IKU:', r.length));
"
# Output: IKU: 2 ✅
```

---

## Code Changes ⏳ TODO

### Priority 1: Core Domain
```bash
# DELETE these files
rm src/core/entities/RKJPT.ts
rm src/core/entities/IKIJPT.ts
rm src/core/repositories/IRKJPTRepository.ts
rm src/core/repositories/IIKIJPTRepository.ts
rm -rf src/core/use-cases/rk-jpt/
rm -rf src/core/use-cases/iki-jpt/

# CREATE these files
# src/core/entities/IKU.ts
# src/core/repositories/IIKURepository.ts
# src/core/use-cases/iku/

# UPDATE these files
# src/core/entities/RKKetua.ts (ikiJptId → ikuId)
# src/core/repositories/IRKKetuaRepository.ts
# src/core/use-cases/rk-ketua/
```

### Priority 2: Infrastructure
```bash
# DELETE
rm src/infrastructure/database/repositories/PrismaRKJPTRepository.ts
rm src/infrastructure/database/repositories/PrismaIKIJPTRepository.ts

# CREATE
# src/infrastructure/database/repositories/PrismaIKURepository.ts

# UPDATE
# src/infrastructure/database/repositories/PrismaRKKetuaRepository.ts
```

### Priority 3: API & Validation
```bash
# DELETE
rm -rf src/app/api/v1/rk-jpt/
rm -rf src/app/api/v1/iki-jpt/
rm src/shared/validations/rk-jpt.validation.ts
rm src/shared/validations/iki-jpt.validation.ts

# CREATE
# src/app/api/v1/iku/route.ts
# src/app/api/v1/iku/[id]/route.ts
# src/shared/validations/iku.validation.ts

# UPDATE
# src/shared/validations/rk-ketua.validation.ts
# src/app/api/v1/rk-ketua/route.ts
```

### Priority 4: UI
```bash
# DELETE
rm -rf src/app/(dashboard)/rk-jpt/
rm -rf src/app/(dashboard)/iki-jpt/
rm src/presentation/hooks/use-rk-jpt.ts
rm src/presentation/hooks/use-iki-jpt.ts

# CREATE
# src/app/(dashboard)/iku/page.tsx
# src/presentation/hooks/use-iku.ts

# UPDATE
# src/app/(dashboard)/rk-ketua/page.tsx
# src/presentation/hooks/use-rk-ketua.ts
# Navigation components (remove RK JPT menu, update IKU menu)
```

---

## Quick Reference

### Model Mapping
| Old Name | New Name | Change Type |
|----------|----------|-------------|
| RKJPT | — | DELETED |
| IKIJPT | IKU | RENAMED |
| RKKetua | RKKetua | UPDATED (foreign key) |

### Field Mapping
| Model | Old Field | New Field |
|-------|-----------|-----------|
| IKU | rkJptId | — (removed) |
| RKKetua | ikiJptId | ikuId |

### Code Prefix Changes
| Old | New | Example |
|-----|-----|---------|
| RKJPT-## | — | Deleted |
| IKIJPT-## | IKU-## | IKU-01 |
| RK-K-## | RKK-## | RKK-01 |

---

## Testing Checklist

- [x] Database schema updated
- [x] Prisma Client generated
- [x] Database seeded successfully
- [x] IKU records exist
- [x] RKKetua references IKU
- [ ] TypeScript compiles without errors
- [ ] Core entities work correctly
- [ ] API endpoints functional
- [ ] UI pages display correctly
- [ ] CRUD operations work
- [ ] Navigation updated

---

## Example: Creating IKU

### Database (Already Working ✅)
```typescript
const iku = await prisma.iKU.create({
  data: {
    organizationId: "...",
    periodeId: "...",
    timId: "...",  // Optional
    code: "IKU-01",
    name: "Meningkatkan Kualitas Pembelajaran",
    target: 40,
  }
});
```

### API (TODO - After Code Layer)
```typescript
// POST /api/v1/iku
{
  "organizationId": "uuid",
  "periodeId": "uuid",
  "timId": "uuid",  // optional
  "code": "IKU-01",
  "name": "Meningkatkan Kualitas Pembelajaran",
  "description": "...",
  "target": 40
}
```

### UI Form (TODO)
```tsx
<Select label="IKU" value={ikuId} onChange={setIkuId}>
  {ikus.map(iku => (
    <option key={iku.id} value={iku.id}>
      {iku.code} - {iku.name}
    </option>
  ))}
</Select>
```

---

## Common Patterns

### Find IKU by ID
```typescript
const iku = await prisma.iKU.findUnique({
  where: { id },
  include: {
    tim: true,
    rkKetua: true,
  }
});
```

### List IKU with Filters
```typescript
const ikus = await prisma.iKU.findMany({
  where: {
    organizationId,
    periodeId,
    deletedAt: null,
  },
  orderBy: { sortOrder: 'asc' },
});
```

### Create RKKetua under IKU
```typescript
const rkKetua = await prisma.rKKetua.create({
  data: {
    ikuId: iku.id,  // Direct reference
    timId: tim.id,
    code: "RKK-01",
    name: "Program Pelatihan",
    status: "DRAFT",
  }
});
```

---

## Rollback (If Needed)

```bash
# Restore old schema
git checkout HEAD~1 prisma/schema.prisma

# Reset database
npx prisma migrate reset --force

# Seed old data
npm run db:seed
```

---

## Next Steps

1. **Start with Core Domain**: Create IKU entity and repository
2. **Update Use Cases**: Remove RKJPT/IKIJPT, add IKU use cases
3. **Infrastructure Layer**: Implement Prisma repositories
4. **API Layer**: Create IKU endpoints
5. **UI Layer**: Build IKU management pages
6. **Testing**: Verify all functionality works
7. **Documentation**: Update user guide

---

## Resources

- **Schema**: `prisma/schema.prisma`
- **Seed Data**: `prisma/seed.ts`
- **Summary Doc**: `REFACTOR_IKU_SUMMARY.md`
- **Project Guide**: `CLAUDE.md`

---

**Status**: Database refactoring complete. Ready for code layer implementation.  
**Estimated Remaining Time**: 10-12 hours  
**Impact**: Medium - Structural changes, thorough testing required