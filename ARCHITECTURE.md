# ARCHITECTURE.md - System Design & Architecture

Dokumentasi lengkap arsitektur sistem e-Kinerja SKP.

## Overview

e-Kinerja SKP menggunakan **Clean Architecture** dengan pemisahan layer yang ketat untuk memastikan:
- **Testability**: Business logic dapat ditest tanpa framework
- **Maintainability**: Perubahan teknologi tidak mempengaruhi core logic
- **Scalability**: Mudah menambah fitur baru tanpa mengubah existing code
- **Independence**: Setiap layer memiliki tanggung jawab yang jelas

## Architecture Layers

### 1. Core Layer (Domain Layer)
**Lokasi**: `src/core/`

Berisi business logic yang **framework-agnostic** dan **independent** dari teknologi apapun.

#### 1.1 Entities (`src/core/entities/`)
Domain models yang merepresentasikan konsep bisnis.

```typescript
// Contoh: src/core/entities/Tim.ts
export class Tim {
  id: string;
  name: string;
  organizationId: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;

  constructor(data: TimData) {
    this.id = data.id;
    this.name = data.name;
    // ... business logic
  }
}
```

**Karakteristik**:
- Pure TypeScript classes
- Business logic dan validasi
- Zero external dependencies
- Immutable data structures (preferably)

#### 1.2 Repository Interfaces (`src/core/repositories/`)
Contracts untuk data access layer.

```typescript
// Contoh: src/core/repositories/ITimRepository.ts
export interface ITimRepository {
  create(data: CreateTimDTO): Promise<Tim>;
  getById(id: string): Promise<Tim | null>;
  list(filters?: TimFilter): Promise<Tim[]>;
  update(id: string, data: UpdateTimDTO): Promise<Tim>;
  delete(id: string): Promise<void>;
}

export interface TimFilter {
  organizationId?: string;
  isActive?: boolean;
  skip?: number;
  take?: number;
}

export interface CreateTimDTO {
  name: string;
  organizationId: string;
}
```

**Karakteristik**:
- Define contracts, bukan implementasi
- Include DTOs (Data Transfer Objects)
- Include filter types untuk queries
- Dependency inversion principle

#### 1.3 Use Cases (`src/core/use-cases/`)
Business operations yang orchestrate entities dan repositories.

```typescript
// Contoh: src/core/use-cases/tim/CreateTim.ts
export class CreateTim {
  constructor(private timRepository: ITimRepository) {}

  async execute(input: CreateTimInput): Promise<Tim> {
    // Validasi
    if (!input.name || input.name.trim().length === 0) {
      throw new ValidationError('Tim name is required');
    }

    // Business logic
    const tim = new Tim({
      id: generateUUID(),
      name: input.name,
      organizationId: input.organizationId,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    // Persist
    return this.timRepository.create(tim);
  }
}
```

**Karakteristik**:
- One operation per class
- Constructor injection untuk dependencies
- Single Responsibility Principle
- Throw domain-specific exceptions

### 2. Infrastructure Layer
**Lokasi**: `src/infrastructure/`

Implementasi teknis dari core interfaces. Menggunakan external libraries dan frameworks.

#### 2.1 Database Repositories (`src/infrastructure/database/repositories/`)
Implementasi Prisma dari repository interfaces.

```typescript
// Contoh: src/infrastructure/database/repositories/PrismaTimRepository.ts
export class PrismaTimRepository implements ITimRepository {
  constructor(private prisma: PrismaClient) {}

  async create(data: CreateTimDTO): Promise<Tim> {
    const result = await this.prisma.tim.create({
      data: {
        name: data.name,
        organizationId: data.organizationId,
        isActive: true,
      },
    });
    return this.mapToDomain(result);
  }

  async list(filters?: TimFilter): Promise<Tim[]> {
    const results = await this.prisma.tim.findMany({
      where: {
        organizationId: filters?.organizationId,
        isActive: filters?.isActive,
        deletedAt: null, // Soft delete filter
      },
      skip: filters?.skip,
      take: filters?.take,
    });
    return results.map(r => this.mapToDomain(r));
  }

  private mapToDomain(raw: any): Tim {
    return new Tim({
      id: raw.id,
      name: raw.name,
      organizationId: raw.organizationId,
      isActive: raw.isActive,
      createdAt: raw.createdAt,
      updatedAt: raw.updatedAt,
      deletedAt: raw.deletedAt,
    });
  }
}
```

**Karakteristik**:
- Implements core repository interfaces
- Handles Prisma-specific logic
- Maps database models to domain entities
- Manages soft deletes

#### 2.2 Authentication (`src/infrastructure/auth/`)
NextAuth v5 configuration dan middleware.

```typescript
// src/infrastructure/auth/auth.config.ts
export const authConfig = {
  providers: [
    CredentialsProvider({
      async authorize(credentials) {
        // Validate credentials
        // Return user object
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
      }
      return token;
    },
    async session({ session, token }) {
      session.user.id = token.id;
      session.user.role = token.role;
      return session;
    },
  },
};
```

**Karakteristik**:
- NextAuth v5 configuration
- JWT-based sessions
- Role-based access control
- Credential validation

#### 2.3 Prisma Client (`src/infrastructure/database/prisma/client.ts`)
Singleton Prisma client instance.

```typescript
// src/infrastructure/database/prisma/client.ts
import { PrismaClient } from '@prisma/client';

const globalForPrisma = global as unknown as { prisma: PrismaClient };

export const prisma =
  globalForPrisma.prisma ||
  new PrismaClient({
    log: ['error', 'warn'],
  });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}
```

**Karakteristik**:
- Singleton pattern
- Prevents multiple instances
- Always import dari sini

### 3. Application Layer (API Layer)
**Lokasi**: `src/app/`

Next.js 15 App Router dengan API endpoints dan pages.

#### 3.1 API Routes (`src/app/api/v1/`)
REST API endpoints yang delegate ke use cases.

```typescript
// src/app/api/v1/tim/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/infrastructure/auth/auth';
import { CreateTimUseCase } from '@/core/use-cases/tim/CreateTim';
import { PrismaTimRepository } from '@/infrastructure/database/repositories/PrismaTimRepository';

export async function POST(request: NextRequest) {
  try {
    // 1. Authenticate
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // 2. Validate input
    const body = await request.json();
    const validation = createTimSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: validation.error.errors },
        { status: 400 }
      );
    }

    // 3. Execute use case
    const repository = new PrismaTimRepository(prisma);
    const useCase = new CreateTim(repository);
    const result = await useCase.execute(validation.data);

    // 4. Return response
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error.message },
      { status: 500 }
    );
  }
}
```

**Karakteristik**:
- Thin controllers
- Delegate to use cases
- Input validation dengan Zod
- Error handling

#### 3.2 Protected Routes (`src/app/(dashboard)/`)
Next.js pages dengan authentication.

```typescript
// src/app/(dashboard)/tim/page.tsx
import { getSession } from '@/infrastructure/auth/auth';
import { redirect } from 'next/navigation';
import TimList from '@/presentation/components/tim/TimList';

export default async function TimPage() {
  const session = await getSession();
  
  if (!session) {
    redirect('/login');
  }

  return (
    <div>
      <h1>Manajemen Tim</h1>
      <TimList />
    </div>
  );
}
```

**Karakteristik**:
- Server components
- Session-based protection
- Redirect to login if unauthorized

### 4. Presentation Layer
**Lokasi**: `src/presentation/`

Reusable UI components dan React hooks.

#### 4.1 Components (`src/presentation/components/`)
React components yang reusable dan composable.

```typescript
// src/presentation/components/tim/TimList.tsx
'use client';

import { useQuery } from '@tanstack/react-query';
import { useTimList } from '@/presentation/hooks/use-tim';
import { Button } from '@/presentation/components/ui/button';

export function TimList() {
  const { data: teams, isLoading, error } = useTimList();

  if (isLoading) return <div>Loading...</div>;
  if (error) return <div>Error: {error.message}</div>;

  return (
    <div>
      {teams?.map(tim => (
        <div key={tim.id}>
          <h3>{tim.name}</h3>
          <p>{tim.organizationId}</p>
        </div>
      ))}
    </div>
  );
}
```

**Karakteristik**:
- Client components ('use client')
- React hooks untuk state management
- Composition over inheritance
- Props-based configuration

#### 4.2 Hooks (`src/presentation/hooks/`)
Custom React hooks untuk data fetching dan state management.

```typescript
// src/presentation/hooks/use-tim.ts
import { useQuery, useMutation } from '@tanstack/react-query';
import { apiClient } from '@/shared/lib/api-client';

export function useTimList(filters?: TimFilter) {
  return useQuery({
    queryKey: ['tim', filters],
    queryFn: () => apiClient.get('/tim', { params: filters }),
  });
}

export function useCreateTim() {
  return useMutation({
    mutationFn: (data: CreateTimDTO) => apiClient.post('/tim', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tim'] });
    },
  });
}
```

**Karakteristik**:
- TanStack React Query untuk caching
- Automatic refetching
- Error handling
- Loading states

### 5. Shared Layer
**Lokasi**: `src/shared/`

Utilities, validations, dan constants yang digunakan di semua layer.

#### 5.1 Validations (`src/shared/validations/`)
Zod schemas untuk input validation.

```typescript
// src/shared/validations/tim.validation.ts
import { z } from 'zod';

export const createTimSchema = z.object({
  name: z.string().min(1, 'Name is required').max(100),
  organizationId: z.string().uuid(),
});

export const updateTimSchema = createTimSchema.partial();

export type CreateTimInput = z.infer<typeof createTimSchema>;
export type UpdateTimInput = z.infer<typeof updateTimSchema>;
```

**Karakteristik**:
- Zod for runtime validation
- Type inference
- Reusable across API & frontend

#### 5.2 Utils (`src/shared/utils/`)
Helper functions dan utilities.

```typescript
// src/shared/utils/check-authorization.ts
export async function checkAuthorization(
  session: Session,
  requiredRole: OrganizationRole,
  resource?: any
): Promise<boolean> {
  if (!session) return false;
  
  const userRole = session.user.role;
  const roleHierarchy = {
    PPK: 5,
    ADMIN_HR: 4,
    ATASAN: 3,
    PEGAWAI: 2,
    AUDITOR: 1,
  };

  return roleHierarchy[userRole] >= roleHierarchy[requiredRole];
}
```

**Karakteristik**:
- Pure functions
- No side effects
- Reusable across codebase

#### 5.3 Constants (`src/shared/constants/`)
Application constants dan enums.

```typescript
// src/shared/constants/pegawai.constants.ts
export const JENIS_JABATAN = {
  JPT: 'Jabatan Pimpinan Tinggi',
  ADMINISTRATOR: 'Administrator',
  PENGAWAS: 'Pengawas',
  PELAKSANA: 'Pelaksana',
  FUNGSIONAL: 'Fungsional',
} as const;

export const STATUS_PEGAWAI = {
  AKTIF: 'Aktif',
  CUTI: 'Cuti',
  PENSIUN: 'Pensiun',
  PINDAH: 'Pindah',
  NON_AKTIF: 'Non Aktif',
} as const;
```

## Data Flow

### Create Tim Flow

```
1. User submits form (Presentation)
   ↓
2. POST /api/v1/tim (API Route)
   ↓
3. Validate input with Zod (Shared)
   ↓
4. Get session & check authorization (Infrastructure)
   ↓
5. Execute CreateTim use case (Core)
   ↓
6. Create Tim entity (Core)
   ↓
7. Call timRepository.create() (Infrastructure)
   ↓
8. Prisma saves to database (Infrastructure)
   ↓
9. Map database result to domain entity (Infrastructure)
   ↓
10. Return Tim entity (Core)
    ↓
11. Return JSON response (API)
    ↓
12. Update React Query cache (Presentation)
    ↓
13. Re-render component (Presentation)
```

## Database Schema

### Key Relationships

```
Organization (1) ──── (N) UnitKerja
                 ──── (N) Pegawai
                 ──── (N) PeriodeKinerja
                 ──── (N) Tim
                 ──── (N) IKU

Tim (1) ──── (N) AnggotaTim (M2M) ──── (N) Pegawai
    ──── (N) RKKetua

PeriodeKinerja (1) ──── (N) IKU

IKU (1) ──── (N) RKKetua

RKKetua (1) ──── (N) Proyek

Proyek (1) ──── (N) RKAnggota

RKAnggota (1) ──── (N) IKIAnggota

IKIAnggota (1) ──── (N) TaskItem
```

### Soft Delete Pattern

Semua entities memiliki `deletedAt` field:

```typescript
model Tim {
  id        String    @id @default(uuid())
  name      String
  // ...
  deletedAt DateTime? @map("deleted_at")
  
  @@map("tim")
}
```

Query harus selalu filter `deletedAt IS NULL`:

```typescript
const teams = await prisma.tim.findMany({
  where: {
    organizationId: orgId,
    deletedAt: null, // Always include this
  },
});
```

## Authorization Model

### Role Hierarchy

```
PPK (5)
 ├── ADMIN_HR (4)
 ├── ATASAN (3)
 ├── PEGAWAI (2)
 └── AUDITOR (1)
```

### Resource-Level Authorization

| Resource | PPK | ADMIN_HR | ATASAN | PEGAWAI | AUDITOR |
|----------|-----|----------|--------|---------|---------|
| Organization | CRUD | R | R | R | R |
| Pegawai | CRUD | CRUD | R | R | R |
| PeriodeKinerja | CRUD | CRUD | R | R | R |
| IKU | CRUD | R | R | R | R |
| RKKetua | CRUD | R | CRUD | R | R |
| Proyek | CRUD | R | CRUD | CRUD | R |
| RKAnggota | CRUD | R | CRUD | CRUD own | R |
| IKIAnggota | CRUD | R | CRUD | CRUD own | R |
| TaskItem | CRUD | R | CRUD | CRUD own | R |

## Error Handling

### Domain Exceptions

```typescript
// src/core/exceptions/
export class DomainException extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DomainException';
  }
}

export class ValidationError extends DomainException {}
export class NotFoundError extends DomainException {}
export class UnauthorizedError extends DomainException {}
export class ConflictError extends DomainException {}
```

### API Error Responses

```typescript
// src/app/api/v1/tim/route.ts
try {
  // ...
} catch (error) {
  if (error instanceof ValidationError) {
    return NextResponse.json(
      { error: error.message },
      { status: 400 }
    );
  }
  if (error instanceof NotFoundError) {
    return NextResponse.json(
      { error: error.message },
      { status: 404 }
    );
  }
  if (error instanceof UnauthorizedError) {
    return NextResponse.json(
      { error: 'Unauthorized' },
      { status: 403 }
    );
  }
  // Default error
  return NextResponse.json(
    { error: 'Internal Server Error' },
    { status: 500 }
  );
}
```

## Testing Strategy

### Unit Tests (Core Layer)
Test business logic tanpa dependencies:

```typescript
// src/core/use-cases/tim/__tests__/CreateTim.test.ts
describe('CreateTim', () => {
  it('should create a tim with valid input', async () => {
    const mockRepository = {
      create: vi.fn().mockResolvedValue({ id: '1', name: 'Tim A' }),
    };
    
    const useCase = new CreateTim(mockRepository);
    const result = await useCase.execute({
      name: 'Tim A',
      organizationId: 'org-1',
    });

    expect(result.name).toBe('Tim A');
    expect(mockRepository.create).toHaveBeenCalled();
  });
});
```

### Integration Tests (Infrastructure Layer)
Test repository implementations dengan database:

```typescript
// src/infrastructure/database/repositories/__tests__/PrismaTimRepository.test.ts
describe('PrismaTimRepository', () => {
  it('should create and retrieve a tim', async () => {
    const repository = new PrismaTimRepository(prisma);
    
    const created = await repository.create({
      name: 'Tim Test',
      organizationId: 'org-1',
    });

    const retrieved = await repository.getById(created.id);
    expect(retrieved?.name).toBe('Tim Test');
  });
});
```

### E2E Tests (API Layer)
Test complete flows:

```typescript
// tests/api/tim.e2e.test.ts
describe('Tim API', () => {
  it('should create and list teams', async () => {
    const response = await fetch('/api/v1/tim', {
      method: 'POST',
      body: JSON.stringify({ name: 'Tim A', organizationId: 'org-1' }),
    });

    expect(response.status).toBe(201);
    const team = await response.json();
    expect(team.name).toBe('Tim A');
  });
});
```

## Dependency Injection

### Manual DI (Current Approach)

```typescript
// src/app/api/v1/tim/route.ts
const repository = new PrismaTimRepository(prisma);
const useCase = new CreateTim(repository);
const result = await useCase.execute(input);
```

### Future: Container-Based DI

```typescript
// src/infrastructure/di/container.ts
const container = new DIContainer();
container.register('timRepository', () => new PrismaTimRepository(prisma));
container.register('createTim', (c) => new CreateTim(c.get('timRepository')));

// Usage
const useCase = container.get('createTim');
```

## Performance Considerations

### Caching Strategy

1. **Query Caching** (React Query)
   - Cache GET requests
   - Invalidate on mutations
   - Stale time: 5 minutes

2. **Database Indexing**
   - Index foreign keys
   - Index frequently filtered fields
   - Index soft delete field

3. **Pagination**
   - Implement skip/take for large datasets
   - Default limit: 20 items

### Query Optimization

```typescript
// Bad: N+1 query problem
const teams = await prisma.tim.findMany();
for (const team of teams) {
  const members = await prisma.anggotaTim.findMany({
    where: { timId: team.id },
  });
}

// Good: Use relations
const teams = await prisma.tim.findMany({
  include: {
    anggotaTim: true,
  },
});
```

## Deployment Architecture

### Development
- Local PostgreSQL via Docker
- Redis for caching
- Next.js dev server

### Production
- Managed PostgreSQL (Cloud Provider)
- Redis cluster
- Next.js production build
- Docker container
- Reverse proxy (Nginx)

## Security Considerations

1. **Authentication**: NextAuth v5 with JWT
2. **Authorization**: Role-based access control
3. **Input Validation**: Zod schemas
4. **SQL Injection**: Prisma parameterized queries
5. **CORS**: Configure for production domain
6. **HTTPS**: Required in production
7. **Secrets**: Environment variables, never hardcoded
8. **Rate Limiting**: Implement for API endpoints

## Monitoring & Logging

### Application Logging
```typescript
// src/shared/lib/logger.ts
export const logger = {
  info: (message: string, data?: any) => console.log(message, data),
  error: (message: string, error?: Error) => console.error(message, error),
  warn: (message: string, data?: any) => console.warn(message, data),
};
```

### Error Tracking
- Integrate with Sentry or similar
- Log all exceptions
- Monitor API response times

## Scalability Roadmap

1. **Phase 1**: Current architecture (single server)
2. **Phase 2**: Horizontal scaling with load balancer
3. **Phase 3**: Microservices (if needed)
4. **Phase 4**: Event-driven architecture

## References

- [Clean Architecture](https://blog.cleancoder.com/uncle-bob/2012/08/13/the-clean-architecture.html)
- [SOLID Principles](https://en.wikipedia.org/wiki/SOLID)
- [Domain-Driven Design](https://en.wikipedia.org/wiki/Domain-driven_design)
- [Prisma Documentation](https://www.prisma.io/docs/)
- [Next.js Documentation](https://nextjs.org/docs)
