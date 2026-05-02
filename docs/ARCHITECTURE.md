# Architecture

Technical architecture for **Kinara** — ASN Performance Management System. Single source for layer design, request flow, authorization model, and incremental V2 status.

For local setup and commands see [GUIDE.md](../GUIDE.md). For API reference see [api.md](./api.md).

---

## System context

```mermaid
C4Context
    title System context — Kinara

    Person(pegawai, "Pegawai / ASN", "Plans and tracks own performance tasks.")
    Person(ketua, "Ketua Tim", "Manages team performance plans and member tasks.")
    Person(ppk, "PPK / Admin HR", "Manages periods, KPIs, and employee records.")

    System(kinara, "Kinara", "Next.js 15 web application. Performance planning and tracking for ASN.")

    SystemDb(postgres, "PostgreSQL 16", "Primary relational store.")
    SystemDb(redis, "Redis 7", "Cache layer. Provisioned, not yet active in application code.")

    Rel(pegawai, kinara, "HTTPS")
    Rel(ketua, kinara, "HTTPS")
    Rel(ppk, kinara, "HTTPS")
    Rel(kinara, postgres, "Prisma ORM / TCP 5432")
    Rel(kinara, redis, "Reserved / TCP 6379")
```

---

## Container diagram

```mermaid
C4Container
    title Container diagram — Kinara

    Person(user, "User (browser)")

    Container(nextjs, "Next.js 15 App", "React 19, TypeScript 5.7", "Serves UI (App Router + RSC) and REST API at /api/v1/.")
    ContainerDb(postgres, "PostgreSQL 16", "Primary store", "UUID PKs, soft deletes, snake_case tables.")
    ContainerDb(redis, "Redis 7", "Cache", "docker-compose only. No application reads/writes yet.")

    Rel(user, nextjs, "HTTPS port 3000")
    Rel(nextjs, postgres, "TCP 5432 via Prisma 6")
    Rel(nextjs, redis, "TCP 6379 (future)")
```

---

## Layer architecture

Dependencies flow inward only. The core layer has zero external dependencies.

```mermaid
graph TD
    subgraph APP["App layer — src/app/"]
        Pages["(dashboard)/ pages"]
        Routes["api/v1/ route handlers"]
    end

    subgraph PRES["Presentation — src/presentation/"]
        Components["components/ — shadcn/ui, layout, task views"]
        Hooks["hooks/use-*.ts — TanStack Query"]
    end

    subgraph APPMOD["Application — src/application/"]
        Composition["composition/ — dependency wiring (V2 pilot)"]
        Errors["errors/ — typed AppError subclasses"]
        Policies["policies/ — access-rk-anggota, access-task-item"]
    end

    subgraph INFRA["Infrastructure — src/infrastructure/"]
        Auth["auth/ — NextAuth v5 config + middleware"]
        Repos["database/repositories/ — Prisma*Repository"]
    end

    subgraph CORE["Core — src/core/ (zero external deps)"]
        Entities["entities/ — immutable domain models"]
        Interfaces["repositories/ — interfaces + DTOs"]
        UseCases["use-cases/ — one class per operation"]
    end

    Routes --> Auth
    Routes --> Composition
    Hooks --> PRES
    Pages --> Hooks
    Composition --> UseCases
    Policies --> Interfaces
    UseCases --> Interfaces
    Repos -->|implements| Interfaces
```

---

## Request lifecycle

```mermaid
sequenceDiagram
    participant Browser
    participant MW as NextAuth middleware
    participant Route as /api/v1/iku POST
    participant UC as CreateIKUUseCase
    participant Repo as PrismaIKURepository
    participant DB as PostgreSQL

    Browser->>MW: POST /api/v1/iku + JWT cookie
    MW->>MW: Verify JWT, attach session
    MW->>Route: Forward
    Route->>Route: auth() — 401 if missing session
    Route->>Route: hasAdminRole() — 403 if insufficient role
    Route->>Route: CreateIKUSchema.safeParse(body) — 400 if invalid
    Route->>UC: resolveCreateIKUUseCase().execute(data)
    UC->>Repo: codeExists(periodeId, code)
    Repo->>DB: SELECT COUNT(*) WHERE deletedAt IS NULL
    DB-->>Repo: 0
    UC->>Repo: create(dto)
    Repo->>DB: INSERT INTO iku
    DB-->>Repo: row
    Repo-->>UC: IKU entity
    UC-->>Route: Result.ok({ iku })
    Route-->>Browser: 201 { success: true, data: {...} }
```

---

## Performance hierarchy data flow

```mermaid
graph LR
    PK["PeriodeKinerja\n(year, status)"]
    TIM["Tim\n(name, isActive)"]
    IKU["IKU\n(code, target Decimal 5.2)"]
    RKK["RKKetua\n(code, status RKStatus)"]
    PRY["Proyek\n(code, status, startDate, endDate)"]
    RKA["RKAnggota\n(code, status, pegawaiId)"]
    TASK["TaskItem\n(code, status, dueDate, completedAt)"]

    PK -->|"1:N"| IKU
    TIM -.->|optional| IKU
    IKU -->|"1:N"| RKK
    TIM -->|"1:N"| RKK
    RKK -->|"1:N"| PRY
    PRY -->|"1:N"| RKA
    RKA -->|"1:N"| TASK
```

---

## Core layer patterns

### Entity

Private props, immutable updates, `toJSON()` serializer:

```typescript
export class IKU {
  private props: IKUProps;

  constructor(props: IKUProps) {
    this.props = props;
    this.validate();
  }

  get id(): string { return this.props.id; }

  update(updates: Partial<IKUProps>): IKU {
    return new IKU({ ...this.props, ...updates, updatedAt: new Date() });
  }

  softDelete(): IKU {
    return new IKU({ ...this.props, deletedAt: new Date() });
  }

  toJSON() { return { ...this.props }; }
}
```

Entities: UnitKerja, Pegawai, PeriodeKinerja, Tim, AnggotaTim, IKU, RKKetua, Proyek, RKAnggota, TaskItem.

### Repository interface

```typescript
export interface IIKURepository {
  create(data: CreateIKUDTO): Promise<IKU>;
  findById(id: string): Promise<IKU | null>;
  findAll(filters?: IKUFilters): Promise<IKU[]>;
  update(id: string, data: UpdateIKUDTO): Promise<IKU>;
  softDelete(id: string): Promise<void>;
  codeExists(periodeId: string, code: string, excludeId?: string): Promise<boolean>;
  count(filters?: IKUFilters): Promise<number>;
}
```

### Use case

```typescript
export class CreateIKUUseCase {
  constructor(private ikuRepository: IIKURepository) {}

  async execute(request: CreateIKURequest): Promise<Result<CreateIKUResponse, AppError>> {
    const exists = await this.ikuRepository.codeExists(request.periodeId, request.code);
    if (exists) return Result.err(new ConflictError('Code already exists'));

    const iku = await this.ikuRepository.create(request);
    return Result.ok({ iku });
  }
}
```

### V2 route handler (required for all new endpoints)

```typescript
export async function POST(request: NextRequest) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    if (!hasAdminRole(session)) throw new AuthorizationError('Forbidden');

    const body = await request.json();
    const validation = CreateIKUSchema.safeParse(body);
    if (!validation.success) throw new ValidationError('Validation failed', validation.error.errors);

    const useCase = resolveCreateIKUUseCase();
    const result = await useCase.execute(validation.data);
    if (!result.ok) throw result.error;

    return created(result.value.iku.toJSON());
  });
}
```

---

## Authorization model

### Roles

| Role | Description |
|---|---|
| `PPK` | Full access — IKU CRUD, approve penilaian, manage periods |
| `ADMIN_HR` | Manage employees, export reports |
| `ATASAN` | Approve RK, review subordinates |
| `PEGAWAI` | Own tasks and RK Anggota |
| `AUDITOR` | Read-only, audit trail |

### Resource matrix

| Resource | PPK / ADMIN_HR | Ketua Tim | Anggota Tim |
|---|---|---|---|
| IKU | CRUD | — | — |
| RK Ketua | CRUD | CRUD | READ |
| Proyek | CRUD | CRUD | READ |
| RK Anggota | CRUD | CRUD (all members) | CRUD (own) |
| Task Item | CRUD | CRUD (all members) | CRUD (own) |

### Hierarchy traversal

`canAccessRKAnggota(prisma, pegawaiId, rkAnggotaId)` walks:

```
TaskItem → RKAnggota → Proyek → RKKetua → Tim → AnggotaTim
```

Checks `isOwner (pegawaiId === resource.pegawaiId) || isKetua (AnggotaTim.isKetua === true)`.

Location: `src/shared/utils/check-authorization.ts` (V2 pilot migrating to `src/application/policies/`).

---

## Session data shape

```typescript
session.user = {
  id: string,
  email: string,
  name: string,
  pegawai?: {
    id: string,
    nip: string,
    namaLengkap: string,
    jabatan: string,
    role: 'PPK' | 'ADMIN_HR' | 'ATASAN' | 'PEGAWAI' | 'AUDITOR',
    unitKerja: { id: string, code: string, name: string },
  },
}
```

JWT strategy, 30-day expiry, signed with `NEXTAUTH_SECRET`.

---

## API response format

```json
{ "success": true, "data": [...], "total": 42 }
{ "success": true, "data": { "id": "..." } }
{ "error": "Validation failed", "code": "VALIDATION_ERROR", "details": [...] }
```

HTTP status codes: 200 list/get, 201 create, 204 delete, 400 validation, 401 unauthenticated, 403 forbidden, 404 not found, 409 conflict, 500 internal.

---

## Incremental V2 status

V2 adds composition, typed errors, and centralized HTTP mapping — applied incrementally by domain to avoid regressions.

| Addition | Location | Status |
|---|---|---|
| Composition root | `src/application/composition/iku.ts`, `tim.ts` | Pilot: `iku`, `tim` |
| Typed errors | `src/application/errors/` | Done |
| HTTP error mapper | `src/interface-adapters/http/map-error-to-http.ts` | Done |
| Route wrapper | `src/interface-adapters/http/with-error-mapping.ts` | Done |
| Response helpers | `src/interface-adapters/http/api-response.ts` | Done |
| Result primitive | `src/shared-kernel/result.ts` | Done |
| Access policies | `src/application/policies/` | Pilot: rk-anggota, task-item |

Non-pilot routes still use the older inline pattern. Migrate when next touched.

---

## Design decisions

See [`docs/decisions/`](./decisions/) for full ADRs.

### Clean Architecture over Next.js conventions

Domain logic in `src/core/` with zero framework imports. Business rules testable without HTTP or a database.

**Trade-off:** More files and indirection than a typical Next.js app. Justified by regulatory auditability requirements and long support lifetimes common in government systems.

### UUID primary keys

Prevents sequential ID enumeration. Consistent across all tables.

### Soft delete everywhere

`deletedAt DateTime?` on every domain table. Unique constraints include `deletedAt` so a natural key can be reused after soft-delete. Supports audit trail reconstruction.

### JWT sessions, not DB sessions

No DB round-trip on every authenticated request. **Known gap:** user deactivation takes effect at next login, not instantly.

### `sortOrder` fractional indexing

`sortOrder Float @default(65535)` on all orderable entities. Drag-and-drop reorder via midpoint computation — no full-table renumber.
