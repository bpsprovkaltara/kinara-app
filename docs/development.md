# Development guide

Extended local setup and debugging reference. For quick-start see
[README.md](../README.md); arsitektur: [architecture.md](./architecture.md);
operasi: [operations.md](./operations.md).

---

## Prerequisites

| Tool | Version | Notes |
|---|---|---|
| Node.js | 22 LTS | Use nvm or fnm to manage versions |
| pnpm | 10.30 | `corepack enable` or `npm i -g pnpm` |
| PostgreSQL | 16 | Wajib terpasang dan berjalan pada host lokal |

```bash
node --version    # v22.x.x
pnpm --version    # 10.30.x
psql --version    # psql (PostgreSQL) 16.x
```

---

## Setup lokal

```bash
git clone <repo-url> kinara && cd kinara

pnpm install

cp .env.example .env
# Edit: DATABASE_URL, NEXTAUTH_SECRET, NEXTAUTH_URL

pg_isready -h localhost -p 5432
createdb kinara

pnpm run db:generate
pnpm run db:migrate
pnpm run db:seed

pnpm dev                      # http://localhost:3000
```

---

Development dan test tidak memakai Docker Compose. File Compose repository dikhususkan untuk production/staging agar state dan credential lokal tidak tercampur dengan deployment.

## Instalasi PostgreSQL host-local

### macOS

```bash
brew install postgresql@16
brew services start postgresql@16
createdb kinara
```

`DATABASE_URL="postgresql://$(whoami)@localhost:5432/kinara"`

### Windows

Install PostgreSQL 16 from postgresql.org. Create database `kinara` via pgAdmin or psql.

`DATABASE_URL="postgresql://postgres:<password>@localhost:5432/kinara"`

---

## .env file

```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/kinara"
NEXTAUTH_SECRET="dev-secret-min-32-chars-change-in-prod"
NEXTAUTH_URL="http://localhost:3000"
REDIS_URL="redis://localhost:6379"
NEXT_PUBLIC_APP_URL="http://localhost:3000"
```

Generate a real secret: `openssl rand -base64 32`

---

## All npm scripts

| Script | Description |
|---|---|
| `pnpm dev` | Dev server with HMR, port 3000 |
| `pnpm build` | Production build |
| `pnpm start` | Start production server |
| `pnpm lint` | ESLint |
| `pnpm run type-check` | `tsc --noEmit` |
| `pnpm test` | Vitest (watch mode) |
| `pnpm run test:ui` | Vitest browser UI |
| `pnpm run db:generate` | Regenerate Prisma client — **required after every schema change** |
| `pnpm run db:migrate` | Create + apply migration (interactive) |
| `pnpm run db:push` | Push schema without migration file (local prototype only) |
| `pnpm run db:seed` | Seed sample data |
| `pnpm run db:studio` | Prisma Studio at port 5555 |
| `pnpm run test:setup` | Create test database |
| `pnpm run db:fix-deleted-anggota` | One-off maintenance script |

## Branching & commit

| Branch | Tujuan |
|---|---|
| `main` | Production-ready, protected — tidak pernah commit langsung |
| `feat/<desc>` | Fitur/modul domain baru |
| `fix/<short-description>` | Bug fix |
| `refactor/<short-description>` | Restrukturisasi tanpa perubahan perilaku |
| `chore/<short-description>` | Tooling, dependency, config |
| `docs/<short-description>` | Dokumentasi saja |

Branch dari `main`, hapus setelah merge. Commit: `<type>(<scope>): <subject>`
— type: `feat|fix|refactor|chore|docs|test|style|perf`; scope = domain/lapisan
(`iku`, `tim`, `auth`, `db`); subject lowercase imperatif, maks 72 karakter.

## Kontribusi & review

Checklist PR — semua wajib sebelum merge:

- `pnpm run type-check`, `pnpm lint`, `pnpm test -- --run` — nol error
- Logika bisnis baru/berubah punya test di `tests/`
- Endpoint baru mengikuti pola V2 dengan `withErrorMapping`
- Perubahan skema: output `pnpm run db:generate` di-commit + file migration
  disertakan; [architecture.md](./architecture.md) diperbarui bila pola
  arsitektural baru muncul
- Tidak ada secret/kredensial/`.env` ter-stage

PR di-review minimal 1 approval: kepatuhan Clean Architecture, kebenaran
otorisasi, edge case test yang hilang. Author yang merge dan menghapus branch.

## Konvensi kode

- Bahasa Indonesia untuk nama domain, field, teks UI; Inggris untuk identifier
  kode dan istilah teknis.
- Tabel `snake_case` (`@map`), model Prisma PascalCase; timestamp
  `createdAt/updatedAt/deletedAt` dipetakan snake_case.
- Soft delete: query selalu filter `deletedAt: null`; record domain tidak
  pernah hard-delete.
- `sortOrder` default `65535` (fractional indexing compatible).
- Import Prisma client hanya dari
  `src/infrastructure/database/prisma/client.ts`.
- Komentar/JSDoc: standar di [code-documentation.md](./code-documentation.md)
  (+ rule Cursor `.cursor/rules/code-documentation.mdc`). Header file baru
  idempoten: `pnpm run docs:annotate` / `docs:annotate:exports`.

---

## Path aliases

Defined in `tsconfig.json` and mirrored in `vitest.config.ts`:

```
@/*              → src/*
@/core/*         → src/core/*
@/infrastructure/* → src/infrastructure/*
@/presentation/* → src/presentation/*
@/shared/*       → src/shared/*
```

---

## Testing

### Run

```bash
pnpm test                              # Watch mode
pnpm test -- --run                     # Single run (CI)
pnpm test -- src/core                  # Filter by directory
pnpm test -- tests/api/tim.test.ts     # Single file
pnpm test -- --coverage                # V8 coverage report
pnpm run test:ui                       # Browser UI at localhost:51204
```

### Test database

Tests run against a dedicated `kinara_test` database, not your dev database.

```bash
pnpm run test:setup     # Creates kinara_test and runs seed
```

`.env.test`:
```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/kinara_test"
NEXTAUTH_SECRET="test-secret"
NEXTAUTH_URL="http://localhost:3000"
```

### Test file locations

```
tests/
├── setup.ts                  # Global Vitest config
├── utils/test-helpers.ts     # Test data factories
└── api/
    ├── tim.test.ts
    ├── proyek.test.ts
    └── task-item.test.ts
```

---

## Prisma workflow

Every schema change requires two commands:

```bash
# 1. Create a tracked migration (preferred)
pnpm run db:migrate
# Enter name when prompted, e.g. "add_bukti_url_to_task_items"

# 2. Regenerate the client
pnpm run db:generate
```

Quick prototype (no migration file — dev only):

```bash
pnpm run db:push
pnpm run db:generate
```

Visual data browser:

```bash
pnpm run db:studio    # http://localhost:5555
```

---

## Adding a new domain

Follow this order — each step depends on the previous:

1. Add model to `prisma/schema.prisma` → `db:migrate` + `db:generate`
2. `src/core/entities/<Entity>.ts`
3. `src/core/repositories/I<Entity>Repository.ts`
4. `src/core/use-cases/<domain>/` — Create, List, Get, Update, Delete
5. `src/shared/validations/<domain>.validation.ts`
6. `src/infrastructure/database/repositories/Prisma<Entity>Repository.ts`
7. `src/app/api/v1/<domain>/route.ts` + `[id]/route.ts` (V2 pattern with `withErrorMapping`)
8. `src/presentation/hooks/use-<domain>.ts`
9. `src/app/(dashboard)/<domain>/page.tsx`
10. `tests/api/<domain>.test.ts`

---

## Debugging

### Query logging

Temporarily in `src/infrastructure/database/prisma/client.ts`:

```typescript
const prisma = new PrismaClient({ log: ['query', 'warn', 'error'] });
```

Remove before committing.

### Session inspection

In a server component or API route:

```typescript
const session = await auth();
console.log(JSON.stringify(session?.user, null, 2));
```

### Prisma Studio

```bash
pnpm run db:studio    # Browse and edit records at localhost:5555
```

---

## Common issues

### `Environment variable not found: DATABASE_URL`

`.env` missing from root, or running from a different working directory. Verify file exists and contains `DATABASE_URL`.

### `Cannot find module '@prisma/client'` or stale types

Run `pnpm run db:generate`. Happens after pulling a branch with schema changes.

### `Unique constraint failed on fields: (...)`

A non-deleted record with the same natural key already exists. Either soft-delete it first, or check why the duplicate is being created.

### Port 3000 already in use

```bash
lsof -ti:3000 | xargs kill -9
```

### `next build` fails with type errors

Run `pnpm run type-check` to see the full error list before building. Most common cause: schema changed without regenerating the Prisma client.

### Migration drift (`P3005: The database schema is not empty`)

For local dev only:

```bash
pnpm run db:push --force-reset    # Destroys all local data — dev only
```

For production: investigate, restore backup if needed.

### Module not found with `@/...` alias

Path aliases only work inside Next.js and Vitest. For standalone `tsx` scripts, ensure the script's `tsconfig` includes the alias or use relative imports.

---

## Code quality gates

All must pass before pushing:

```bash
pnpm run type-check    # Zero TypeScript errors
pnpm lint              # Zero ESLint errors
pnpm test -- --run     # All tests pass
```
