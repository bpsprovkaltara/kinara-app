# Kinara — Sistem Manajemen Kinerja ASN

Kinara is a web application for managing employee performance (SKP — Sasaran Kinerja Pegawai) for Civil Servants (ASN). It implements a hierarchical performance planning and tracking system from organizational KPIs down to individual task items.

## Features

- Performance hierarchy: IKU → RK Ketua → Proyek → RK Anggota → Task Item
- Team management with ketua/anggota roles (many-to-many)
- Multi-view tasks: table, Kanban, Gantt, calendar
- Role-based access control (PPK, Admin HR, Atasan, Pegawai, Auditor)
- Audit trail on all entities, soft delete throughout
- JWT-based authentication (30-day sessions)

## Tech stack

| Layer | Technology |
|---|---|
| Framework | Next.js 15.1 (App Router) + React 19 |
| Language | TypeScript 5.7 (strict) |
| Database | PostgreSQL 16 + Prisma 6.2 |
| Cache | Redis 7 (provisioned, not yet active in app code) |
| Auth | NextAuth v5 beta (JWT, Credentials provider) |
| UI | Tailwind CSS 3.4 + shadcn/ui (Radix UI) |
| State/data | TanStack React Query v5 + TanStack Table v8 |
| Charts | Recharts v3 |
| Forms | React Hook Form v7 + Zod v3 |
| Drag/drop | dnd-kit |
| Testing | Vitest v2 + V8 coverage |
| Package manager | pnpm 10.30 |
| Runtime | Node.js 22 LTS |

## Quick start

```bash
# 1. Install dependencies
pnpm install

# 2. Copy env and fill in values
cp .env.example .env

# 3. Start infrastructure (PostgreSQL + Redis)
docker-compose up -d

# 4. Set up database
pnpm run db:generate
pnpm run db:migrate
pnpm run db:seed

# 5. Start dev server
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

### Default seed accounts

| Role | Email | Password |
|---|---|---|
| PPK (admin) | admin@kinara.dev | admin |
| Ketua tim 1-4 | ketua1@kinara.dev ... ketua4@kinara.dev | ketua1 ... ketua4 |
| Anggota 1-12 | anggota1@kinara.dev ... anggota12@kinara.dev | anggota1 ... anggota12 |

## Environment variables

| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` | Yes | PostgreSQL connection string |
| `AUTH_SECRET` / `NEXTAUTH_SECRET` | Yes | JWT signing secret (gunakan nilai yang sama; jangan diubah sembarangan di dev) |
| `AUTH_URL` / `NEXTAUTH_URL` | Yes | Canonical app URL, e.g. `http://localhost:3000` |
| `REDIS_URL` | No | Redis connection string (reserved, not used in app code) |
| `NEXT_PUBLIC_APP_URL` | No | Public-facing URL for client-side use |

## Common commands

| Command | Description |
|---|---|
| `pnpm dev` | Dev server on port 3000 |
| `pnpm build` | Production build |
| `pnpm start` | Start production server |
| `pnpm lint` | ESLint |
| `pnpm run type-check` | TypeScript check (no emit) |
| `pnpm test` | Run Vitest tests |
| `pnpm run test:ui` | Vitest browser UI |
| `pnpm run db:generate` | Regenerate Prisma client (required after every schema change) |
| `pnpm run db:migrate` | Run pending migrations interactively |
| `pnpm run db:push` | Push schema without migration file (dev only) |
| `pnpm run db:seed` | Seed with sample data |
| `pnpm run db:studio` | Prisma Studio on port 5555 |

## Repository structure

```
kinara/
├── prisma/
│   ├── schema.prisma       # Database schema (source of truth)
│   ├── migrations/         # Migration history
│   └── seed.ts             # Sample data seeder
├── src/
│   ├── app/                # Next.js App Router (pages + API routes)
│   │   ├── (auth)/         # Login page
│   │   ├── (dashboard)/    # Protected pages
│   │   └── api/v1/         # REST API endpoints
│   ├── core/               # Domain layer — zero external dependencies
│   │   ├── entities/       # Immutable domain models
│   │   ├── repositories/   # Repository interfaces + DTOs
│   │   └── use-cases/      # Business operations (one class per operation)
│   ├── infrastructure/     # External dependency implementations
│   │   ├── auth/           # NextAuth config + route middleware
│   │   └── database/       # Prisma client singleton + repository impls
│   ├── presentation/       # React components + TanStack Query hooks
│   │   ├── components/     # UI components (layout, shared, task views)
│   │   └── hooks/          # use-<domain>.ts data hooks
│   ├── application/        # V2: composition root, typed errors, policies
│   ├── interface-adapters/ # HTTP response helpers + error mapper
│   ├── shared/             # Utilities, Zod schemas, API client, constants
│   ├── shared-kernel/      # Primitive types (Result)
│   └── types/              # TypeScript declaration augmentations
├── tests/                  # Vitest test suite
├── docs/                   # Extended documentation
├── scripts/                # Utility and maintenance scripts
├── docker-compose.yml      # PostgreSQL 16 + Redis 7
├── Dockerfile              # Multi-stage production image (node:22-alpine)
├── GUIDE.md                # Developer cheat sheet
└── CLAUDE.md               # Architecture conventions
```

## Documentation

| File | Contents |
|---|---|
| [GUIDE.md](./GUIDE.md) | Local setup, commands, testing, manual QA workflows |
| [CLAUDE.md](./CLAUDE.md) | Architecture conventions and coding standards |
| [docs/architecture.md](./docs/architecture.md) | System design, C4 diagram, data flow, decisions |
| [docs/api.md](./docs/api.md) | All API endpoints with schemas and examples |
| [docs/database.md](./docs/database.md) | ERD, table descriptions, indexing strategy |
| [docs/deployment.md](./docs/deployment.md) | Environments, deploy and rollback procedures |
| [docs/development.md](./docs/development.md) | Local setup (extended), debugging, common issues |
| [docs/runbook.md](./docs/runbook.md) | Incident playbooks, monitoring, escalation |
| [CONTRIBUTING.md](./CONTRIBUTING.md) | Branching, commit conventions, PR process |
| [SECURITY.md](./SECURITY.md) | Vulnerability reporting, supported versions |

## License

Private — internal use only.
