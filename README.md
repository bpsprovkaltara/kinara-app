<<<<<<< /Users/fachri/Development/Projects/cakep/README.md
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
=======
# e-Kinerja SKP - Sistem Manajemen Kinerja ASN

**Sistem manajemen kinerja pegawai ASN** berbasis Clean Architecture dengan Next.js 15, Prisma, dan PostgreSQL.

Platform untuk mengelola Indikator Kinerja Utama (IKU), Rencana Kinerja (RK), dan Indikator Kinerja Individu (IKI) pegawai ASN dengan hirarki tim dan proyek yang terstruktur.

## 🎯 Fitur Utama

- **Manajemen Organisasi**: Struktur organisasi, unit kerja, dan pegawai
- **Periode Kinerja**: Manajemen periode penilaian (tahunan/bulanan)
- **Tim & Anggota**: Pembentukan tim dengan ketua dan anggota
- **IKU (Indikator Kinerja Utama)**: Target kinerja organisasi per periode
- **RK Ketua**: Rencana kinerja ketua tim berdasarkan IKU
- **Proyek**: Manajemen proyek dengan PIC (Penanggung Jawab)
- **RK Anggota**: Rencana kinerja anggota tim per proyek
- **IKI Anggota**: Indikator kinerja individu dengan bobot
- **Task Items**: Item pekerjaan dengan status tracking
- **Autentikasi**: NextAuth v5 dengan role-based access control
- **Audit Trail**: Pencatatan aktivitas pengguna

## 🚀 Quick Start

### Prerequisites

- Node.js 22.x LTS
- Docker & Docker Compose
- PostgreSQL 16 (via Docker)
- npm atau yarn
>>>>>>> /Users/fachri/.windsurf/worktrees/cakep/cakep-c730ebec/README.md

### Setup Lokal

```bash
<<<<<<< /Users/fachri/Development/Projects/cakep/README.md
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
=======
# 1. Clone repository
git clone <repo-url>
cd cakep-ekinerja-skp

# 2. Install dependencies
npm install

# 3. Setup environment
cp .env.example .env
# Edit .env dengan konfigurasi lokal Anda

# 4. Start Docker services
docker-compose up -d

# 5. Setup database
npm run db:generate
npm run db:migrate
>>>>>>> /Users/fachri/.windsurf/worktrees/cakep/cakep-c730ebec/README.md
npm run db:seed

# 6. Start development server
npm run dev
```

<<<<<<< /Users/fachri/Development/Projects/cakep/README.md
Buka http://localhost:3000
=======
Akses aplikasi di **http://localhost:3000**

### Default Login Credentials

Setelah seed database:
- **Admin (PPK)**: admin@example.com / Admin123!
- **Ketua Tim**: ketua@example.com / Test123!
- **Anggota Tim**: pegawai@example.com / Test123!
>>>>>>> /Users/fachri/.windsurf/worktrees/cakep/cakep-c730ebec/README.md

### Default Login

<<<<<<< /Users/fachri/Development/Projects/cakep/README.md
| Role | Email | Password |
|------|-------|----------|
| Admin (PPK) | admin@example.com | Admin123! |
| Ketua Tim | ketua@example.com | Test123! |
| Anggota Tim | pegawai@example.com | Test123! |
=======
| Komponen | Teknologi |
|----------|-----------|
| **Framework** | Next.js 15 (App Router) |
| **Language** | TypeScript 5.x (strict mode) |
| **Database** | PostgreSQL 16 |
| **ORM** | Prisma 6 |
| **Cache** | Redis 7 |
| **Authentication** | NextAuth v5 (JWT) |
| **UI Framework** | React 19 |
| **Styling** | Tailwind CSS 3 + shadcn/ui |
| **Forms** | React Hook Form + Zod |
| **Data Fetching** | TanStack React Query v5 |
| **Tables** | TanStack React Table v8 |
| **Testing** | Vitest 2 |
| **Charts** | Recharts 3 |

## 🏗️ Arsitektur

Aplikasi menggunakan **Clean Architecture** dengan pemisahan layer yang ketat:

```
src/
├── app/                    # Next.js 15 App Router
│   ├── api/v1/            # REST API endpoints
│   ├── (dashboard)/       # Protected routes
│   └── layout.tsx         # Root layout
├── core/                   # Domain Layer (framework-agnostic)
│   ├── entities/          # Domain models
│   ├── repositories/      # Repository interfaces
│   └── use-cases/         # Business operations
├── infrastructure/         # Infrastructure Layer
│   ├── database/          # Prisma repositories
│   ├── auth/              # NextAuth configuration
│   └── storage/           # File storage
├── presentation/          # UI Layer
│   ├── components/        # React components
│   └── hooks/             # React hooks
└── shared/                # Shared utilities
    ├── validations/       # Zod schemas
    ├── utils/             # Helper functions
    ├── lib/               # Libraries
    └── constants/         # Constants
```

### Dependency Flow
```
App Layer → Infrastructure Layer → Core Layer
```

## 📚 Dokumentasi

- **[CLAUDE.md](./CLAUDE.md)** - Development guide untuk developers
- **[ARCHITECTURE.md](./ARCHITECTURE.md)** - Detailed system architecture
- **[PRD.md](./PRD.md)** - Product requirements & specifications
- **[PLAN.md](./PLAN.md)** - Development roadmap & milestones
>>>>>>> /Users/fachri/.windsurf/worktrees/cakep/cakep-c730ebec/README.md

## Project Structure

```
<<<<<<< /Users/fachri/Development/Projects/cakep/README.md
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
=======
.
├── prisma/                # Database schema & migrations
│   ├── schema.prisma      # Prisma schema
│   ├── migrations/        # Migration files
│   └── seed.ts            # Seed script
├── src/                   # Source code
├── tests/                 # Test suites
├── public/                # Static assets
├── uploads/               # File uploads (dev only)
├── package.json           # Dependencies
├── tsconfig.json          # TypeScript config
├── next.config.ts         # Next.js config
├── tailwind.config.ts     # Tailwind config
└── vitest.config.ts       # Vitest config
```

## 🧪 Testing

```bash
# Run all tests
npm test

# Run tests in watch mode
npm test -- --watch

# Run tests with UI
npm run test:ui

# Run tests for specific directory
npm test -- src/core

# Type checking
npm run type-check
```

## 📝 Available Scripts

```bash
# Development
npm run dev              # Start dev server (port 3000)
npm run build            # Production build
npm run start            # Start production server
npm run lint             # ESLint check
npm run type-check       # TypeScript type checking

# Database
npm run db:generate      # Generate Prisma client
npm run db:migrate       # Run migrations
npm run db:push          # Push schema without migration
npm run db:seed          # Seed database
npm run db:studio        # Prisma Studio (port 5555)

# Testing
npm test                 # Run tests
npm run test:ui          # Tests with UI
```

## 🔐 Authorization & Roles

| Role | Deskripsi | Akses |
|------|-----------|-------|
| **PPK** | Pejabat Penilai Kinerja | CRUD semua resource |
| **ADMIN_HR** | Admin Kepegawaian | Manage pegawai & periode |
| **ATASAN** | Atasan/Penilai | Review & approve RK |
| **PEGAWAI** | Pegawai | CRUD milik sendiri |
| **AUDITOR** | Auditor/Viewer | Read-only access |

## � Performance Management Hierarchy

```
IKU (Indikator Kinerja Utama)
 └── RKKetua (Rencana Kinerja Ketua Tim)
      └── Proyek (Project dengan PIC)
           └── RKAnggota (Rencana Kinerja Anggota)
                └── IKIAnggota (Indikator Kinerja Individu)
                     └── TaskItem (Item Pekerjaan)
```

## 🌐 API Endpoints

Base URL: `/api/v1/`

### Tim (Teams)
```
GET    /tim                    # List teams
POST   /tim                    # Create team
GET    /tim/[id]               # Get detail
PATCH  /tim/[id]               # Update
DELETE /tim/[id]               # Delete
GET    /tim/[id]/anggota       # List members
POST   /tim/[id]/anggota       # Add member
DELETE /tim/[id]/anggota/[aid] # Remove member
```

### IKU, RKKetua, Proyek, RKAnggota, IKIAnggota, TaskItem
```
GET    /<resource>             # List
POST   /<resource>             # Create
GET    /<resource>/[id]        # Get detail
PATCH  /<resource>/[id]        # Update
DELETE /<resource>/[id]        # Delete
```

Lihat [CLAUDE.md](./CLAUDE.md) untuk dokumentasi API lengkap.

## 🔧 Environment Variables

```bash
# Database
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/ekinerja_skp"

# NextAuth
NEXTAUTH_SECRET="generate-with: openssl rand -base64 32"
NEXTAUTH_URL="http://localhost:3000"

# Application
NODE_ENV="development"
UPLOAD_DIR="./uploads"
```

Lihat `.env.example` untuk referensi lengkap.

## 🚀 Deployment

### Production Build
```bash
npm run build
npm run start
```

### Docker Deployment
```bash
docker-compose -f docker-compose.yml up -d
```
>>>>>>> /Users/fachri/.windsurf/worktrees/cakep/cakep-c730ebec/README.md

## Contributing

<<<<<<< /Users/fachri/Development/Projects/cakep/README.md
1. Ikuti prinsip Clean Architecture — jangan bypass layer
2. Setiap domain baru ikuti pola: Entity → Repository Interface → Use Cases → Validation → Prisma Impl → API Route → Hook → Page
3. Tulis test untuk business logic
4. Gunakan TypeScript strict mode
5. Bahasa Indonesia untuk domain/bisnis, Inggris untuk kode teknis
=======
1. Follow Clean Architecture principles
2. Write tests untuk business logic
3. Gunakan TypeScript strict mode
4. Follow existing code style
5. Update dokumentasi jika ada perubahan

## 📋 Development Workflow

1. Buat branch baru: `git checkout -b feature/nama-fitur`
2. Implement feature dengan tests
3. Run `npm run type-check` dan `npm test`
4. Commit dengan pesan deskriptif
5. Push dan buat Pull Request

## 🐛 Troubleshooting

| Masalah | Solusi |
|---------|--------|
| Prisma client out of sync | `npm run db:generate` |
| Type errors setelah schema change | `npm run db:generate && npm run type-check` |
| Auth session tidak bekerja | Check `NEXTAUTH_SECRET` dan `NEXTAUTH_URL` di `.env` |
| Port 3000 sudah digunakan | `lsof -ti:3000 \| xargs kill -9` |
| Database connection error | Pastikan Docker running: `docker-compose up -d` |
>>>>>>> /Users/fachri/.windsurf/worktrees/cakep/cakep-c730ebec/README.md

## License

<<<<<<< /Users/fachri/Development/Projects/cakep/README.md
Private — Internal Use Only
=======
Private - Internal Use Only

## 📞 Support

Untuk pertanyaan atau issues, hubungi tim development.
>>>>>>> /Users/fachri/.windsurf/worktrees/cakep/cakep-c730ebec/README.md
