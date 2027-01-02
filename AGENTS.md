# Agent guide — Kinara

## Project identity

Kinara manages employee performance, assignments, reporting and integrations with Menara and KIPAPP. Its hierarchy includes performance periods, IKU, teams, projects, activities and evidence. It uses Next.js, React, Prisma/PostgreSQL, Redis and Bun.

## Stack

See [architecture](docs/architecture.md) and package manifests for versions and dependency boundaries.

## Commands

Run from the repository root; `package.json` and [testing](docs/testing.md) are authoritative. Core daily commands:

```bash
bun install --frozen-lockfile
bun run check              # lint + typecheck + test:unit + test:component
bun run test:integration   # isolated kinara_*_test DB
bun run test:coverage      # unit + component + integration + coverage gate
bun run test:e2e           # Playwright headless via scripts/browser-slot.sh
bun run extension:package  # build extension/dist/kinara-kipapp-bridge-v*.zip
bun run db:generate && bun run db:migrate
```

Use the single `bun.lock`; do not create alternative lockfiles. Compose is for staging/production, not development or tests. Never run database resets, `db:push` or mutation queries against an unverified database without explicit authorization.

## Source of truth

Follow user instructions and scoped repo rules, then executable source/configuration, schema and migrations, tests, and documentation/ADRs. The working tree may include others' work; preserve it. Never invent commands, paths or behavior.

## Structure / Layers

See [architecture](docs/architecture.md). Dependencies flow inward: app → interface adapters/application → core. Core must not import Next.js, Prisma or infrastructure. Entities are immutable; use cases return `Result<T, AppError>`. Put repository interfaces in core, adapters in infrastructure, and composition in `src/application/composition/`. Import the Prisma singleton; do not create extra clients. Atomic multi-step database operations use transactions, without network calls inside them.

## Invariants and flows

- New/refactored routes follow `withErrorMapping` → authentication → parse/Zod validation → policy → composed use case → `unwrap` → cache invalidation after successful writes → response helper. Routes do not instantiate adapters, own business logic or hide authorization in shared UI. Success is `{ "success": true, "data": ... }`; preserve typed error mapping to 400/403/404/409/500, `created` 201 and `noContent` 204.
- Active list queries filter `deletedAt: null` and paginate. Domain deletes set `deletedAt`. Active uniqueness uses PostgreSQL partial unique indexes, not `@@unique([... , deletedAt])`, because PostgreSQL NULLs are distinct. Review migrations, indexes and backfills; regenerate Prisma after schema changes.
- `auth()` handles cookie sessions and mobile bearer tokens; bearer wins and invalid bearer must never fall back to cookie. `src/proxy.ts` only redirects page visits while SSO is on and never sees API requests; routes apply authoritative policies. It must sit beside `src/app`, or Next.js silently ignores it. Cron handlers validate `x-cron-secret` and fail closed on missing or mismatched secrets. `Pegawai.role` is the role source.
- IKU writes require KEPALA; employee writes require KEPALA/UMUM. SUPER_ADMIN has both in every satker (ADR 0013); check roles via `role-policy.ts`, not literals. Team leads manage team plans and projects; members read them and manage their own member plans and activities. Apply hierarchy policy before returning resources.
- Redis `cacheAside()` is optional and failures must safely bypass cache. Invalidate only after a successful write. Menara sync is read-only upstream, uses leases/fencing and makes HTTP calls outside DB transactions. In literal `MENARA_READ_ONLY=true`, local employee creation/deletion is rejected and updates only accept local `role` and `atasanId`; preserve crosswalk and reconciliation behavior. Snapshot sync requires explicit confirmation; incremental sync requires a cursor.
- KIPAPP integration (**Impor** & **Kirim**): `KEPALA` and `UMUM` may import all scopes (`tim_matriks`, `proyek`, `rk_proyek`); active team leads (`AnggotaTim.isKetua = true`) may import only for their own active `timkerjaid` (enforced server-side). **Sinkron SKP** is separate: every employee except AUDITOR may sync only their own SKP, RK and IKI from `/skp`; it writes only `SkpPegawai`, `RkSkp` and `IkiSkp` of the session owner, is readable only by that owner, KEPALA/UMUM and SUPER_ADMIN, and is gated by `KIPAPP_SKP_SYNC` ([ADR 0015](docs/decisions/0015-sinkron-skp-milik-sendiri.md)). Any employee sends their own **Pelaksanaan** (**Kirim**) from `/task` through the headless Chromium extension once they mark the activity siap kirim, without a ketua; receipts are per activity, employee and calendar quarter, uncertain writes become `perlu_dicek` and are never resent automatically, and every write to KIPAPP (Kirim, delete, RK Tambahan, IKI) is gated by `KIPAPP_KIRIM` ([ADR 0016](docs/decisions/0016-kirim-pelaksanaan-tanpa-ketua.md)). Notes linked to an RK SKP are hidden from team leads. Before touching `extension/`, `src/shared/kipapp-bridge/`, or KIPAPP flows, read [extension/README.md](extension/README.md), [ADR 0008](docs/decisions/0008-jembatan-kipapp-lewat-ekstensi-kendali-web.md), and [GLOSSARY.md](GLOSSARY.md). Keep per-entry transactions, external IDs, active filters, soft-delete rejection, lease/fencing, and `PARTIAL` outcomes intact.
- Notifications persist in PostgreSQL; Firebase has a safe null fallback. Preserve 500-token batching, invalid-token cleanup, deadline idempotency and fail-closed cron. Never send real push unless both `PUSH_TEST_ENABLED=true` and the user explicitly requests it.
- Frontend server state uses React Query hooks and the shared API client; forms use React Hook Form with Zod. UI primitives and patterns in `src/presentation/components/registry-ui/` and `patterns/` are copies of the shadcn registry `@bps`: never edit them, override through `className` at the call site, fix gaps in the design-system repo and pull again, and keep `bun run registry:check` green. Styling uses BPS tokens from `src/styles/bps-tokens.css` (there is no `tailwind.config.ts`); see `docs/design/DESIGN.md`, which sets modal, drawer or page by fields. Follow existing shared UI patterns before creating new ones. UI and domain terminology are Indonesian, while technical identifiers are English.

## Security

Never commit secrets, credentials, `.env` or sensitive logs; server secrets must not use `NEXT_PUBLIC_`. Use the password-hasher port. Uploads enter through `POST /api/v1/upload` and are read through `/api/v1/uploads/[...path]`. Enforce the 10 MiB limit, allowlisted type and verified signature, opaque contained paths, `UPLOAD_QUOTA_BYTES`, and `pegawaiId` ownership. Preserve single-use staged upload claims, authorization on reads, `nosniff`, `private, no-store`, and secret-protected orphan cleanup. Test databases must be isolated `kinara_<slug>_test` databases as described in [testing](docs/testing.md).

## How to work

Read relevant code and tests first; keep changes focused and preserve other work. Reproduce bugs first, add positive/negative tests, verify docs against source, and write Indonesian comments only for non-obvious constraints.

Follow the workspace rules in `../../WORKFLOW.md` when available. For linked worktrees, resolve the workspace from the main checkout using `git rev-parse --path-format=absolute --git-common-dir`. A standalone clone needs only this repository.

## Verification

| Change | Minimum check |
|---|---|
| Documentation | Check changed paths, links and commands; `git diff --check` |
| Core, use case or policy | Relevant focused unit tests |
| Route/auth/cron | Focused boundary and API tests |
| Repository/schema | Generate client where needed; isolated test setup and relevant integration tests |
| Menara/upload/mobile/notifications/extension | Relevant contract, security and integration tests; `bun run extension:package` when touching `extension/`; no real push without opt-in |
| Broad changes | `bun run check`, integration, coverage and applicable headless E2E |

See [testing](docs/testing.md) for current thresholds and test lanes. New/changed code targets 80%; coverage includes the measured global floor and a server/Menara gate. Report skipped checks honestly.

## Definition of Done

Requirements met without unrelated changes; business, auth, transaction, cache, and integration invariants intact; relevant tests pass or skips explained; schema changes have a reviewed migration; docs match source; clean diff with no secrets.

## References

`docs/api.md`, `docs/architecture.md`, `docs/code-documentation.md`, `docs/database.md`, `docs/decisions/`, `docs/deployment-coolify.md`, `docs/deployment.md`, `docs/design/`, `docs/development.md`, `docs/plan/`, `docs/pwa.md`, `docs/registry-ui.md`, `docs/runbook.md`, `docs/sync-api-tim.md`, `docs/testing.md`.
