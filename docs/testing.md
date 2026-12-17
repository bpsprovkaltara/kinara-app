# Testing

Workspace rules are in `TESTING.md` (§2–§5b). This document records Kinara-specific application.

## Test lanes and commands

Kinara uses server-bun, e2e and docker lanes (`TESTING.md` §2a). Server tests run with `bun test`; Playwright uses Node 24 (`.node-version`).

| Tier | Command | Scope |
|---|---|---|
| Fast, service-free | `bun run check` | lint, typecheck and `test:unit` |
| Unit | `bun run test:unit` | Lane `unit` of `scripts/test.ts`: `tests/unit/**`; no DB, Redis or network |
| Integration | `bun run test:integration` | `tests/integration/**` and `tests/api/**` against an isolated worktree test DB, sequentially |
| Both | `bun run test` | Unit and integration |
| CI gate | `bun run test:coverage` | Unit and integration with line and function thresholds (`scripts/coverage-gate.ts`) |
| E2E | `bun run test:e2e` | Playwright login, role matrix, axe and Menara UI |
| Menara E2E | `bun run test:e2e:menara` | E2E filtered to `tests/e2e/menara-pegawai.spec.ts` |

Unit tests must not use a DB; the unit lane prepares no test DB and does not set `DATABASE_URL`.

## Runner

Kinara runs `bun test`, like Menara and Suaraku (workspace ADR 0003), not Vitest. Always go through the scripts: `scripts/test.ts` adds what `bun test` lacks. It splits the unit and integration lanes, prepares the worktree test database once before the integration lane (`tests/global-setup.ts`, in place of Vitest's `globalSetup`) and passes it on as `KINARA_TEST_DATABASE_URL` (in place of `provide`/`inject`), raises the integration per-test timeout to 30 s, and kills a lane after `KINARA_TEST_TIMEOUT_MS` (default 10 minutes), because `bun test` can hang without an error when a mock factory is async. Extra arguments after `--` go to `bun test`, for example `bun run test:unit -- tests/unit/auth/`.

`bunfig.toml` sets `isolate = true` (`mock.module` otherwise leaks between files) and preloads `tests/setup.ts`, which replaces Vitest's `setupFiles`, `env` and the `next/server` alias: it sets the test auth secrets, stubs `next/server` with `tests/mocks/next-server.ts` and copies `KINARA_TEST_DATABASE_URL` into `DATABASE_URL`.

Import test APIs from `bun:test`. Bun 1.4 differs from Vitest in ways the suite already works around:

- `vi.mock` is not hoisted and its factory gets no `importOriginal`. A module that does work at load time (for example creates repositories) must be imported with `await import()` after the mocks; for a partial mock, spread a namespace import of the real module in a synchronous factory.
- `vi.hoisted`, `vi.mocked`, `vi.stubEnv`, `vi.unstubAllEnvs`, `vi.stubGlobal` and `vi.unstubAllGlobals` do not exist: use the helpers of the same name in `tests/utils/bun-compat.ts`. Use `setSystemTime` from `bun:test` for `vi.setSystemTime`.
- `vi.spyOn` does not attach to Prisma's proxied client or model delegates: use `spyOnProxy` from `tests/utils/bun-compat.ts`.
- `expect(...).rejects`/`.resolves` need a real Promise; wrap a `PrismaPromise` in `Promise.resolve(...)`. `rejects.toSatisfy` receives the promise, not the reason, so assert the reason another way.

## Coverage

`scripts/coverage-gate.ts` runs both lanes with `bun test --coverage` and checks only **lines and functions**: Bun reports no branches and does not enforce statements, so the former Istanbul branch and statement thresholds no longer exist. Coverage includes all `src/` and `proxy.ts`; exclusions are the generated Prisma client and `*.d.ts` files (`scripts/coverage-scope.ts`). `scripts/coverage-impor-semua.test.ts` imports every file in scope, because Bun otherwise leaves never-imported files out of the total. `src/app/layout.tsx` cannot be imported outside Next (`next/font/local`) and is reported as skipped. Thresholds live in `scripts/coverage-thresholds.json`.

The global threshold is a baseline floor that may only increase toward 80%. The gap includes browser code without a browser lane (`src/presentation/` and app page/layout `.tsx` files).

| Metric | Baseline | Threshold | Measured | Follow-up |
|---|---|---|---|---|
| lines | 40.23% (17036/42351) | 40 | 2026-12-17 | Toward 80% via browser lane, bpsprovkaltara/kinara-app#43 |
| functions | 67.97% (1475/2170) | 67 | 2026-12-17 | #43 |

Measured with `bun test` (Bun 1.4) against a local PostgreSQL 16 test DB over 627 files. Bun counts lines and functions differently from Istanbul, so these figures cannot be compared with the Vitest/Istanbul measurements of 2026-11-04 (lines 53.45%, functions 42.99%, branches 44.34%, statements 52.39%).

Three 80% gates apply to lines and functions, each aggregated over its own files:

- Server code: `src/{core,application,infrastructure,interface-adapters,shared,shared-kernel}/**` and `src/app/api/**` (measured 91.55/89.10 on 2026-12-17).
- Menara integration: `menara-sync-service.ts`, `menara-client.ts`, `menara-feature.ts`, `menara-sync.validation.ts` (97.39/100).
- Team sync (issue #58 AC4): `team-membership-writer.ts` and `src/application/services/sync-api/*.ts` (99.29/100).

## Test lint rules

`eslint.config.mjs` enforces workspace `TESTING.md` §5b as errors: `@vitest/eslint-plugin` in `tests/` except E2E (its rules also apply to `bun:test`), `eslint-plugin-playwright` in E2E, and `@eslint-community/eslint-plugin-eslint-comments` `require-description` in both. `expect*`/`assert*` helpers count as assertions; `expect(value, message)` is allowed. For Result use `assertOk`/`assertErr` from `tests/utils/result-assertions.ts`, not conditional assertions.

## Test database

The integration lane calls `tests/global-setup.ts`, which uses `tests/utils/test-db.ts` once per run.

| Database | Name |
|---|---|
| Template | `kinara_<slug>_tmpl_test` |
| Run | `kinara_<slug>_test` |

- The primary checkout uses slug `main`; worktrees use their snake-cased basename. `TEST_DB_SLUG` overrides it.
- Names must match `^[a-z0-9_]+_test$` before the first query; `deleteAllTestData` uses the same guard.
- Rebuild the template with `prisma migrate deploy` only when the `prisma/migrations` hash changes (stored as a database comment). Each run recreates its database with `CREATE DATABASE ... TEMPLATE`.
- `TEST_DATABASE_URL` must refer to a local server, without a DB name or `?host=`. The application `DATABASE_URL` is never used; `tests/setup.ts` sets it to the run DB supplied by the integration lane.
- Without `TEST_DATABASE_URL`, integration fails clearly; unit tests need no DB.

```bash
cp .env.test.example .env.test   # set local server user and password
bun run test
```

The helper reads only `TEST_*` from `.env.test`; a worktree without one uses the primary checkout's file. CI uses `postgres:16-alpine` with a server URL and creates `kinara_main_test`.

Tests run under Bun: `BunPasswordHasher` calls `Bun.password`, unavailable in Node. Bun-specific code is isolated in `src/infrastructure/auth/` behind `PasswordHasher` in `src/core/ports/`; core tests use the port and `tests/unit/infrastructure/bun-password-hasher.test.ts` tests the real adapter, including a legacy bcryptjs hash.

## Test accounts

`prisma/seeds/test-accounts.ts` is authoritative for development seed, integration seed and E2E. All use the non-secret `TEST_PASSWORD` default `Test1234!`, synthetic `Uji <Role>` names and NIPs `190001012000011<sequence>`.

| Role | Account | Unit | Main access |
|---|---|---|---|
| PPK | `ppk@test.local` | Unit Uji A | PPK dashboard; manage employees, IKU, teams and integrations |
| ADMIN_HR | `admin_hr@test.local` | Unit Uji A | Manage employees and integration mappings; general dashboard |
| ATASAN | `atasan@test.local` | Unit Uji A | Supervisor dashboard; read IKU/employees; direct supervisor of `pegawai` |
| PEGAWAI | `pegawai@test.local` | Unit Uji A | Employee dashboard and own activity; denied employee management |
| AUDITOR | `auditor@test.local` | Unit Uji A | Read-only auditor dashboard |
| — | `nonaktif@test.local` | Unit Uji A | Login denied for inactive user/employee |
| — | `tanpaunit@test.local` | — | Login denied; no employee/unit record |
| PEGAWAI | `pegawai2@test.local` | Unit Uji B | Unit isolation; cannot see Unit Uji A data |

A team lead is not a role; Kinara records `AnggotaTim.isKetua`. Development seed also creates demo `*@kinara.dev` data. The seed refuses `NODE_ENV=production` or a DB name other than `kinara`, `*_dev` or `*_test` (`prisma/seeds/seed-guard.ts`); reruns do not duplicate data.

## End-to-end tests

`bun run test:e2e` uses headless Chromium by default and the same `TEST_DATABASE_URL` as the integration lane; headed mode requires a user request.

- `playwright.config.ts` chooses a free port and starts `scripts/e2e-server.sh` with `reuseExistingServer: false`; `E2E_BASE_URL` bypasses the managed server.
- The script creates `kinara_<slug>_e2e_test` from the shared test template (`scripts/e2e-prepare-db.ts`), seeds it and starts `next dev`. Redis and Menara are disabled; auth secrets are test-only.
- Setup in `tests/e2e/auth.setup.ts` logs in once per role and stores ignored `.auth/<role>.json` state.
- `tests/e2e/login.spec.ts` alone exercises login forms: active users enter, bad passwords and inactive/unassigned accounts are rejected, and anonymous dashboard requests redirect.
- `tests/e2e/role-matrix.spec.ts` checks each role dashboard/menu, axe scan and a 403 for another role's page/API; see `tests/e2e/roles.ts`. PPK has no denied case because it is the highest role.
- Axe tests WCAG 2.0/2.1/2.2 A and AA; serious/critical violations fail. `DISABLED_RULES` temporarily disables `color-contrast`, `button-name`, `scrollable-region-focusable` for dashboard issue #45; remove exceptions when fixed.
- CI sets `forbidOnly` and `failOnFlakyTests` with one trace retry; a pass after retry still fails. Local retry is zero.
- Specs do not share state (mocked routes, GETs and mutations rejected with 403 before writing), so `fullyParallel` is enabled. Workers remain 1 locally and in CI because five workers caused on-demand Next compilation load and login timeouts. Revisit parallelism after production-build E2E and cookie fix #44.
- Local E2E uses `next dev`; HTTP login via `next start` fails due to session-cookie naming (#44). Install Chromium once with `bunx playwright install chromium`.
- Traces, screenshots and videos are saved under ignored `test-results/` only on failure. CI runs E2E on each PR and uploads this directory on failure.

Kinara enforces role access in APIs rather than page routing: pages for another role can open, but menus are hidden and APIs return 403.

## Scenario categories

Workspace `TESTING.md` §7 categories applied here: authentication and sessions (including inactive/unassigned rejection); positive and denied role matrix; main entity flow IKU → RK Ketua → Proyek → Kegiatan/RK Anggota → Aktivitas; validation and edge cases; status/approval transitions; KIPAPP and Menara contracts; assignment and deadline cron; and cross-unit isolation using `pegawai2` in Unit Uji B.

## Redis

Tests do not use Redis. Without `REDIS_URL`, `cacheAside()` uses `BYPASS`; dashboard/search tests verify that the API still serves requests.
