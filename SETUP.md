# Setup Guide - e-Kinerja SKP

Panduan lengkap untuk setup dan menjalankan aplikasi e-Kinerja SKP.

## 🏗️ Architecture Overview

Aplikasi ini dibangun menggunakan **Clean Architecture** dengan struktur:

```
src/
├── core/                    # Domain Layer (Business Logic)
│   ├── entities/           # Domain Models
│   ├── use-cases/          # Business Use Cases
│   └── repositories/       # Repository Interfaces
│
├── infrastructure/         # Infrastructure Layer
│   ├── database/          # Prisma & Database
│   │   ├── prisma/        # Prisma Client
│   │   └── repositories/  # Repository Implementations
│   └── auth/              # Authentication
│
├── presentation/          # UI Layer (akan diisi Phase 2)
│   └── components/
│
├── shared/                # Shared Utilities
│   ├── utils/
│   └── validations/
│
└── app/                   # Next.js App Router
    ├── (auth)/
    ├── (dashboard)/
    └── api/
```

## 📋 Prerequisites

Pastikan Anda sudah menginstall:

- **Node.js 22.x LTS** atau lebih baru
- **Docker & Docker Compose** (untuk PostgreSQL & Redis)
- **npm** atau **yarn**

## 🚀 Installation Steps

### 1. Install Dependencies

```bash
npm install
```

### 2. Start Docker Services

Jalankan PostgreSQL dan Redis menggunakan Docker Compose:

```bash
docker-compose up -d
```

Cek status container:

```bash
docker-compose ps
```

Anda harus melihat:
- `ekinerja_postgres` running on port 5432
- `ekinerja_redis` running on port 6379

### 3. Environment Variables

File `.env` sudah dibuat dengan konfigurasi default. Jika perlu, edit file `.env`:

```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/ekinerja_skp?schema=public"
NEXTAUTH_SECRET="your-secret-key-change-this-in-production"
NEXTAUTH_URL="http://localhost:3000"
NODE_ENV="development"
```

**PENTING**: Untuk production, generate secret baru:

```bash
openssl rand -base64 32
```

### 4. Generate Prisma Client

```bash
npm run db:generate
```

### 5. Run Database Migrations

```bash
npm run db:migrate
```

Ketik nama migrasi, misalnya: `init`

### 6. Seed Database

Isi database dengan data sample:

```bash
npm run db:seed
```

Seed script akan membuat:
- ✅ Admin user: `admin@example.com` / `Admin123!`
- ✅ Pegawai test: `pegawai@example.com` / `Test123!`
- ✅ Organisasi: "Dinas Pendidikan Kota Jakarta"
- ✅ Unit Kerja sample
- ✅ Periode Kinerja 2026
- ✅ Rencana Kinerja & IKI sample

### 7. Start Development Server

```bash
npm run dev
```

Aplikasi akan berjalan di: **http://localhost:3000**

## 🎯 Testing the Application

### 1. Login

Buka browser ke http://localhost:3000

Akan redirect otomatis ke `/login`.

**Login credentials:**
- **Admin**: `admin@example.com` / `Admin123!`
- **Pegawai**: `pegawai@example.com` / `Test123!`

### 2. Dashboard

Setelah login, Anda akan melihat dashboard dengan menu:
- 🏢 Organisasi (aktif)
- 👥 Pegawai (coming soon)
- 📊 Periode Kinerja (coming soon)
- 🎯 Rencana Kinerja (coming soon)

### 3. Test API

Gunakan curl atau Postman untuk test API:

**Get Organizations:**
```bash
curl -X GET http://localhost:3000/api/v1/organizations \
  -H "Cookie: next-auth.session-token=YOUR_SESSION_TOKEN"
```

**Create Organization:**
```bash
curl -X POST http://localhost:3000/api/v1/organizations \
  -H "Content-Type: application/json" \
  -H "Cookie: next-auth.session-token=YOUR_SESSION_TOKEN" \
  -d '{
    "name": "Dinas Kesehatan",
    "slug": "dinas-kesehatan",
    "address": "Jl. Kesehatan No. 1"
  }'
```

## 🗄️ Database Management

### Prisma Studio

Buka Prisma Studio untuk GUI database:

```bash
npm run db:studio
```

Akses di: http://localhost:5555

### Manual Database Access

Connect ke PostgreSQL:

```bash
docker exec -it ekinerja_postgres psql -U postgres -d ekinerja_skp
```

### Reset Database

Jika perlu reset database:

```bash
npm run db:push -- --force-reset
npm run db:seed
```

## 🏗️ Project Structure Explained

### Domain Layer (`src/core/`)

**Entities** - Domain models dengan business logic:
- `Organization.ts` - Model organisasi dengan validasi
- `User.ts` - Model user dengan authentication logic
- `PeriodeKinerja.ts` - Model periode dengan state management

**Use Cases** - Business operations:
- `CreateOrganization.ts` - Logic untuk create organization
- `ListOrganizations.ts` - Logic untuk list dengan filter
- dll

**Repositories** - Interfaces untuk data access:
- `IOrganizationRepository.ts` - Contract untuk organization data
- `IUserRepository.ts` - Contract untuk user data

### Infrastructure Layer (`src/infrastructure/`)

**Database** - Prisma implementation:
- `prisma/client.ts` - Singleton Prisma client
- `repositories/PrismaOrganizationRepository.ts` - Implementation IOrganizationRepository

**Auth** - NextAuth v5:
- `auth.config.ts` - Auth configuration
- `auth.ts` - Auth instance
- `middleware.ts` - Route protection

### Application Layer (`src/app/`)

**API Routes** - RESTful endpoints:
- `/api/v1/organizations` - Organization CRUD
- `/api/auth/[...nextauth]` - NextAuth endpoints

**Pages** - UI routes:
- `(auth)/login` - Login page
- `(dashboard)/dashboard` - Main dashboard

### Shared Layer (`src/shared/`)

**Utils** - Helper functions:
- `cn.ts` - Tailwind class merger
- `password.ts` - Password hashing

**Validations** - Zod schemas:
- `organization.validation.ts` - Organization schemas
- `auth.validation.ts` - Auth schemas

## 📦 Available Scripts

| Script | Description |
|--------|-------------|
| `npm run dev` | Start development server |
| `npm run build` | Build for production |
| `npm run start` | Start production server |
| `npm run lint` | Run ESLint |
| `npm run db:generate` | Generate Prisma client |
| `npm run db:push` | Push schema to database |
| `npm run db:migrate` | Run migrations |
| `npm run db:seed` | Seed database |
| `npm run db:studio` | Open Prisma Studio |
| `npm run test` | Run Vitest tests |
| `npm run type-check` | TypeScript type checking |

## 🧪 Testing

Tests akan ditambahkan di Phase 2. Struktur test sudah disiapkan:

```
tests/
├── unit/          # Unit tests for use cases
├── integration/   # Integration tests for repositories
└── e2e/           # E2E tests for API
```

## 🔒 Authentication Flow

1. User access protected route `/dashboard`
2. Middleware checks session
3. No session → redirect to `/login`
4. User submit credentials
5. NextAuth validates via Credentials provider
6. Password verified with bcrypt
7. Session created with JWT
8. User redirected to `/dashboard`

## 📝 Next Steps (Phase 2)

Sprint 4-6 akan implement:
- ✅ RK Anggota & IKI Anggota
- ✅ Item Pekerjaan dengan multiple views
- ✅ Capaian & Pelaporan
- ✅ Status workflow & assignment

## 🐛 Troubleshooting

### Port 5432 already in use

Jika PostgreSQL sudah running:

```bash
# Stop existing PostgreSQL
sudo systemctl stop postgresql  # Linux
brew services stop postgresql  # macOS

# Or change port in docker-compose.yml
ports:
  - "5433:5432"  # Use port 5433 instead
```

### Cannot connect to database

Check Docker:

```bash
docker-compose ps
docker-compose logs postgres
```

### Prisma Client errors

Regenerate client:

```bash
npm run db:generate
```

### Authentication not working

1. Check NEXTAUTH_SECRET is set
2. Clear browser cookies
3. Restart dev server

## 📚 Resources

- **Next.js 15**: https://nextjs.org/docs
- **Prisma 6**: https://www.prisma.io/docs
- **NextAuth v5**: https://authjs.dev
- **Clean Architecture**: https://blog.cleancoder.com/uncle-bob/2012/08/13/the-clean-architecture.html

## 🤝 Contributing

1. Follow Clean Architecture principles
2. Write domain logic in `src/core/`
3. Implement infrastructure in `src/infrastructure/`
4. Keep presentation layer thin
5. Write tests for business logic
6. Use TypeScript strictly

## 📄 License

Private - Internal Use Only
