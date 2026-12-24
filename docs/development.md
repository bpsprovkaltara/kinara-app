# Development guide

Extended local setup and debugging reference. For quick start, environment variables, commands, and testing overview see [README.md](../README.md). This file adds prerequisites detail, scripts, workflows, and troubleshooting.

---

## Prerequisites

| Tool | Version | Notes |
|---|---|---|
| Node.js | 24 | See `.node-version`; required by Playwright |
| Bun | 1.4.5 | Use the version in `package.json` |
| PostgreSQL | 16 | Must be installed and running on the local host |

```bash
node --version    # v24.x.x
bun --version     # 1.4.5
psql --version    # psql (PostgreSQL) 16.x
```

---

## Local setup

```bash
git clone <repo-url> kinara && cd kinara

bun install

cp .env.example .env
# Edit: DATABASE_URL, NEXTAUTH_SECRET, NEXTAUTH_URL

pg_isready -h localhost -p 5432
createdb kinara

bun run db:generate
bun run db:migrate
bun run db:seed

bun run dev                      # http://localhost:3000
```

---

Development and tests do not use Docker Compose. The repository Compose file is for production/staging only so local state and credentials are not mixed with deployment.

## Host-local PostgreSQL installation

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

## Environment

```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/kinara"
NEXTAUTH_SECRET="dev-secret-min-32-chars-change-in-prod"
NEXTAUTH_URL="http://localhost:3000"
REDIS_URL="redis://localhost:6379"
NEXT_PUBLIC_APP_URL="http://localhost:3000"
```

Generate a real secret: `openssl rand -base64 32`

---

## Scripts

| Script | Description |
|---|---|
| `bun run dev` | Dev server using Turbopack with HMR, port 3000 (the production build still uses Webpack) |
| `bun run build` | Production build |
| `bun run start` | Start production server |
| `bun run check` | Lint + typecheck + unit + component tests |
| `bun run lint` | ESLint |
| `bun run typecheck` | `tsc --noEmit` |
| `bun run test` | Unit, component, and integration lanes on `bun test` (single run) |
| `bun run test:component` | Happy-DOM component tests (`tests/component`) |
| `bun run extension:package` | Bundle and zip `extension/` for Chrome Web Store (`Unlisted`) |
| `bun run db:generate` | Regenerate Prisma client — **required after every schema change** |
| `bun run db:migrate` | Create + apply migration (interactive) |
| `bun run db:push` | Push schema without migration file (local prototype only) |
| `bun run db:seed` | Seed sample data |
| `bun run db:studio` | Prisma Studio at port 5555 |
| `bun run test:setup` | Create test database |
| `bun run db:fix-deleted-anggota` | One-off maintenance script |

---

## Path aliases

Defined in `tsconfig.json` and mirrored by Bun's `tsconfig` support:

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
bun run test                              # Unit then integration lane
bun test --isolate tests/unit/core        # Filter by directory
bun test --isolate tests/unit/health/health-route.test.ts  # Single file
bun run test:coverage                # lcov coverage and per-group gate
```

### Test database

Tests run against a dedicated `kinara_test` database, not your dev database.

```bash
bun run test:setup     # Prepares the isolated test setup; see testing.md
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
├── bun-preload.ts            # Test env, vi shim, next/server stub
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
bun run db:migrate
# Enter name when prompted, e.g. "add_bukti_url_to_task_items"

# 2. Regenerate the client
bun run db:generate
```

Quick prototype (no migration file — dev only):

```bash
bun run db:push
bun run db:generate
```

Visual data browser:

```bash
bun run db:studio    # http://localhost:5555
```

---

## Adding a feature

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

Inspect authentication behavior in tests using synthetic accounts. Do not log session contents, credentials, or personal data.

### Prisma Studio

```bash
bun run db:studio    # Browse and edit records at localhost:5555
```

---

## Common issues

### `Environment variable not found: DATABASE_URL`

`.env` missing from root, or running from a different working directory. Verify file exists and contains `DATABASE_URL`.

### `Cannot find module '@prisma/client'` or stale types

Run `bun run db:generate`. Happens after pulling a branch with schema changes.

### `Unique constraint failed on fields: (...)`

A non-deleted record with the same natural key already exists. Either soft-delete it first, or check why the duplicate is being created.

### Port 3000 already in use

Identify the process holding the port with `lsof -i :3000`, then stop it only if it belongs to your development session.

### `next build` fails with type errors

Run `bun run typecheck` to see the full error list before building. Most common cause: schema changed without regenerating the Prisma client.

### Migration drift (`P3005: The database schema is not empty`)

Investigate the migration history and target database. Resetting or pushing a database requires explicit operator authorization; for production, investigate and restore a backup if needed.

### Module not found with `@/...` alias

Path aliases only work inside Next.js and Bun. For standalone `tsx` scripts, ensure the script's `tsconfig` includes the alias or use relative imports.

---

## Parallel git worktrees with Bun

When working on an isolated feature branch alongside another dirty checkout:

```bash
git worktree add -b feat/<name> .claude/worktrees/<name> origin/main
cd .claude/worktrees/<name>
bun install --frozen-lockfile && bun run db:generate
```

- For short-lived sibling worktrees (e.g. parallel ticket branches), symlink `node_modules` from the integration worktree instead of running repeated offline installs.
- Always point subagents/explorers at the target worktree path (or `git show origin/main:...`) rather than a main checkout sitting on another branch.

---

## Code quality gates

All must pass before pushing:

```bash
bun run typecheck    # Zero TypeScript errors
bun run lint              # Zero ESLint errors
bun run test     # All tests pass
```
