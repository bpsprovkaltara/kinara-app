# Arsitektur sistem

Dokumen arsitektur teknis untuk **Kinara** — Sistem Manajemen Kinerja ASN. Ini adalah **satu sumber** untuk layer, alur request, authorization, dan pola domain. Untuk setup harian, perintah, dan testing lihat [GUIDE.md](../GUIDE.md) di root repository.

---

## 1. Prinsip Arsitektur

Aplikasi ini menggunakan **Clean Architecture** (Robert C. Martin) dengan adaptasi untuk ekosistem Next.js. Prinsip utama:

- **Dependency Rule**: Dependencies hanya boleh mengalir ke dalam (outer → inner layer). Core tidak boleh bergantung pada Infrastructure atau Framework.
- **Framework Independence**: Business logic di `src/core/` tidak mengetahui keberadaan Next.js, Prisma, atau library lain.
- **Testability**: Use cases bisa ditest tanpa database, tanpa HTTP, tanpa UI.
- **Interface Segregation**: Setiap domain punya repository interface sendiri dengan DTO dan filter yang spesifik.

---

## 2. Layer Architecture

```
┌──────────────────────────────────────────────────────────────────┐
│                                                                  │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │  APP LAYER  (src/app/)                                    │   │
│  │  Next.js 15 App Router: pages, layouts, API route handlers│   │
│  │  • (auth)/login/page.tsx                                  │   │
│  │  • (dashboard)/*/page.tsx                                 │   │
│  │  • api/v1/*/route.ts                                      │   │
│  └──────────────┬───────────────────────────────────────────┘   │
│                  │ uses                                           │
│  ┌──────────────▼───────────────────────────────────────────┐   │
│  │  PRESENTATION LAYER  (src/presentation/)                  │   │
│  │  React components, hooks, providers                       │   │
│  │  • components/ui/        (shadcn/ui primitives)           │   │
│  │  • components/shared/    (DataTable, StatCard, etc.)      │   │
│  │  • components/layout/    (AppShell, Sidebar, Header)      │   │
│  │  • components/task/      (Kanban, Gantt, Calendar)        │   │
│  │  • hooks/use-*.ts        (TanStack Query per domain)      │   │
│  │  • providers/            (SessionProvider, QueryProvider)  │   │
│  └──────────────┬───────────────────────────────────────────┘   │
│                  │ uses                                           │
│  ┌──────────────▼───────────────────────────────────────────┐   │
│  │  INFRASTRUCTURE LAYER  (src/infrastructure/)              │   │
│  │  Implementasi teknis external dependencies                │   │
│  │  • auth/auth.ts          (NextAuth instance)              │   │
│  │  • auth/auth.config.ts   (Credentials provider, JWT)      │   │
│  │  • auth/middleware.ts    (Route protection)                │   │
│  │  • database/prisma/      (Prisma client singleton)        │   │
│  │  • database/repositories/(Prisma*Repository impls)        │   │
│  └──────────────┬───────────────────────────────────────────┘   │
│                  │ implements                                     │
│  ┌──────────────▼───────────────────────────────────────────┐   │
│  │  CORE LAYER  (src/core/)  ★ Tidak ada dependency luar ★  │   │
│  │  Business logic murni, framework-agnostic                 │   │
│  │  • entities/             (Domain entity classes)           │   │
│  │  • repositories/         (Interface + DTOs)                │   │
│  │  • use-cases/            (Business operations)             │   │
│  └──────────────────────────────────────────────────────────┘   │
│                                                                  │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │  SHARED  (src/shared/)  — Cross-cutting concerns          │   │
│  │  • validations/          (Zod schemas per domain)         │   │
│  │  • utils/                (cn, password, authorization)    │   │
│  │  • lib/                  (API client for frontend)        │   │
│  │  • constants/            (Enum mappings, etc.)            │   │
│  └──────────────────────────────────────────────────────────┘   │
│                                                                  │
└──────────────────────────────────────────────────────────────────┘
```

---

## 3. Core Layer Detail

### 3.1 Entities (`src/core/entities/`)

Entity class merepresentasikan domain model dengan:

- **Private props** — data disimpan sebagai private object
- **Constructor validation** — validasi bisnis saat inisialisasi
- **Immutable updates** — method `update()` dan `softDelete()` mengembalikan instance baru
- **Serialization** — method `toJSON()` untuk konversi ke plain object

```typescript
// Contoh pola Entity
export class IKU {
  private props: IKUProps;

  constructor(props: IKUProps) {
    this.props = props;
    this.validate();           // Validasi bisnis
  }

  get id(): string { ... }    // Getter untuk akses data
  
  update(updates): IKU {       // Immutable update
    return new IKU({ ...this.props, ...updates });
  }
  
  softDelete(): IKU {          // Soft delete
    return new IKU({ ...this.props, deletedAt: new Date() });
  }
}
```

**12 Entity classes**: User, Organization, Pegawai, PeriodeKinerja, Tim, AnggotaTim, IKU, RKKetua, Proyek, RKAnggota, IKIAnggota, TaskItem.

### 3.2 Repository Interfaces (`src/core/repositories/`)

Setiap domain mendefinisikan:

- **Interface** — kontrak method yang harus diimplementasi
- **CreateDTO** — shape data untuk create operation
- **UpdateDTO** — shape data untuk update operation (partial)
- **Filters** — parameter untuk list/query operation

```typescript
// Contoh pola Repository Interface
export interface IIKURepository {
  create(data: CreateIKUDTO): Promise<IKU>;
  findById(id: string): Promise<IKU | null>;
  findAll(filters?: IKUFilters): Promise<IKU[]>;
  update(id: string, data: UpdateIKUDTO): Promise<IKU>;
  softDelete(id: string): Promise<void>;
  codeExists(orgId, periodeId, code, excludeId?): Promise<boolean>;
  count(filters?: IKUFilters): Promise<number>;
}
```

**12 Repository interfaces**: IUserRepository, IOrganizationRepository, IPegawaiRepository, IPeriodeKinerjaRepository, ITimRepository, IAnggotaTimRepository, IIKURepository, IRKKetuaRepository, IProyekRepository, IRKAnggotaRepository, IIKIAnggotaRepository, ITaskItemRepository.

### 3.3 Use Cases (`src/core/use-cases/`)

Setiap use case adalah class tunggal dengan satu method `execute()`:

- **Constructor injection** — menerima repository interface
- **Single responsibility** — satu use case = satu operasi bisnis
- **Error handling** — return `{ success, data?, error? }` pattern

```typescript
export class CreateIKUUseCase {
  constructor(private ikuRepository: IIKURepository) {}

  async execute(request: CreateIKURequest): Promise<CreateIKUResponse> {
    // 1. Business validation (code uniqueness check)
    // 2. Delegate to repository
    // 3. Return result
  }
}
```

**42 Use cases** di 9 domain, masing-masing memiliki: Create, Get, List, Update, Delete.


| Domain         | Use Cases                                                                                      |
| -------------- | ---------------------------------------------------------------------------------------------- |
| `organization` | CreateOrganization, GetOrganization, ListOrganizations, UpdateOrganization, DeleteOrganization |
| `pegawai`      | CreatePegawai, GetPegawai, ListPegawai, UpdatePegawai, DeletePegawai                           |
| `tim`          | CreateTim, GetTim, ListTim, UpdateTim, DeleteTim, AddAnggotaTim, RemoveAnggotaTim              |
| `iku`          | CreateIKU, GetIKU, ListIKU, UpdateIKU, DeleteIKU                                               |
| `rk-ketua`     | CreateRKKetua, GetRKKetua, ListRKKetua, UpdateRKKetua, DeleteRKKetua                           |
| `proyek`       | CreateProyek, GetProyek, ListProyek, UpdateProyek, DeleteProyek                                |
| `rk-anggota`   | CreateRKAnggota, GetRKAnggota, ListRKAnggota, UpdateRKAnggota, DeleteRKAnggota                 |
| `iki-anggota`  | CreateIKIAnggota, GetIKIAnggota, ListIKIAnggota, UpdateIKIAnggota, DeleteIKIAnggota            |
| `task-item`    | CreateTaskItem, GetTaskItem, ListTaskItem, UpdateTaskItem, DeleteTaskItem                      |


---

## 4. Infrastructure Layer Detail

### 4.1 Database (`src/infrastructure/database/`)

**Prisma Client Singleton** (`prisma/client.ts`):

- Satu instance global untuk menghindari connection exhaustion
- Import selalu dari `@/infrastructure/database/prisma/client`

**Repository Implementations** (`repositories/Prisma*Repository.ts`):

- Mengimplementasikan interface dari core layer
- Method `toDomain()` — konversi Prisma result ke domain entity
- Soft delete filter: `where: { deletedAt: null }` di semua query
- Pagination: `skip` + `take` pattern
- Sorting: `orderBy: { sortOrder: 'asc' }`

### 4.2 Authentication (`src/infrastructure/auth/`)

```
auth.config.ts  → NextAuth config (Credentials provider, JWT callbacks)
auth.ts         → NextAuth instance (PrismaAdapter)
middleware.ts   → Route protection middleware
```

**Alur autentikasi**:

1. User submit email/password ke `/login`
2. NextAuth Credentials provider memvalidasi via Zod schema
3. Prisma query user + pegawai + organizationMembers
4. Password di-verify dengan bcryptjs
5. JWT token dibuat berisi: `user.id`, `user.pegawai`, `user.organizations`
6. Session tersedia di server via `auth()`, di client via `useSession()`

**Middleware** (`middleware.ts`):

- `/dashboard/`* dan `/api/v1/`* → redirect ke `/login` jika belum auth
- `/login` → redirect ke `/dashboard` jika sudah auth
- `/api/`* tanpa session → return 401 JSON

### 4.3 Session Data Structure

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
    unitKerja: { id, code, name },
  },
  organizations: [{
    id: string,
    name: string,
    role: 'PPK' | 'ADMIN_HR' | 'ATASAN' | 'PEGAWAI' | 'AUDITOR',
  }],
}
```

---

## 5. App Layer Detail

### 5.1 API Routes (`src/app/api/v1/`)

Setiap API route handler mengikuti pola:

```typescript
export async function POST(request: NextRequest) {
  // 1. Auth check
  const session = await auth();
  if (!session) return 401;

  // 2. Authorization check (role-based)
  if (!hasAdminRole(session)) return 403;

  // 3. Parse & validate input (Zod)
  const body = await request.json();
  const validation = Schema.safeParse(body);
  if (!validation.success) return 400;

  // 4. Instantiate repository & use case
  const repository = new PrismaRepository(prisma);
  const useCase = new UseCase(repository);

  // 5. Execute & return
  const result = await useCase.execute(validation.data);
  return NextResponse.json({ success: true, data: result });
}
```

**API Response format**:

```json
// Success
{ "success": true, "data": [...], "total": 42 }

// Error
{ "error": "Validation failed", "details": [...] }
```

### 5.2 Route Groups

- `(auth)/` — Halaman publik: `/login`
- `(dashboard)/` — Halaman terproteksi: `/dashboard`, `/iku`, `/proyek`, dll.
  - Layout melakukan server-side auth check via `auth()`
  - Redirect ke `/login` jika belum authenticated

### 5.3 Dashboard Pages


| Route              | Komponen Utama                              | Status           |
| ------------------ | ------------------------------------------- | ---------------- |
| `/dashboard`       | StatCard, ProgressBar, StatusBadge, Table   | Demo data        |
| `/iku`             | DataTable dengan CRUD                       | Connected ke API |
| `/rk-ketua`        | DataTable dengan CRUD                       | Connected ke API |
| `/proyek`          | DataTable, detail page                      | Connected ke API |
| `/rk-anggota`      | DataTable dengan CRUD                       | Connected ke API |
| `/iki-anggota`     | DataTable dengan CRUD                       | Connected ke API |
| `/task`            | Multi-view (Table, Kanban, Gantt, Calendar) | Connected ke API |
| `/tim`             | DataTable + anggota management              | Connected ke API |
| `/pegawai`         | DataTable, detail page                      | Connected ke API |
| `/rencana-kinerja` | Overview                                    | Connected ke API |
| `/capaian`         | Overview                                    | Connected ke API |


---

## 6. Presentation Layer Detail

### 6.1 Component Hierarchy

```
providers/
├── session-provider.tsx      # NextAuth SessionProvider wrapper
└── query-provider.tsx        # TanStack QueryClientProvider

components/
├── ui/                       # shadcn/ui primitives (20+ components)
│   ├── button.tsx, card.tsx, dialog.tsx, ...
│   └── (Radix UI based, CVA styling)
├── layout/                   # App shell
│   ├── app-shell.tsx         # Main wrapper: sidebar + header + content
│   ├── sidebar.tsx           # Desktop navigation
│   ├── mobile-sidebar.tsx    # Mobile responsive nav
│   └── header.tsx            # Top bar
├── shared/                   # Reusable business components
│   ├── data-table.tsx        # TanStack React Table wrapper
│   ├── stat-card.tsx         # Metric card with icon & trend
│   ├── progress-bar.tsx      # Colored progress bar
│   ├── status-badge.tsx      # Enum-to-color badge mapping
│   ├── page-header.tsx       # Page title + breadcrumb
│   ├── empty-state.tsx       # Empty placeholder
│   └── avatar-*.tsx          # Avatar components
└── task/                     # Task-specific views
    ├── task-table-view.tsx
    ├── task-kanban-view.tsx
    ├── task-gantt-view.tsx
    └── task-calendar-view.tsx
```

### 6.2 React Query Hooks (`src/presentation/hooks/`)

Setiap domain memiliki hook file dengan pola:

```typescript
// Query keys (structured)
const ikuKeys = {
  all: ['iku'],
  lists: () => [...ikuKeys.all, 'list'],
  list: (filters) => [...ikuKeys.lists(), filters],
  detail: (id) => [...ikuKeys.all, 'detail', id],
};

// Query hooks
useIKUList(filters)     // GET list with filters
useIKU(id)              // GET single by ID

// Mutation hooks (auto-invalidate queries on success)
useCreateIKU()          // POST
useUpdateIKU()          // PATCH
useDeleteIKU()          // DELETE
```

**Hooks tersedia**: use-iku, use-pegawai, use-proyek, use-rk-anggota, use-rk-ketua, use-iki-anggota, use-task-item, use-tim.

---

## 7. Data Model

### 7.1 Entity Relationship Diagram

```
User (1) ←──── (1) Pegawai (N) ────→ (1) Organization
  │                    │                       │
  │                    ├──→ UnitKerja ←────────┤
  │                    │                       │
  │                    ├──→ AnggotaTim ←── Tim ←┤
  │                    │       │               │
  │                    │       ▼               │
  │                    │    (isKetua)           │
  │                    │                       │
  ├──→ OrganizationMember ─────────────────────┤
  │       (role: PPK/ADMIN_HR/...)             │
  │                                            │
  │                            PeriodeKinerja ←─┤
  │                                │            │
  │                                ▼            │
  │                              IKU ←──────────┤
  │                                │
  │                                ▼
  │                            RKKetua ←── Tim
  │                                │
  │                                ▼
  │                             Proyek ←── Pegawai (PIC)
  │                                │
  │                                ▼
  │                           RKAnggota ←── Pegawai
  │                                │
  │                                ▼
  │                          IKIAnggota
  │                                │
  │                                ▼
  │                            TaskItem
  │
  └──→ ActivityLog ──→ Organization
```

### 7.2 Performance Hierarchy

```
Organization
  └── PeriodeKinerja (Tahunan/Bulanan)
        └── IKU (Indikator Kinerja Utama)
              │   target: Decimal(5,2) — persentase 0-100
              │   timId: optional — bisa terikat Tim
              │
              └── RKKetua (Rencana Kinerja Ketua Tim)
                    │   status: DRAFT → DIAJUKAN → DISETUJUI → FINAL
                    │   terikat: IKU + Tim
                    │
                    └── Proyek
                          │   status: DRAFT → BERJALAN → SELESAI
                          │   picId: Pegawai penanggung jawab
                          │
                          └── RKAnggota (Rencana Kinerja Anggota)
                                │   status: DRAFT → DIAJUKAN → DISETUJUI → FINAL
                                │   pegawaiId: owner
                                │
                                └── IKIAnggota (Indikator Kinerja Individu)
                                      │   bobot: Decimal(5,2)
                                      │
                                      └── TaskItem
                                            status: TODO → IN_PROGRESS → DONE
                                            dueDate, completedAt
```

### 7.3 Key Constraints

- **UUID** primary keys di semua tabel
- **Soft delete** — `deletedAt` field, unique constraints include `deletedAt`
- **Sort order** — `sortOrder Float @default(65535)` (fractional indexing ready)
- **Audit** — `createdAt`, `updatedAt` di semua tabel; `createdById` di tabel master
- **Self-referential**: UnitKerja (parent-child), Pegawai (atasan-bawahan)
- **Many-to-many**: Tim ↔ Pegawai via AnggotaTim (isKetua flag)

---

## 8. Authorization Model

### 8.1 Role Hierarchy

```
PPK (30)           → Full access, approve IKU & penilaian
ADMIN_HR (25)      → Manage users, export reports
ATASAN (20)        → Menilai bawahan, approve RK
PEGAWAI (15)       → Input capaian, manage own tasks
AUDITOR (10)       → Read-only access, audit trail
```

### 8.2 Resource Authorization


| Resource    | PPK/ADMIN_HR | Ketua Tim    | Anggota Tim          |
| ----------- | ------------ | ------------ | -------------------- |
| IKU         | CRUD         | —            | —                    |
| RK Ketua    | CRUD         | CRUD         | READ                 |
| Proyek      | CRUD         | CRUD         | READ                 |
| RK Anggota  | CRUD         | CRUD (semua) | CRUD (milik sendiri) |
| IKI Anggota | CRUD         | CRUD (semua) | CRUD (milik sendiri) |
| Task Item   | CRUD         | CRUD (semua) | CRUD (milik sendiri) |


### 8.3 Authorization Flow

```
Request masuk
  │
  ├── 1. Auth check: session = await auth()
  │     └── Tidak ada session → 401 Unauthorized
  │
  ├── 2. Role check: hasAdminRole(session)
  │     └── Untuk resource level organisasi (IKU)
  │
  └── 3. Ownership/Team check: canAccess*(prisma, pegawaiId, resourceId)
        ├── isOwner: pegawaiId === resource.pegawaiId
        ├── isKetua: traverse hierarchy → cek AnggotaTim.isKetua
        └── canAccess = isOwner || isKetua
```

Helper functions di `src/shared/utils/check-authorization.ts`:

- `canAccessRKAnggota()` — traverse: RKAnggota → Proyek → RKKetua → Tim → AnggotaTim
- `canAccessIKIAnggota()` — traverse: IKIAnggota → RKAnggota → ... → AnggotaTim
- `canAccessTaskItem()` — traverse: TaskItem → IKIAnggota → ... → AnggotaTim

---

## 9. Request Flow (End-to-End)

### 9.1 API Request

```
Client (Browser)
  │
  ├── 1. React Query hook calls apiGet/apiPost/...
  │     └── src/shared/lib/api-client.ts
  │
  ├── 2. fetch() → /api/v1/<domain>
  │
  ├── 3. Next.js middleware intercepts
  │     └── src/infrastructure/auth/middleware.ts
  │     └── Check session, redirect if needed
  │
  ├── 4. API Route handler
  │     └── src/app/api/v1/<domain>/route.ts
  │     ├── auth() — get session
  │     ├── Zod validation
  │     ├── new PrismaRepository(prisma)
  │     ├── new UseCase(repository)
  │     └── useCase.execute(data)
  │
  ├── 5. Use Case (Core)
  │     └── Business logic, call repository methods
  │
  ├── 6. Repository (Infrastructure)
  │     └── Prisma query, toDomain() mapping
  │
  └── 7. Response → { success, data, total }
```

### 9.2 Page Render

```
Browser navigates to /dashboard/iku
  │
  ├── 1. Next.js App Router matches (dashboard)/iku/page.tsx
  │
  ├── 2. Dashboard layout checks auth (server-side)
  │     └── src/app/(dashboard)/layout.tsx → auth()
  │
  ├── 3. Page component renders (client-side)
  │     └── Uses useIKUList() hook
  │
  ├── 4. TanStack Query fetches data
  │     └── apiGet('/iku', filters)
  │
  └── 5. UI renders with data
        └── DataTable, StatusBadge, etc.
```

---

## 10. Styling Architecture

### 10.1 Design System

- **Base**: Tailwind CSS 3 dengan custom theme
- **Components**: shadcn/ui (Radix UI + CVA)
- **Utility**: `cn()` dari `src/shared/utils/cn.ts` (clsx + tailwind-merge)
- **Font**: Geist Sans (variable font)
- **Icons**: Lucide React
- **Custom colors**: `navy-`* (primary), `warm-`* (neutral), standard Tailwind

### 10.2 Component Styling Pattern

```typescript
// CVA (Class Variance Authority) untuk variants
const buttonVariants = cva("base-classes", {
  variants: {
    variant: { default: "...", outline: "...", ghost: "..." },
    size: { default: "...", sm: "...", lg: "..." },
  },
});
```

---

## 11. Testing Architecture

- **Framework**: Vitest (compatible dengan Jest API)
- **Coverage**: V8 provider
- **Setup**: `tests/setup.ts` — global test configuration
- **Helpers**: `tests/utils/test-helpers.ts`
- **Test files**: `tests/api/*.test.ts` — API integration tests
- **Config**: `vitest.config.ts` — path aliases, coverage excludes

---

## 12. Infrastructure Services

### Docker Compose

```yaml
services:
  postgres:    # PostgreSQL 16 Alpine — port 5432
  redis:       # Redis 7 Alpine — port 6379
```

### Environment Variables


| Variable          | Deskripsi                                                     |
| ----------------- | ------------------------------------------------------------- |
| `DATABASE_URL`    | PostgreSQL connection string                                  |
| `NEXTAUTH_SECRET` | JWT signing secret                                            |
| `NEXTAUTH_URL`    | App base URL ([http://localhost:3000](http://localhost:3000)) |
| `NODE_ENV`        | development / production                                      |
| `UPLOAD_DIR`      | Upload directory path                                         |


---

## 13. Domain Module Pattern

Setiap domain baru harus mengikuti pola ini:

```
1. src/core/entities/<Entity>.ts
   └── Domain class dengan validasi, getters, update/softDelete

2. src/core/repositories/I<Entity>Repository.ts
   └── Interface + CreateDTO + UpdateDTO + Filters

3. src/core/use-cases/<domain>/
   └── Create<Entity>.ts, Get<Entity>.ts, List<Entity>.ts,
       Update<Entity>.ts, Delete<Entity>.ts

4. src/shared/validations/<domain>.validation.ts
   └── Zod schemas: Create*Schema, Update*Schema, *FilterSchema

5. src/infrastructure/database/repositories/Prisma<Entity>Repository.ts
   └── Implements interface, toDomain() mapping

6. src/app/api/v1/<domain>/route.ts
   └── GET (list + pagination) + POST (create)

7. src/app/api/v1/<domain>/[id]/route.ts
   └── GET (detail) + PATCH (update) + DELETE (soft delete)

8. src/presentation/hooks/use-<domain>.ts
   └── React Query hooks: useList, useDetail, useCreate, useUpdate, useDelete

9. src/app/(dashboard)/<domain>/page.tsx
   └── Dashboard page with DataTable + CRUD dialogs
```

---

## 14. Rekomendasi Evolusi Arsitektur (Incremental V2)

Bagian ini menambahkan arah evolusi dari arsitektur saat ini tanpa mengganti fondasi Clean Architecture yang sudah berjalan.
Tujuan utamanya adalah mempertegas batas antar layer, mengurangi duplikasi di route handler, dan meningkatkan maintainability saat domain bertambah.

### 14.1 Prinsip Tambahan

- **Composition Root** — wiring dependency dilakukan terpusat (factory/container), bukan `new Repository()` dan `new UseCase()` di setiap route.
- **Error Taxonomy** — gunakan error terstruktur (`DomainError`, `ValidationError`, `AuthorizationError`, `NotFoundError`) lalu dipetakan ke HTTP status di adapter layer.
- **Policy as First-Class Citizen** — authorization ditempatkan sebagai application policy/guard, bukan utility bebas pakai.
- **Shared Kernel Minimal** — `shared` hanya berisi primitive lintas domain yang benar-benar umum; helper domain-specific dipindah ke domain/application masing-masing.
- **DTO Boundary Discipline** — API DTO, application request/response model, dan domain entity dipisah jelas, termasuk mapper antar batasnya.

### 14.2 Target Layering (Pragmatic Clean + Next.js)

```
src/
├── app/                          # Next.js App Router entrypoints
│   ├── api/v1/*                  # HTTP adapters only (thin)
│   └── (dashboard)/*
├── interface-adapters/           # Optional bridge layer (bertahap)
│   ├── http/                     # Request/response mappers, error mapper
│   └── web/                      # Hook-level DTO mapping
├── application/                  # Use cases, policies, application services
│   ├── use-cases/
│   ├── policies/
│   ├── ports/                    # Repository/service contracts
│   └── errors/
├── domain/                       # Pure business model
│   ├── entities/
│   ├── value-objects/
│   ├── services/
│   └── errors/
├── infrastructure/               # Prisma, NextAuth, external systems
│   ├── database/
│   ├── auth/
│   └── storage/
└── shared-kernel/                # Tiny cross-cutting primitives
    ├── result/
    ├── pagination/
    └── time/
```

Catatan adopsi:

- Struktur `src/core/` saat ini dapat dipertahankan sementara, lalu dipisah bertahap menjadi `src/domain/` dan `src/application/`.
- Layer `interface-adapters/` bersifat opsional di fase awal; bisa dimulai dari helper mapper/error mapper dulu.

### 14.3 Perubahan Praktis pada API Route Handler

Target endpoint:

1. Parse + validate input
2. Resolve use case dari composition root
3. Execute use case
4. Map hasil/error ke response standar

Dengan pola ini, route handler tidak memuat detail konstruktor repository dan detail exception mapping satu per satu.

### 14.4 Standardisasi Hasil Use Case

Disarankan menghindari pencampuran concern transport dalam use case.
Alih-alih return objek bercampur sukses/gagal, gunakan salah satu:

- **Throw typed error** di application/domain, lalu adapter memetakan ke HTTP
- **Result type** (`Ok<T>` / `Err<E>`) yang netral terhadap protokol HTTP

Keuntungan:

- alur bisnis lebih eksplisit,
- pengujian use case lebih sederhana,
- dan mapping error jadi konsisten lintas endpoint.

### 14.5 Penataan `shared/` yang Direkomendasikan

Komponen yang sebaiknya tetap umum:

- utility murni non-domain (`cn`, string/date helpers murni),
- primitive `Result`, `Pagination`, `Clock/Now`,
- constants teknis global.

Komponen yang sebaiknya dipindah:

- authorization traversal logic -> `application/policies/`,
- validation schema domain -> dekat dengan module application/domain terkait,
- API client frontend -> `presentation` atau `interface-adapters/web`.

### 14.6 Roadmap Migrasi Bertahap

#### Tahap 1 (Low Risk, segera)

- Tambah `application/errors` + HTTP error mapper.
- Buat composition root sederhana per domain (factory function).
- Refactor 1-2 route domain sebagai contoh (mis. `iku`, `tim`) dengan pola adapter tipis.

#### Tahap 2 (Medium Risk)

- Pindahkan `check-authorization` ke `application/policies`.
- Standarkan kontrak hasil use case (typed error atau Result).
- Kurangi isi `shared/` ke primitive lintas domain.

#### Tahap 3 (Structural)

- Split `src/core/` menjadi `src/domain/` + `src/application/`.
- Introduce `value-objects` untuk aturan penting (mis. kode entitas, status transition guard).
- Terapkan template module baru berbasis boundary final.

### 14.7 Definition of Done Arsitektural (untuk modul baru)

Sebuah modul dianggap sesuai arsitektur jika:

- Route handler tidak menginstansiasi repository langsung.
- Authorization check dilakukan via policy application, bukan utility global.
- Domain/application error dipetakan konsisten ke HTTP response.
- Tidak ada dependency dari domain/application ke Prisma/Next.js.
- Unit test use case berjalan tanpa HTTP dan tanpa database nyata.

---

## 15. Status Implementasi Incremental V2 (Pilot)

Per tanggal implementasi ini, evolusi V2 sudah mulai diterapkan bertahap:

- **Typed errors** ditambahkan di `src/application/errors` dan dipakai untuk mapping error HTTP konsisten.
- **HTTP adapter layer** ditambahkan di `src/interface-adapters/http`:
  - `map-error-to-http.ts`
  - `api-response.ts`
  - `with-error-mapping.ts`
- **Composition root** domain pilot tersedia di:
  - `src/application/composition/iku.ts`
  - `src/application/composition/tim.ts`
- **Policy authorization** RK/Task dipindah ke:
  - `src/application/policies/access-rk-anggota-policy.ts`
  - `src/application/policies/access-task-item-policy.ts`
- **Route pilot (`iku`, `tim`)** sudah tidak menginstansiasi repository langsung.
- **Shared kernel primitive** `Result` tersedia di `src/shared-kernel/result.ts` dan dipakai untuk pilot use case `Create/List` pada domain `iku` dan `tim`.

### Catatan Transisi

- Endpoint non-pilot masih dapat memakai pola lama.
- `src/shared/utils/check-authorization.ts` masih dipertahankan sebagai compatibility layer sementara dengan catatan deprecation.

