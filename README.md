# Kinara — ASN Performance Management System

Kinara is a web application for managing civil servant (ASN) performance (SKP —
Sasaran Kinerja Pegawai) within BPS. It cascades performance plans from
organizational indicators down to each employee’s daily activities, including
periodic assignment cycles, monthly reports, supporting evidence, and
notifications.

## Features

- **Layered performance hierarchy**: IKU → Tim → RK Ketua → Proyek → Kegiatan /
  RK Anggota → Aktivitas.
- **Team management** with lead and member roles (many-to-many).
- **Multi-view activities**: table, Kanban, Gantt, and calendar.
- **Periodic assignment cycles** (weekly/monthly) with scheduled release, closure,
  and automatic scoring via cron.
- **Monthly reports** per employee, print-ready.
- **Activity evidence attachments** with submit, review, and verification flows.
- **Four-role RBAC**: Kepala (Kepala BPS), Umum (Bagian/Subbagian Umum), Pegawai, Auditor; Ketua Tim comes from team membership. Authorization is
  enforced per request via policy, not only UI hiding.
- **Dual authentication**: NextAuth session cookie for web, bearer JWT for the
  Kinara Mobile client.
- **Notifications** stored in the database for web, plus FCM push to Android.
- **External integrations**: Menara (read-only employee sync) and KIPAPP (matrix
  team and project import).
- **Audit trail** on all entities and pervasive soft delete.

## Technology

| Layer | Technology |
|---|---|
| Framework | Next.js 16.5.0 (App Router, Cache Components) + React 19.2 |
| Language | TypeScript 5.7, `strict: true` |
| Database | PostgreSQL 16 + Prisma 6.19 (UUID PK) |
| Cache | Redis 7 via `ioredis` — **actively used** through `cacheAside()` |
| Auth | NextAuth v5 beta (JWT, Credentials) + mobile bearer JWT, bcryptjs |
| Push | `firebase-admin` (FCM) |
| UI | Tailwind CSS 4 + salinan registry shadcn `@bps` (Radix UI), lucide-react, Geist |
| Data | TanStack React Query v5 |
| Charts / DnD | Recharts 3, dnd-kit |
| Forms | React Hook Form v7 + Zod 3 |
| Testing | `bun test` + lcov coverage gate, Playwright 1.61 (E2E) |
| Package manager | Bun 1.4.5 |
| Runtime | Bun 1.4.5; Node.js 24 for tooling |

### Architecture

Clean Architecture with dependencies flowing inward:
**App → Interface Adapters / Application → Core**. The `core/` layer never imports
Next.js, Prisma, or infrastructure modules; wiring ports to concrete adapters
happens only at the composition root.

New endpoints follow the Route V2 pattern — thin boundaries with a fixed order:

```text
HTTP → withErrorMapping() → auth() / isValidCronSecret()
     → parse + Zod validation → policy → composition root → use case
     → unwrap() → ok() / created() / noContent()
```

Routes must not contain repetitive try/catch, direct repository instantiation,
or business logic. Expected failures are returned as `Result` from core, not
thrown.

### Repository structure

```text
kinara/
├── prisma/
│   ├── schema.prisma          # Data contract — source of truth
│   ├── migrations/            # Migration history
│   ├── seed.ts + seeds/       # Sample data
├── src/
│   ├── core/                  # Pure domain — no external dependencies
│   │   ├── entities/          # Immutable models
│   │   ├── repositories/      # Interfaces + DTOs + filter types
│   │   ├── use-cases/         # One class per operation, returns Result
│   │   └── errors/
│   ├── application/           # composition/ (DI), policies/, services/
│   ├── interface-adapters/    # http/: api-response, map-error-to-http,
│   │                          #        with-error-mapping, telemetry, cron-auth
│   ├── infrastructure/        # database/ (Prisma), auth/, cache/, menara/,
│   │                          # notifications/, uploads/
│   ├── app/                   # App Router: (auth)/, (dashboard)/, api/v1/
│   ├── presentation/          # components/ + React Query hooks
│   ├── shared/                # validations/ (Zod), lib/, utils/, constants/
│   ├── shared-kernel/         # result.ts — Result, ok, err, isOk, isErr
│   └── types/                 # Type augmentation (next-auth.d.ts)
├── tests/                     # unit/, api/, integration/, e2e/, fixtures/, mocks/
├── docs/                      # Extended docs + decisions/ (ADRs)
├── scripts/                   # Utility and maintenance scripts
├── docker-compose.yml         # PostgreSQL 16 + Redis 7 — production/staging only
└── Dockerfile                 # Multi-stage production image (Bun 1.4.5 Alpine)
```

Path aliases: `@/*` → `src/*`, plus `@/core/*`, `@/infrastructure/*`,
`@/presentation/*`, `@/shared/*`.

### API

Base path `/api/v1/`. Success response:

```json
{ "success": true, "data": [] }
```

Error response:

```json
{ "error": "Validation failed", "code": "VALIDATION_ERROR", "details": [] }
```

| `AppError.code` | HTTP |
|---|---|
| `VALIDATION_ERROR` | 400 |
| `AUTHORIZATION_ERROR` | 403 |
| `NOT_FOUND` | 404 |
| `CONFLICT` | 409 |
| `APPLICATION_ERROR` and non-`AppError` | 500 |

Full endpoint list: [docs/api.md](./docs/api.md).

## Quick start

### Prerequisites

- Node.js 24 for Playwright tooling and Bun 1.4.5.
- PostgreSQL 16 on the host (development **and** testing).
- Redis 7 (optional in dev — without `REDIS_URL` the app still runs via a
  `BYPASS` path).

> `docker-compose.yml` is **only** for production/staging (profile `production`).
> Do not use it for development or testing.

```bash
# 1. Install dependencies
bun install

# 2. Copy environment and fill in values
cp .env.example .env

# 3. Ensure PostgreSQL 16 is running, then create the database
pg_isready -h localhost -p 5432
createdb kinara

# 4. Prepare schema and sample data
bun run db:generate
bun run db:migrate
bun run db:seed

# 5. Start the dev server
bun run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Seed accounts

| Peran | Email | Password |
|---|---|---|
| KEPALA (admin) | `admin@kinara.dev` | `admin123` |
| Ketua tim ke-N | `ketua<N>@kinara.dev` | `ketua<N>` |
| Anggota ke-N | `anggota<N>@kinara.dev` | `anggota<N>` |
| Akun uji per role | `<role>@test.local` (mis. `kepala@test.local`) | `Test1234!` |

Test accounts and access are listed in [docs/testing.md](docs/testing.md#test-accounts).

Seed data also fills BPS Kalimantan Utara work units, Kaltara regions, KIPAPP
positions, job categories, periods, and the chain IKU → RK Ketua → Proyek →
Kegiatan/RK Anggota → Aktivitas.

### Environment variables

Copy `.env.example` → `.env`. For tests, `.env.test.example` → `.env.test`.

| Variabel | Wajib | Keterangan |
|---|---|---|
| `DATABASE_URL` | ya | Koneksi PostgreSQL |
| `AUTH_SECRET` / `NEXTAUTH_SECRET` | ya | Kunci penandatangan JWT, minimal 32 byte. Kedua variabel harus bernilai sama |
| `AUTH_URL` / `NEXTAUTH_URL` | ya | URL kanonis aplikasi, mis. `http://localhost:3000` |
| `NEXT_PUBLIC_APP_URL` | tidak | URL publik untuk sisi klien |
| `REDIS_URL` | tidak | Koneksi Redis. Tanpa ini cache di-bypass, aplikasi tetap berfungsi |
| `UPLOAD_DIR` | ya | Direktori berkas unggahan. Di produksi wajib menunjuk persistent mount |
| `UPLOAD_QUOTA_BYTES` | tidak | Kuota unggahan per pegawai |
| `CRON_SECRET` | ya | Nilai header `x-cron-secret`. Kosong berarti seluruh route cron menolak (fail-closed) |
| `MENARA_BASE_URL` / `MENARA_API_KEY` | tidak | Integrasi Menara |
| `MENARA_READ_ONLY` | tidak | Aktif hanya bila nilainya persis `"true"` |
| `FIREBASE_SERVICE_ACCOUNT` | tidak | Service account FCM (base64). Tanpa ini push memakai fallback no-op |
| `NEW_REMINDER_BASE_URL` / `NEW_REMINDER_API_KEY` / `NEW_REMINDER_WEBHOOK_SECRET` | tidak | WhatsApp lewat new-reminder. Mati bila salah satu kosong |
| `PUSH_TEST_ENABLED` / `PUSH_TEST_PEGAWAI_ID` | tidak | Pengaman skrip uji push |
| `API_PROFILE` | tidak | Profil telemetry API |

Backend secrets (`MENARA_API_KEY`, `FIREBASE_SERVICE_ACCOUNT`, `CRON_SECRET`,
`NEW_REMINDER_API_KEY`, `NEW_REMINDER_WEBHOOK_SECRET`)
must **not** use the `NEXT_PUBLIC_` prefix.

### Commands

| Perintah | Kegunaan |
|---|---|
| `bun run dev` | Dev server pada port 3000 |
| `bun run build` / `bun run start` | Build dan jalankan versi produksi |
| `bun run lint` | ESLint pada `src` |
| `bun run typecheck` | `tsc --noEmit` |
| `bun run test` | `bun test` — unit + integrasi (butuh PostgreSQL) |
| `bun run test:unit` | `bun test` tanpa database |
| `bun run test:watch` | Mode watch (unit) |
| `bun run test:coverage` | Coverage lcov Bun; baseline global dan gate server 80% ([testing](docs/testing.md)) |
| `bun run test:setup` | Siapkan `.env.test`, dependency, dan Prisma client |
| `bun run test:e2e` | Playwright headless: login, matriks role, alur Menara ([testing](docs/testing.md#end-to-end-tests)) |
| `bun run test:e2e:menara` | Playwright, alur pegawai Menara saja |
| `bun run db:generate` | Regenerasi Prisma client — **wajib setelah tiap ubah skema** |
| `bun run db:migrate` | `prisma migrate dev` |
| `bun run db:migrate:deploy` | `prisma migrate deploy` (CI/produksi) |
| `bun run db:push` | Push skema tanpa berkas migrasi (dev saja) |
| `bun run db:seed` | Isi data contoh |
| `bun run db:studio` | Prisma Studio pada port 5555 |
| `bun run db:reset` | **DESTRUKTIF** — reset seluruh database |
| `bun run push:test` | Kirim push uji (butuh `PUSH_TEST_ENABLED=true`) |
| `bun run docs:annotate` | Anotasi dokumentasi kode |

### Testing

```bash
bun run test:setup          # sekali: .env.test, dependency, Prisma client
bun run test:unit           # cepat, tanpa DB
bun run test                # unit + integrasi
bun run test:coverage       # baseline global dan gate server 80%
```

Integration tests **must** use a per-worktree test DB `kinara_<slug>_test`
created automatically from `TEST_DATABASE_URL` — see [docs/testing.md](docs/testing.md).

| Perubahan | Verifikasi minimum |
|---|---|
| Dokumentasi saja | `git diff --check` + cek path/perintah |
| Core / use case / policy | `bun run test:unit -- tests/unit/<area>/<test>.test.ts` |
| Route / auth / cron | Unit boundary terkait + uji API relevan |
| Repository / skema / integrasi | `bun run test:setup`, lalu uji integrasi terarah |
| Menara | Unit service/repository/contract; `bun run test:e2e:menara` bila alur UI berubah |
| Upload / mobile / notifikasi | Unit security/service + integrasi; tanpa mengirim push nyata |
| Perubahan luas | `bun run typecheck`, `bun run lint`, `bun run test`, `bun run test:coverage` |

Start with the narrowest tests, then expand based on risk. New behavior needs
positive **and** negative paths.

CI (`.github/workflows/ci.yml`) runs Gitleaks, `bun install --frozen-lockfile`,
Prisma generate, typecheck, lint, migration deploy on the CI database, and
`bun run test:coverage`; the Playwright lane uses Node 24. `bun.lock` is the
package lockfile used by CI.

Extended local setup: [docs/development.md](./docs/development.md).

## Deployment

Production images are built from `Dockerfile` and deployed through Coolify.
`UPLOAD_DIR` must point to a persistent mount. Full procedure and rollback:
[docs/deployment.md](./docs/deployment.md) and
[docs/deployment-coolify.md](./docs/deployment-coolify.md).

## Contributing

Branching, commit conventions, and PR workflow: [docs/development.md](./docs/development.md).

- Conventional Commits in Indonesian.
- Bug fixes start from a reproducible failing test in `tests/`.
- Change only the files and lines required; unrelated refactors are reported
  separately.
- Schema changes require a reviewed migration and `bun run db:generate`.
- Code comments and JSDoc in Indonesian; technical identifiers in English.
- Update `README.md` when commands or setup change, and `docs/architecture.md`
  when cross-layer patterns change.

## Security

- Never commit secrets — Gitleaks runs on every push and PR.
- Cron endpoints are fail-closed via `isValidCronSecret()`; middleware alone is
  not enough.
- Uploads only via `POST /api/v1/upload` and only served via
  `/api/v1/uploads/[...path]`. Client-supplied names, extensions, and MIME types
  are not trusted: allowlist, 10 MiB cap, and file signature verification apply.
- Stored paths are opaque, confined under `UPLOAD_DIR`, bound to `pegawaiId`,
  quota-limited, and recorded as `StagedUpload`. Claims are single-use.
- Bearer token always wins over cookie; an invalid bearer must **not** fall back
  to cookie.
- Passwords are bcrypt-hashed. Authorization is checked per request via policy.

Report vulnerabilities to the project maintainers (BPS Provinsi Kalimantan Utara).

## Documentation

| File | Contents |
|---|---|
| [CLAUDE.md](./CLAUDE.md) / [AGENTS.md](./AGENTS.md) | Architecture conventions, invariants, Definition of Done |
| [docs/architecture.md](./docs/architecture.md) | System design, C4 diagrams, data flows, decisions |
| [docs/api.md](./docs/api.md) | All endpoints with schemas and examples |
| [docs/database.md](./docs/database.md) | ERD, table descriptions, indexing strategy |
| [docs/development.md](./docs/development.md) | Extended setup, debugging, common issues |
| [docs/deployment.md](./docs/deployment.md) | Environments, deploy and rollback procedures |
| [docs/deployment-coolify.md](./docs/deployment-coolify.md) | Coolify-specific deployment |
| [docs/runbook.md](./docs/runbook.md) | Incident playbooks, monitoring, escalation |
| [docs/code-documentation.md](./docs/code-documentation.md) | In-code documentation standards |
| [docs/testing.md](./docs/testing.md) | Test commands, accounts, scenarios |
| [docs/pwa.md](./docs/pwa.md) | Mobile PWA under `/m`: screens, manifest, service worker, install |
| [docs/decisions/](./docs/decisions/) | ADRs — architecture decisions |
| [docs/design/](./docs/design/) | Design reference |
| [CHANGELOG.md](./CHANGELOG.md) | Release history |

Code knowledge graph (when generated): `graphify-out/GRAPH_REPORT.md`.

## Status

Private — internal use by BPS Provinsi Kalimantan Utara. No public license is
granted.