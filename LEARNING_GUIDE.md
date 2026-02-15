# 📚 CAKEP e-Kinerja SKP Learning Guide

> **Purpose**: This guide provides a structured path to deeply understand the CAKEP codebase.
> **Target Audience**: Developers who need to maintain, extend, or learn from this system.
> **Time Investment**: Plan 4-6 hours for complete comprehension.

---

## 🎯 What You'll Learn

By the end of this guide, you'll understand:
1. **Clean Architecture** principles and how they're applied
2. **BPS performance management** domain and business rules
3. **7-level hierarchy** from strategic targets to daily tasks
4. **Repository Pattern** and dependency injection
5. **Next.js 15 + Prisma 6** full-stack architecture
6. **Authentication & authorization** with NextAuth v5

---

## 📋 Prerequisites

Before starting, ensure you have:
- ✅ **TypeScript** fundamentals (interfaces, classes, async/await)
- ✅ **React/Next.js** basics (components, Server Components, API Routes)
- ✅ **Prisma** ORM familiarity (schema, queries, migrations)
- ✅ **Clean Architecture** concepts (optional but helpful)

**Don't have these?** Read the Quick Reference section at the end first.

---

## 🗺️ Learning Path

### Phase 1: Foundation (1 hour)
**Goal**: Understand what the system does and why it exists.

#### Step 1.1: Business Domain Understanding
**Read these files in order:**

1. **CLAUDE.md** (20 mins)
   - Overview of the system
   - Performance management hierarchy
   - Authorization rules
   - Database design highlights

2. **prisma/schema.prisma** (30 mins)
   - Focus on these sections:
     - Lines 1-22: Documentation header
     - Lines 24-55: User & Auth models
     - Lines 91-221: Organization & Employee models
     - Lines 240-264: PeriodeKinerja model
     - Lines 310-599: Performance hierarchy (Tim → TaskItem)

   **Key Concepts to Grasp:**
   - **Multi-tenancy**: `Organization` model enables multiple BPS offices
   - **Soft delete**: `deletedAt` field on all models
   - **Many-to-many**: `AnggotaTim` join table for team membership
   - **Polymorphic**: `TargetAspek` links to IKU, IKIKetua, or IKIAnggota
   - **Hierarchy**: IKU → RKKetua → IKIKetua → Proyek → RKAnggota → IKIAnggota → TaskItem

3. **Draw the Hierarchy** (10 mins)
   ```
   Organization (BPS Pusat)
   └── PeriodeKinerja (Year 2026)
       └── IKU (95% on-time publications)
           └── TargetAspek (KUANTITAS: 100 reports)
           └── RKKetua (Team Survey's plan)
               └── IKIKetua (Survey quality ≥ 90%)
                   └── TargetAspek (KUALITAS: 90%)
                   └── Proyek (Q1 Census - West Java)
                       └── RKAnggota (Member A's plan)
                           └── IKIAnggota (Data entry ≥ 98%)
                               └── TaskItem (Visit Block A)
   ```

**🎯 Checkpoint**: Can you explain the flow from organizational target to employee task?

---

### Phase 2: Clean Architecture Core (1.5 hours)
**Goal**: Understand the domain layer (business logic).

#### Step 2.1: Entity Pattern
**Read these files:**

1. **src/core/entities/IKU.ts** (15 mins)
   - Read ALL comments top to bottom
   - Notice:
     - `IKUProps` interface defines state
     - Private `props`, public getters (encapsulation)
     - `validate()` enforces business rules
     - `update()` returns NEW instance (immutability)
     - `softDelete()` and `restore()` methods
     - No Prisma, no HTTP, no framework code (pure domain)

2. **Hands-On Exercise** (10 mins)
   ```typescript
   // Try this in your head or IDE:
   const iku = new IKU({
     id: '123',
     organizationId: 'org-456',
     periodeId: 'periode-789',
     code: 'IKU-01',
     name: 'Test IKU',
     target: 95,
     sortOrder: 1,
     createdAt: new Date(),
     updatedAt: new Date()
   });

   // What happens here?
   const updated = iku.update({ target: 98 });
   console.log(iku.target); // Still 95 (immutable!)
   console.log(updated.target); // Now 98

   // What happens here?
   const iku2 = new IKU({ ...iku, target: 150 }); // Throws Error!
   ```

3. **Compare with other entities** (10 mins)
   - Open `src/core/entities/TaskItem.ts`
   - Open `src/core/entities/Proyek.ts`
   - Notice: Same pattern, different domain concepts

**🔑 Key Takeaway**: Entities are self-validating, immutable domain models with business logic.

#### Step 2.2: Repository Pattern
**Read these files:**

1. **src/core/repositories/IIKURepository.ts** (20 mins)
   - Read ALL comments for each method
   - Key insights:
     - **Interface** defines contract (the "Port" in Hexagonal Architecture)
     - **DTOs** (CreateIKUDTO, UpdateIKUDTO) separate from entities
     - **Filters** for querying
     - Methods return domain entities, not database models
     - No implementation details (that's infrastructure layer)

2. **Mental Model** (5 mins)
   ```
   Use Case
      ↓ (depends on interface)
   IIKURepository (interface/contract)
      ↑ (implements interface)
   PrismaIKURepository (concrete implementation)
      ↓ (uses)
   Prisma Client
      ↓ (connects to)
   PostgreSQL Database
   ```

3. **Compare repositories** (10 mins)
   - Scan `src/core/repositories/` directory
   - Notice: All follow same pattern (create, findById, findAll, update, softDelete)

**🔑 Key Takeaway**: Repositories abstract data access; use cases don't know if data comes from Prisma, MongoDB, or memory.

#### Step 2.3: Use Case Pattern
**Read these files:**

1. **src/core/use-cases/iku/ListIKU.ts** (15 mins)
   - Read ALL comments
   - Understand:
     - **Single Responsibility**: One use case = one operation
     - **Request/Response** interfaces define contract
     - **Dependency Injection**: Constructor receives repository
     - **Error Handling**: Try/catch, never throw from `execute()`
     - **Standardized Response**: `{ success, data, error }`

2. **src/core/use-cases/iku/CreateIKU.ts** (15 mins)
   - Read ALL comments
   - Notice differences from ListIKU:
     - Write operation (creates data)
     - Business validation (code uniqueness)
     - More complex error scenarios
     - Returns single entity, not array

3. **Trace the Flow** (10 mins)
   ```
   1. API Route receives HTTP request
      ↓
   2. Validates with Zod schema
      ↓
   3. Checks authentication (NextAuth)
      ↓
   4. Checks authorization (PPK role)
      ↓
   5. Creates repository instance (PrismaIKURepository)
      ↓
   6. Creates use case instance (CreateIKUUseCase)
      ↓
   7. Calls useCase.execute(data)
      ↓
   8. Use case validates business rules
      ↓
   9. Use case calls repository.create()
      ↓
   10. Repository calls Prisma
      ↓
   11. Returns IKU entity
      ↓
   12. API route calls iku.toJSON()
      ↓
   13. Returns JSON response
   ```

**🎯 Checkpoint**: Can you explain why use cases don't throw errors, but repositories do?

**Answer**: Use cases return `{ success: false, error }` to give callers (API routes) control over HTTP status codes and error formatting. Repositories throw because infrastructure errors (DB down) should bubble up for proper handling.

---

### Phase 3: Infrastructure Layer (1 hour)
**Goal**: Understand how domain interfaces are implemented with real technology.

#### Step 3.1: Prisma Client Singleton
**Read this file:**

1. **src/infrastructure/database/prisma/client.ts** (15 mins)
   - Read ALL comments
   - Critical concepts:
     - **Singleton Pattern**: One PrismaClient instance for entire app
     - **Hot Reload Problem**: Why `globalThis` is needed in dev
     - **Connection Pooling**: Default 10 connections
     - **Logging**: Development vs Production

2. **Experiment** (5 mins)
   - Open your dev tools console
   - Make an API request
   - See Prisma query logs (if in dev mode)
   - Example output:
     ```
     prisma:query SELECT "id", "code", "name" FROM "iku" WHERE "deleted_at" IS NULL
     prisma:query Duration: 5ms
     ```

**🔑 Key Takeaway**: ALWAYS import prisma from this file. Never `new PrismaClient()` elsewhere.

#### Step 3.2: Repository Implementation
**Read this file:**

1. **src/infrastructure/database/repositories/PrismaIKURepository.ts** (30 mins)
   - Read ALL comments for:
     - Class header (design pattern explanation)
     - `toDomain()` mapper method
     - `create()` method
     - `findAll()` method with WHERE clause building
     - `codeExists()` validation query

   - Key observations:
     - Implements `IIKURepository` interface (contract fulfillment)
     - `toDomain()` converts Prisma models → domain entities
     - Dynamic WHERE clause building
     - SQL comments show what Prisma generates
     - Error handling left to use cases

2. **Compare to interface** (10 mins)
   - Open both files side-by-side:
     - `src/core/repositories/IIKURepository.ts` (interface)
     - `src/infrastructure/database/repositories/PrismaIKURepository.ts` (implementation)
   - Verify: Every interface method is implemented
   - TypeScript enforces this at compile time

**🔑 Key Takeaway**: Repository implementation is pure infrastructure. Swap Prisma for MongoDB without changing use cases.

#### Step 3.3: Authentication
**Read this file:**

1. **src/infrastructure/auth/auth.config.ts** (10 mins)
   - Focus on:
     - Credentials provider (email/password)
     - `authorize()` function flow
     - Password verification
     - Session enrichment (pegawai, organizations)
     - JWT strategy (stateless, 30-day expiry)

**🔑 Key Takeaway**: NextAuth v5 handles authentication; authorization is checked in API routes.

---

### Phase 4: Application Layer (45 mins)
**Goal**: See how layers connect in real API routes.

#### Step 4.1: API Route Pattern
**Read this file:**

1. **src/app/api/v1/iku/route.ts** (20 mins)
   - Two handlers: `GET` (list) and `POST` (create)
   - **GET Handler Flow:**
     1. Check authentication (`auth()`)
     2. Parse query params
     3. Instantiate repository
     4. Instantiate use case
     5. Execute use case
     6. Return JSON response

   - **POST Handler Flow:**
     1. Check authentication
     2. Check authorization (PPK role)
     3. Parse request body
     4. Validate with Zod
     5. Auto-fill periodeId if needed
     6. Execute CreateIKU use case
     7. Return JSON response

2. **Hands-On**: Trace a Request (15 mins)
   ```
   # Start dev server
   npm run dev

   # Make API request
   curl http://localhost:3000/api/v1/iku?organizationId=xxx

   # Trace execution:
   1. Next.js routes to app/api/v1/iku/route.ts
   2. GET function called
   3. auth() checks for session
   4. PrismaIKURepository created with singleton prisma
   5. ListIKUUseCase created with repository
   6. useCase.execute({ filters: { organizationId } })
   7. repository.findAll({ organizationId, includeDeleted: false })
   8. Prisma executes: SELECT * FROM iku WHERE organization_id = $1 AND deleted_at IS NULL
   9. Results converted to IKU entities
   10. Entities serialized with toJSON()
   11. JSON returned to client
   ```

**🔑 Key Takeaway**: API routes are thin controllers. Business logic lives in use cases, data access in repositories.

#### Step 4.2: Validation Layer
**Read this file:**

1. **src/shared/validations/iku.validation.ts** (10 mins)
   - Zod schemas for input validation
   - Separate schemas for create vs update
   - Type inference: `type CreateIKUInput = z.infer<typeof CreateIKUSchema>`

**🔑 Key Takeaway**: Validation happens in layers:
1. **Type validation**: Zod schema (API layer)
2. **Business validation**: Use case (code uniqueness)
3. **Entity validation**: Entity constructor (target range)
4. **Database validation**: Prisma constraints

---

### Phase 5: Performance Hierarchy Deep Dive (45 mins)
**Goal**: Understand the 7-level hierarchy and its relationships.

#### Step 5.1: The Cascade
**Study these relationships:**

1. **IKU → RKKetua** (5 mins)
   - One IKU can have multiple RKKetua (one per team)
   - Teams choose which IKU they'll work on
   - Each team creates their own performance plan

2. **RKKetua → IKIKetua** (5 mins)
   - One RKKetua has multiple IKIKetua
   - IKI = measurable indicators for the team leader
   - Each IKI has a `bobot` (weight %)
   - Weights should sum to 100%

3. **IKIKetua → Proyek** (5 mins)
   - One IKI can have multiple projects
   - Each project has a PIC (Person In Charge) - a Pegawai
   - Projects have start/end dates and status workflow

4. **Proyek → RKAnggota** (5 mins)
   - One project has multiple RKAnggota (one per team member)
   - Each member creates their individual plan for the project
   - RKStatus workflow: DRAFT → DIAJUKAN → DISETUJUI → FINAL

5. **RKAnggota → IKIAnggota** (5 mins)
   - Similar to IKIKetua, but for team members
   - Measurable indicators with weights (bobot)
   - Example: "Data entry accuracy ≥ 98%"

6. **IKIAnggota → TaskItem** (5 mins)
   - The most granular level: daily work items
   - Status: TODO → IN_PROGRESS → DONE (or BLOCKED)
   - Has due dates, completion tracking
   - Example: "Visit and survey households in Block A"

7. **TargetAspek (Polymorphic)** (10 mins)
   - Can link to IKU, IKIKetua, or IKIAnggota
   - Four dimensions: KUANTITAS, KUALITAS, WAKTU, BIAYA
   - Example for IKU:
     - KUANTITAS: 100 laporan
     - KUALITAS: 95% akurasi
     - WAKTU: On-time delivery
     - BIAYA: Under budget

**🎯 Real-World Example** (5 mins):
```
IKU: "Achieve 95% on-time statistical publications"
  ↓
RKKetua (Team Survey): "Complete 5 regional surveys on time"
  ↓
IKIKetua (Team Leader): "Survey data quality ≥ 90%"
  TargetAspek: KUALITAS = 90%
  ↓
Proyek: "Q1 2026 Population Census - West Java"
  PIC: Pegawai Budi
  Status: BERJALAN
  ↓
RKAnggota (Member Ani): "Collect 1000 household responses"
  Status: DISETUJUI
  ↓
IKIAnggota: "Data entry accuracy ≥ 98%"
  Bobot: 100%
  TargetAspek: KUALITAS = 98%
  ↓
TaskItem: "Visit Block A (Day 1-3)"
  Status: TODO
  Due: 2026-03-15
```

---

### Phase 6: Database and Migrations (30 mins)
**Goal**: Understand data persistence and schema evolution.

#### Step 6.1: Prisma Schema Patterns
**Study these patterns in schema.prisma:**

1. **Common Fields** (every model has these):
   ```prisma
   id        String    @id @default(uuid())
   createdAt DateTime  @default(now()) @map("created_at")
   updatedAt DateTime  @updatedAt @map("updated_at")
   deletedAt DateTime? @map("deleted_at")
   ```

2. **Foreign Keys**:
   ```prisma
   organizationId String       @map("organization_id")
   organization   Organization @relation(fields: [organizationId], references: [id], onDelete: Cascade)
   ```
   - `@relation` defines FK
   - `onDelete: Cascade` means delete children when parent deleted

3. **Unique Constraints**:
   ```prisma
   @@unique([periodeId, code, deletedAt])
   ```
   - Code must be unique within period
   - BUT allows same code in different periods
   - Includes deletedAt for soft delete uniqueness

4. **Indexes** (implicitly created):
   - Primary keys (id)
   - Unique constraints
   - Foreign keys
   - TODO: Add explicit indexes for common queries

#### Step 6.2: Seed Data
**Read this file:**

1. **prisma/seed.ts** (20 mins)
   - Creates complete test dataset
   - Shows example data for each model
   - Demonstrates the hierarchy in action
   - Run it: `npm run db:seed`

**🎯 Hands-On** (10 mins):
```bash
# Reset and seed database
npx prisma migrate reset --skip-seed
npm run db:seed

# Open Prisma Studio
npm run db:studio

# Explore:
# 1. Organizations table - see "BPS Pusat"
# 2. PeriodeKinerja - see "Year 2026" (AKTIF)
# 3. IKU - see 2 indicators
# 4. Follow the hierarchy down to TaskItem
# 5. Notice the foreign key relationships
```

---

## 🎓 Advanced Topics

### Topic A: Testing Strategy

**Unit Tests** (Use Cases):
```typescript
// Test use case with mock repository
const mockRepo: IIKURepository = {
  findAll: vi.fn().mockResolvedValue([]),
  count: vi.fn().mockResolvedValue(0),
  // ... other methods
};

const useCase = new ListIKUUseCase(mockRepo);
const result = await useCase.execute();

expect(result.success).toBe(true);
expect(mockRepo.findAll).toHaveBeenCalled();
```

**Integration Tests** (Repositories):
```typescript
// Test repository with real database
const repo = new PrismaIKURepository(prisma);
const iku = await repo.create({
  organizationId: testOrg.id,
  periodeId: testPeriode.id,
  code: 'IKU-01',
  name: 'Test',
  target: 95
});

expect(iku.id).toBeDefined();

// Cleanup
await prisma.iKU.deleteMany();
```

**E2E Tests** (API Routes):
```typescript
// Test full request/response cycle
const response = await fetch('http://localhost:3000/api/v1/iku', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Cookie': 'auth-cookie-here'
  },
  body: JSON.stringify({
    organizationId: 'uuid',
    periodeId: 'uuid',
    code: 'IKU-01',
    name: 'Test IKU',
    target: 95
  })
});

expect(response.status).toBe(201);
const data = await response.json();
expect(data.success).toBe(true);
```

### Topic B: Authorization Patterns

**Role Hierarchy**:
```typescript
PPK (30)          // Can CRUD IKU, approve all
  └─ ADMIN_HR (25)    // Can manage employees, units
      └─ ATASAN (20)      // Can approve subordinate plans
          └─ PEGAWAI (15)     // Can create own plans
              └─ AUDITOR (10)     // Read-only access
```

**Authorization Check Example**:
```typescript
// In API route
const session = await auth();

// Check for PPK role
const isPPK = session?.user?.organizations?.some(
  org => org.role === 'PPK'
);

if (!isPPK) {
  return NextResponse.json(
    { error: 'Forbidden: Only PPK can create IKU' },
    { status: 403 }
  );
}
```

### Topic C: Soft Delete Cascade

**The Challenge**:
When soft-deleting an IKU, should children (RKKetua, TargetAspek) also be soft-deleted?

**Current Behavior**:
- Prisma `onDelete: Cascade` does HARD delete
- Soft delete doesn't cascade automatically
- TODO: Implement cascade via Prisma middleware or application logic

**Implementation Options**:

1. **Prisma Middleware** (recommended):
```typescript
prisma.$use(async (params, next) => {
  if (params.model === 'IKU' && params.action === 'update') {
    if (params.args.data.deletedAt) {
      // Cascade soft delete to children
      await prisma.rKKetua.updateMany({
        where: { ikuId: params.args.where.id },
        data: { deletedAt: new Date() }
      });
      await prisma.targetAspek.updateMany({
        where: { ikuId: params.args.where.id, ownerType: 'IKU' },
        data: { deletedAt: new Date() }
      });
    }
  }
  return next(params);
});
```

2. **Use Case Logic**:
```typescript
// In DeleteIKUUseCase
async execute(id: string) {
  await ikuRepository.softDelete(id);
  await rkKetuaRepository.softDeleteByIkuId(id);
  await targetAspekRepository.softDeleteByOwner('IKU', id);
}
```

3. **Database Triggers** (PostgreSQL):
```sql
CREATE OR REPLACE FUNCTION cascade_soft_delete_iku()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.deleted_at IS NOT NULL AND OLD.deleted_at IS NULL THEN
    UPDATE rk_ketua SET deleted_at = NEW.deleted_at WHERE iku_id = NEW.id;
    UPDATE target_aspek SET deleted_at = NEW.deleted_at WHERE iku_id = NEW.id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER iku_soft_delete_cascade
AFTER UPDATE ON iku
FOR EACH ROW EXECUTE FUNCTION cascade_soft_delete_iku();
```

### Topic D: Performance Optimization

**Database Indexes**:
```prisma
model IKU {
  // ... fields ...

  @@index([organizationId, deletedAt])
  @@index([periodeId, deletedAt])
  @@index([createdAt])
}
```

**Query Optimization**:
```typescript
// ❌ BAD: N+1 query problem
const ikus = await prisma.iKU.findMany();
for (const iku of ikus) {
  const rkKetuas = await prisma.rKKetua.findMany({
    where: { ikuId: iku.id }
  });
}

// ✅ GOOD: Single query with include
const ikus = await prisma.iKU.findMany({
  include: {
    rkKetua: true
  }
});
```

**Caching Strategy** (Redis):
```typescript
// Cache frequent queries
const cacheKey = `iku:${organizationId}:${periodeId}`;
const cached = await redis.get(cacheKey);

if (cached) {
  return JSON.parse(cached);
}

const ikus = await repository.findAll({ organizationId, periodeId });
await redis.setex(cacheKey, 3600, JSON.stringify(ikus));
return ikus;
```

---

## 🛠️ Common Development Tasks

### Adding a New Domain Entity

Let's walk through adding a "Comment" feature for TaskItems.

**Step 1: Update Prisma Schema**
```prisma
model TaskItemComment {
  id           String   @id @default(uuid())
  taskItemId   String   @map("task_item_id")
  authorId     String   @map("author_id")
  content      String   @db.Text
  createdAt    DateTime @default(now()) @map("created_at")
  updatedAt    DateTime @updatedAt @map("updated_at")
  deletedAt    DateTime? @map("deleted_at")

  taskItem TaskItem @relation(fields: [taskItemId], references: [id], onDelete: Cascade)
  author   User     @relation(fields: [authorId], references: [id])

  @@map("task_item_comments")
}

model TaskItem {
  // ... existing fields ...
  comments TaskItemComment[]
}
```

**Step 2: Generate Prisma Client**
```bash
npm run db:generate
npm run db:migrate
```

**Step 3: Create Entity**
```typescript
// src/core/entities/TaskItemComment.ts
export interface TaskItemCommentProps {
  id: string;
  taskItemId: string;
  authorId: string;
  content: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
}

export class TaskItemComment {
  private props: TaskItemCommentProps;

  constructor(props: TaskItemCommentProps) {
    this.props = props;
    this.validate();
  }

  private validate(): void {
    if (!this.props.content || this.props.content.trim().length === 0) {
      throw new Error('Comment content is required');
    }
    if (this.props.content.length > 5000) {
      throw new Error('Comment is too long (max 5000 characters)');
    }
  }

  // Getters...
  // update(), softDelete(), restore(), toJSON()...
}
```

**Step 4: Create Repository Interface**
```typescript
// src/core/repositories/ITaskItemCommentRepository.ts
export interface CreateTaskItemCommentDTO {
  taskItemId: string;
  authorId: string;
  content: string;
}

export interface ITaskItemCommentRepository {
  create(data: CreateTaskItemCommentDTO): Promise<TaskItemComment>;
  findById(id: string): Promise<TaskItemComment | null>;
  findByTaskItem(taskItemId: string): Promise<TaskItemComment[]>;
  update(id: string, content: string): Promise<TaskItemComment>;
  softDelete(id: string): Promise<void>;
}
```

**Step 5: Create Repository Implementation**
```typescript
// src/infrastructure/database/repositories/PrismaTaskItemCommentRepository.ts
export class PrismaTaskItemCommentRepository implements ITaskItemCommentRepository {
  constructor(private prisma: PrismaClient) {}

  private toDomain(data: any): TaskItemComment {
    return new TaskItemComment({
      id: data.id,
      taskItemId: data.taskItemId,
      authorId: data.authorId,
      content: data.content,
      createdAt: data.createdAt,
      updatedAt: data.updatedAt,
      deletedAt: data.deletedAt
    });
  }

  async create(data: CreateTaskItemCommentDTO): Promise<TaskItemComment> {
    const result = await this.prisma.taskItemComment.create({
      data: {
        taskItemId: data.taskItemId,
        authorId: data.authorId,
        content: data.content
      }
    });
    return this.toDomain(result);
  }

  // Implement other methods...
}
```

**Step 6: Create Use Cases**
```typescript
// src/core/use-cases/task-item-comment/CreateTaskItemComment.ts
export class CreateTaskItemCommentUseCase {
  constructor(
    private commentRepository: ITaskItemCommentRepository,
    private taskItemRepository: ITaskItemRepository
  ) {}

  async execute(request: CreateTaskItemCommentRequest): Promise<CreateTaskItemCommentResponse> {
    try {
      // Validate task item exists
      const taskItem = await this.taskItemRepository.findById(request.taskItemId);
      if (!taskItem) {
        return { success: false, error: 'Task item not found' };
      }

      // Create comment
      const comment = await this.commentRepository.create(request);
      return { success: true, comment };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to create comment'
      };
    }
  }
}
```

**Step 7: Create Validation Schema**
```typescript
// src/shared/validations/task-item-comment.validation.ts
export const CreateTaskItemCommentSchema = z.object({
  taskItemId: z.string().uuid(),
  content: z.string().min(1).max(5000)
});
```

**Step 8: Create API Route**
```typescript
// src/app/api/v1/task-item/[id]/comments/route.ts
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const repository = new PrismaTaskItemCommentRepository(prisma);
  const useCase = new ListTaskItemCommentsUseCase(repository);
  const result = await useCase.execute({ taskItemId: params.id });

  if (!result.success) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }

  return NextResponse.json({
    success: true,
    data: result.comments.map(c => c.toJSON())
  });
}

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await request.json();
  const validation = CreateTaskItemCommentSchema.safeParse({
    ...body,
    taskItemId: params.id
  });

  if (!validation.success) {
    return NextResponse.json(
      { error: 'Validation failed', details: validation.error.errors },
      { status: 400 }
    );
  }

  const repository = new PrismaTaskItemCommentRepository(prisma);
  const taskItemRepository = new PrismaTaskItemRepository(prisma);
  const useCase = new CreateTaskItemCommentUseCase(repository, taskItemRepository);

  const result = await useCase.execute({
    ...validation.data,
    authorId: session.user.id
  });

  if (!result.success) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }

  return NextResponse.json(
    { success: true, data: result.comment.toJSON() },
    { status: 201 }
  );
}
```

**Step 9: Test**
```typescript
// Manual test via curl
curl -X POST http://localhost:3000/api/v1/task-item/[task-id]/comments \
  -H "Content-Type: application/json" \
  -H "Cookie: auth-cookie" \
  -d '{"content": "Great progress on this task!"}'

// Unit test
describe('CreateTaskItemCommentUseCase', () => {
  it('should create comment successfully', async () => {
    const mockCommentRepo = {
      create: vi.fn().mockResolvedValue(new TaskItemComment({...}))
    };
    const mockTaskItemRepo = {
      findById: vi.fn().mockResolvedValue(new TaskItem({...}))
    };

    const useCase = new CreateTaskItemCommentUseCase(
      mockCommentRepo,
      mockTaskItemRepo
    );

    const result = await useCase.execute({
      taskItemId: 'task-id',
      authorId: 'user-id',
      content: 'Test comment'
    });

    expect(result.success).toBe(true);
    expect(mockCommentRepo.create).toHaveBeenCalled();
  });
});
```

---

## 🎯 Summary: Key Principles

### 1. **Clean Architecture Layers**
- **Core**: Domain entities + use cases (framework-agnostic)
- **Infrastructure**: Implementations (Prisma, NextAuth)
- **App**: Controllers (API routes, pages)
- **Dependency Rule**: Outer layers depend on inner; inner never depends on outer

### 2. **Repository Pattern**
- Interface in core (port)
- Implementation in infrastructure (adapter)
- Enables swapping data sources without changing business logic

### 3. **Entity Pattern**
- Rich domain models with validation and business logic
- Immutable (update returns new instance)
- Self-validating (constructor enforces invariants)
- No infrastructure dependencies

### 4. **Use Case Pattern**
- One class per business operation
- Orchestrates repositories and entities
- Returns standardized response (never throws)
- Testable with mock repositories

### 5. **Soft Delete**
- `deletedAt` timestamp instead of hard delete
- Allows data recovery and audit trail
- Filter `WHERE deletedAt IS NULL` in queries
- TODO: Implement cascade soft delete

### 6. **Prisma Patterns**
- Singleton client (connection pool management)
- Type-safe queries from schema
- Migrations for schema evolution
- Transactions for atomicity

### 7. **Authentication & Authorization**
- NextAuth v5 handles auth (JWT strategy)
- Authorization checked in API routes (role-based)
- Session enriched with pegawai + organizations
- 30-day session expiry

---

## 📚 Quick Reference

### TypeScript Concepts

**Interfaces vs Types**:
```typescript
// Interface (extendable, for objects)
interface IKUProps {
  id: string;
  code: string;
}

// Type (flexible, for unions/intersections)
type Status = 'DRAFT' | 'AKTIF' | 'SELESAI';
type Result = { success: true; data: any } | { success: false; error: string };
```

**Async/Await**:
```typescript
// Promise-based async code
async function fetchUser(id: string): Promise<User | null> {
  const user = await prisma.user.findUnique({ where: { id } });
  return user;
}

// Error handling
try {
  const user = await fetchUser(id);
} catch (error) {
  console.error('Failed:', error);
}
```

**Dependency Injection**:
```typescript
// Bad: Hard dependency
class UseCase {
  private repo = new PrismaRepository(); // Tightly coupled
}

// Good: Injected dependency
class UseCase {
  constructor(private repo: IRepository) {} // Depends on interface
}
```

### Clean Architecture

**The Dependency Rule**:
```
                  ┌──────────────┐
                  │     UI       │
                  │   (App)      │
                  └──────┬───────┘
                         │ depends on
                  ┌──────▼───────┐
                  │ Controllers  │
                  │  (Routes)    │
                  └──────┬───────┘
                         │ depends on
      ┌──────────────────▼──────────────────┐
      │          Use Cases                   │
      │        (Business Logic)              │
      └──────┬──────────────────┬────────────┘
             │ depends on       │ depends on
      ┌──────▼────────┐  ┌──────▼────────┐
      │   Entities     │  │  Repositories │
      │  (Domain)      │  │  (Interfaces) │
      └────────────────┘  └────────────────┘
                              ▲
                              │ implements
                      ┌───────┴────────┐
                      │ Infrastructure │
                      │  (Prisma, etc) │
                      └────────────────┘
```

**Key Rule**: Inner circles never import from outer circles.

### Prisma Quick Reference

**Common Queries**:
```typescript
// Find one
await prisma.user.findUnique({ where: { id: 'uuid' } });
await prisma.user.findFirst({ where: { email: 'user@example.com' } });

// Find many
await prisma.user.findMany();
await prisma.user.findMany({ where: { isActive: true } });
await prisma.user.findMany({
  where: { deletedAt: null },
  include: { pegawai: true },
  orderBy: { createdAt: 'desc' },
  take: 10,
  skip: 20
});

// Create
await prisma.user.create({
  data: { email: 'new@example.com', password: 'hashed', name: 'User' }
});

// Update
await prisma.user.update({
  where: { id: 'uuid' },
  data: { name: 'Updated Name' }
});

// Delete (hard)
await prisma.user.delete({ where: { id: 'uuid' } });

// Soft delete (update)
await prisma.user.update({
  where: { id: 'uuid' },
  data: { deletedAt: new Date() }
});

// Count
await prisma.user.count({ where: { deletedAt: null } });

// Transaction
await prisma.$transaction(async (tx) => {
  await tx.user.create({ data: {...} });
  await tx.pegawai.create({ data: {...} });
});
```

---

## 🚀 Next Steps

After completing this guide:

1. **Read CLAUDE.md** again - you'll understand it much better now
2. **Implement a small feature** - try adding the Comment feature from the guide
3. **Write tests** - test a use case with mock repositories
4. **Explore the UI** - look at presentation/components to see how data flows to frontend
5. **Contribute** - fix bugs, add features, improve documentation

---

## 📖 Additional Resources

### Documentation
- [Next.js 15 Docs](https://nextjs.org/docs)
- [Prisma Docs](https://www.prisma.io/docs)
- [NextAuth v5 Docs](https://authjs.dev)
- [Clean Architecture Book](https://www.amazon.com/Clean-Architecture-Craftsmans-Software-Structure/dp/0134494164)

### Related Patterns
- [Repository Pattern](https://martinfowler.com/eaaCatalog/repository.html)
- [Dependency Injection](https://martinfowler.com/articles/injection.html)
- [Domain-Driven Design](https://martinfowler.com/tags/domain%20driven%20design.html)

### BPS Resources
- [BPS Official Website](https://www.bps.go.id)
- SKP (Sasaran Kinerja Pegawai) regulations
- Performance management guidelines for Indonesian civil service

---

## 🤝 Contributing

Found an error in this guide? Want to add more examples?

1. Create an issue describing the problem/improvement
2. Submit a PR with your changes
3. Update CLAUDE.md if patterns change

---

**Happy Learning! 🎉**

*Last updated: 2026-02-13*
*Version: 1.0*
