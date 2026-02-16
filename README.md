# CaKEP — Sistem Manajemen Kinerja ASN

**CaKEP** (Catatan Kinerja Elektronik Pegawai) adalah aplikasi web untuk mengelola Sasaran Kinerja Pegawai (SKP) Aparatur Sipil Negara sesuai PermenPANRB No. 6 Tahun 2022. Dibangun dengan **Clean Architecture**, **Next.js 15**, **Prisma 6**, dan **PostgreSQL 16**.

## Fitur Utama

- **Hierarki kinerja lengkap**: IKU → RK Ketua → Proyek → RK Anggota → IKI Anggota → Task Item
- **Manajemen tim**: Buat tim, tetapkan ketua, kelola anggota (many-to-many)
- **Multi-view task**: Table, Kanban, Gantt chart, Calendar
- **Role-based access**: PPK, Admin HR, Atasan, Pegawai, Auditor
- **Dashboard real-time**: Ringkasan capaian, progress IKU, proyek aktif
- **Audit trail**: Pencatatan setiap perubahan data (ActivityLog)
- **Soft delete**: Data tidak pernah hilang permanen

## Tech Stack

| Layer | Teknologi |
|-------|-----------|
| **Framework** | Next.js 15 (App Router) + React 19 |
| **Language** | TypeScript 5.x (strict mode) |
| **Database** | PostgreSQL 16 + Prisma 6 |
| **Cache** | Redis 7 |
| **Auth** | NextAuth v5 (JWT, Credentials provider) |
| **Styling** | Tailwind CSS 3 + shadcn/ui (Radix UI) |
| **Forms** | React Hook Form + Zod validation |
| **Data Fetching** | TanStack React Query v5 |
| **Table** | TanStack React Table v8 |
| **Charts** | Recharts v3 |
| **Testing** | Vitest + V8 coverage |

## Getting Started

### Prerequisites

- **Node.js** 22.x LTS
- **Docker** & Docker Compose
- **npm**

### Installation

```bash
# 1. Install dependencies
npm install

# 2. Start PostgreSQL & Redis via Docker
docker-compose up -d

# 3. Setup environment
cp .env.example .env

# 4. Generate Prisma client & run migrations
npm run db:generate
npm run db:migrate

# 5. Seed database dengan data sample
npm run db:seed

# 6. Start development server
npm run dev
```

Buka http://localhost:3000

### Default Login

| Role | Email | Password |
|------|-------|----------|
| Admin (PPK) | admin@example.com | Admin123! |
| Ketua Tim | ketua@example.com | Test123! |
| Anggota Tim | pegawai@example.com | Test123! |

## Project Structure

```
cakep/
├── prisma/
│   ├── schema.prisma          # Database schema (534 baris)
│   ├── seed.ts                # Sample data seeder
│   └── migrations/            # Migration files
├── src/
│   ├── app/                   # Next.js App Router
│   │   ├── (auth)/            #   Login page
│   │   ├── (dashboard)/       #   Protected dashboard pages
│   │   └── api/v1/            #   REST API endpoints
│   ├── core/                  # Domain Layer (framework-agnostic)
│   │   ├── entities/          #   12 domain entity classes
│   │   ├── repositories/      #   12 repository interfaces
│   │   └── use-cases/         #   42 use case classes (9 domains)
│   ├── infrastructure/        # Infrastructure Layer
│   │   ├── auth/              #   NextAuth v5 config & middleware
│   │   └── database/          #   Prisma client & 10 repositories
│   ├── presentation/          # UI Layer
│   │   ├── components/        #   Layout, shared, task views, shadcn/ui
│   │   ├── hooks/             #   React Query hooks per domain
│   │   └── providers/         #   Session & Query providers
│   ├── shared/                # Shared Utilities
│   │   ├── validations/       #   Zod schemas per domain
│   │   ├── utils/             #   cn, password, authorization
│   │   ├── lib/               #   API client
│   │   └── constants/         #   Pegawai constants
│   └── types/                 # TypeScript declarations
├── tests/                     # Vitest test suites
├── docker-compose.yml         # PostgreSQL 16 + Redis 7
└── package.json
```

## Available Scripts

| Script | Deskripsi |
|--------|-----------|
| `npm run dev` | Start development server (port 3000) |
| `npm run build` | Production build |
| `npm run start` | Start production server |
| `npm run lint` | ESLint check |
| `npm run type-check` | TypeScript type checking |
| `npm test` | Run Vitest tests |
| `npm run test:ui` | Vitest dengan browser UI |
| `npm run db:generate` | Generate Prisma client |
| `npm run db:migrate` | Run database migrations |
| `npm run db:push` | Push schema tanpa migration |
| `npm run db:seed` | Seed database |
| `npm run db:studio` | Buka Prisma Studio (port 5555) |

## Architecture Overview

Aplikasi menggunakan **Clean Architecture** dengan 4 layer:

```
┌─────────────────────────────────────────────┐
│  App Layer (src/app/)                       │  Next.js routes, API handlers
│  ┌─────────────────────────────────────────┐│
│  │  Presentation (src/presentation/)       ││  UI components, hooks, providers
│  │  ┌─────────────────────────────────────┐││
│  │  │  Infrastructure (src/infrastructure)│││  Prisma repos, NextAuth
│  │  │  ┌─────────────────────────────────┐│││
│  │  │  │  Core (src/core/)               ││││  Entities, use cases, interfaces
│  │  │  └─────────────────────────────────┘│││
│  │  └─────────────────────────────────────┘││
│  └─────────────────────────────────────────┘│
└─────────────────────────────────────────────┘
```

Dependencies mengalir ke dalam. Core layer tidak bergantung pada framework apapun.

Lihat [ARCHITECTURE.md](./ARCHITECTURE.md) untuk detail lengkap.

## API Endpoints

Base path: `/api/v1/` — semua endpoint memerlukan authentication.

| Resource | Endpoints |
|----------|-----------|
| **Tim** | CRUD + anggota management |
| **IKU** | CRUD dengan filter organisasi/periode/tim |
| **RK Ketua** | CRUD terikat IKU & Tim |
| **Proyek** | CRUD dengan PIC assignment |
| **RK Anggota** | CRUD terikat Proyek & Pegawai |
| **IKI Anggota** | CRUD terikat RK Anggota |
| **Task Item** | CRUD dengan status workflow |
| **Pegawai** | CRUD data pegawai |
| **Organizations** | List & create |

## Documentation

| Dokumen | Deskripsi |
|---------|-----------|
| [CLAUDE.md](./CLAUDE.md) | Panduan untuk AI assistant |
| [ARCHITECTURE.md](./ARCHITECTURE.md) | Arsitektur sistem detail |
| [PRD.md](./PRD.md) | Product Requirements Document (ringkas) |
| [PRD_SKP_ASN.md](./PRD_SKP_ASN.md) | PRD lengkap (97KB) |
| [PLAN.md](./PLAN.md) | Development plan & roadmap |

## Contributing

1. Ikuti prinsip Clean Architecture — jangan bypass layer
2. Setiap domain baru ikuti pola: Entity → Repository Interface → Use Cases → Validation → Prisma Impl → API Route → Hook → Page
3. Tulis test untuk business logic
4. Gunakan TypeScript strict mode
5. Bahasa Indonesia untuk domain/bisnis, Inggris untuk kode teknis

## License

Private — Internal Use Only
