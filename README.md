# e-Kinerja SKP - Sistem Manajemen Kinerja ASN

Sistem manajemen kinerja pegawai ASN berbasis Clean Architecture dengan Next.js 15, Prisma, dan PostgreSQL.

## 🏗️ Architecture

Aplikasi ini menggunakan **Clean Architecture** dengan pemisahan layer yang jelas:

```
src/
├── app/                    # Presentation Layer (Next.js App Router)
├── core/                   # Domain Layer (Business Logic)
│   ├── entities/          # Domain Models
│   ├── use-cases/         # Business Use Cases
│   └── repositories/      # Repository Interfaces
├── infrastructure/        # Infrastructure Layer
│   ├── database/         # Database Implementation (Prisma)
│   ├── auth/            # Authentication
│   └── storage/         # File Storage
├── presentation/         # UI Layer
│   ├── components/      # React Components
│   └── hooks/          # React Hooks
└── shared/              # Shared Utilities
```

## 🚀 Getting Started

### Prerequisites

- Node.js 22.x LTS
- Docker & Docker Compose
- npm or yarn

### Installation

1. **Clone and install dependencies**
```bash
npm install
```

2. **Start Docker services**
```bash
docker-compose up -d
```

3. **Setup environment variables**
```bash
cp .env.example .env
# Edit .env with your configuration
```

4. **Generate Prisma client and run migrations**
```bash
npm run db:generate
npm run db:migrate
```

5. **Seed database with sample data**
```bash
npm run db:seed
```

6. **Start development server**
```bash
npm run dev
```

Visit http://localhost:3000

## 📦 Tech Stack

- **Framework**: Next.js 15 (App Router)
- **Language**: TypeScript 5.x
- **Database**: PostgreSQL 16
- **ORM**: Prisma 6
- **Cache**: Redis 7
- **Auth**: NextAuth v5
- **UI**: Tailwind CSS + shadcn/ui
- **Forms**: React Hook Form + Zod
- **Testing**: Vitest

## 🗂️ Project Structure

```
├── prisma/              # Database schema and migrations
├── src/
│   ├── app/            # Next.js routes and API
│   ├── core/           # Business logic (framework-agnostic)
│   ├── infrastructure/ # External dependencies
│   ├── presentation/   # UI components
│   └── shared/         # Utilities
├── tests/              # Test suites
└── uploads/            # File uploads (local dev)
```

## 🧪 Testing

```bash
# Run tests
npm test

# Run tests with UI
npm run test:ui

# Type checking
npm run type-check
```

## 📝 Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run start` - Start production server
- `npm run db:generate` - Generate Prisma client
- `npm run db:push` - Push schema to database
- `npm run db:migrate` - Run migrations
- `npm run db:seed` - Seed database
- `npm run db:studio` - Open Prisma Studio

## 🔒 Default Credentials

After seeding, login with:
- **Email**: admin@example.com
- **Password**: Admin123!

## 📚 Documentation

See `/PRD_SKP_ASN.md` for complete product requirements.

## 🏛️ Clean Architecture Layers

### Domain Layer (`/src/core`)
Business logic yang independent dari framework. Berisi:
- **Entities**: Domain models
- **Use Cases**: Business operations
- **Repository Interfaces**: Data access contracts

### Infrastructure Layer (`/src/infrastructure`)
Implementasi teknis untuk external dependencies:
- Database (Prisma)
- Authentication (NextAuth)
- File Storage
- External APIs

### Presentation Layer (`/src/presentation`)
UI components dan hooks yang reusable.

### Application Layer (`/src/app`)
Next.js routes, API handlers, dan server actions.

## 🤝 Contributing

1. Follow Clean Architecture principles
2. Write tests for business logic
3. Use TypeScript strictly
4. Follow existing code style

## 📄 License

Private - Internal Use Only
