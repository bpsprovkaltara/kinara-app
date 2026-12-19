# Testing

Workspace rules are in `TESTING.md` (§2–§5b). This document records Kinara-specific application.

## Test lanes and commands

Kinara uses server-bun, e2e and docker lanes (`TESTING.md` §2a). Server code runs on `bun test`; Playwright uses Node 24 (`.node-version`).

| Tier | Command | Scope |
|---|---|---|
| Fast, service-free | `bun run check` | lint, typecheck and `test:unit` |
| Unit | `bun run test:unit` | `bun test --isolate`: `tests/unit/**`; no DB, Redis or network |
| Component | `bun run test:component` | `bun test --isolate` with happy-dom (`tests/component-preload.ts`): `tests/component/**`, React Testing Library; no DB or network |
| Integration | `bun run test:integration` | `tests/integration/**` and `tests/api/**` against an isolated worktree test DB, sequentially |
| Both | `bun run test` | Unit and integration |
| CI gate | `bun run test:coverage` | Unit, component and integration with coverage thresholds |
| E2E | `bun run test:e2e` | Playwright login, role matrix, axe and Menara UI |
| Menara E2E | `bun run test:e2e:menara` | E2E filtered to `tests/e2e/menara-pegawai.spec.ts` |

Coverage of the three lanes is merged by `scripts/coverage-gate.ts`. Unit tests must not use a DB, and only the component lane registers a DOM (so server tests never see `window`); the unit lane has no global setup to populate `DATABASE_URL`.

### Migration to `bun test` (issue #124)

`bun run test:unit` runs the unit lane on `bun test`; Vitest and Vite were removed in issue #124. Test files import from `bun:test`. `bunfig.toml` loads `tests/bun-preload.ts` (test env values, the `next/server` stub, and the missing `vi` helpers: `hoisted`, `mocked`, `setSystemTime`, `stubEnv`, `stubGlobal`). Always pass `--isolate`: without it `mock.module` leaks into later files, and `bunfig.toml` does not read that option. Bun does not hoist `vi.mock`, so import the unit under test with `await import(...)` after the mocks.

`bun run test:integration` runs `tests/{integration,api}/**/*.test.ts` serially with `--isolate`. The wrapper clones and seeds one disposable database before starting Bun, passes its URL as `DATABASE_URL`, and drops it when the process exits. Bun skips automatic `.env` loading for this lane. The test database helper still reads `TEST_*` from `.env.test`.

## Coverage

Coverage comes from `bun test --coverage` (lcov: lines and functions only). It includes all `src/` and `proxy.ts`; exclusions are the generated Prisma client and `*.d.ts` files (`NOT_SOURCE` in `scripts/coverage-gate.ts`).

The global threshold is a baseline floor that may only increase toward 80%. The gap includes browser code without a browser lane: `src/presentation/` (18/3354 lines) and app page/layout `.tsx` files (0/1414 lines). A like-for-like Vitest 4 comparison using old exclusions without `include` measured lines 90.36%, functions 88.46%, branches 81.27% and statements 88.06%, above 80% as in Vitest 3.

| Metric | Baseline | Threshold | Measured | Follow-up |
|---|---|---|---|---|
| lines | 53.45% | 53 | 2026-11-04 | Toward 80% via browser lane, bpsprovkaltara/kinara-app#43 |
| functions | 42.99% | 42 | 2026-11-04 | #43 |
| branches | 44.34% | 44 | 2026-11-04 | #43 |
| statements | 52.39% | 52 | 2026-11-04 | #43 |

Two 80% gates apply to lines/functions/branches/statements:

- Server code: `src/{core,application,infrastructure,interface-adapters,shared,shared-kernel}/**` and `src/app/api/**` (measured 88.96/87.14/80.31/86.66).
- Menara integration: `menara-sync-service.ts`, `menara-client.ts`, `menara-feature.ts`, `menara-sync.validation.ts`. The full suite measures this.

### Coverage gate on `bun test` (issue #126)

`bun run test:coverage` runs the unit and integration lanes with lcov output, then `scripts/coverage-gate.ts` merges both and enforces the groups defined in `GROUPS`: a global floor, 80% for server code, the four Menara files and the sync-tim files. A failure names the group below its threshold. Differences from istanbul, measured 2026-12-18:

- Bun's lcov has lines and functions only, so the gate checks those two; branches and statements are not measured.
- Bun omits files no test loads. The gate counts them as 0% with an estimated size (non-blank, non-comment lines), so untested files still lower the percentage.
- Global floor re-baselined for Bun: lines 36 (measured 36.94% in CI, including the component lane), functions 41 (41.98% in CI); it may only increase. Server code measures 86.41% lines and 88.06% functions, Menara 97.39/96.30, sync-tim 99.56/100.

## CI runners

All CI jobs run on GitHub-hosted `ubuntu-latest` while the organisation's free Actions minutes last (private repository, Free plan). When the quota runs out, set the repository variable `CI_RUNNER` to `["self-hosted","bps6500"]` (Settings → Secrets and variables → Actions → Variables) to fall back to the shared runner; delete the variable to return to GitHub. Steps must stay safe on both runners (see `tests/unit/ci/workflow-runner-policy.test.ts`).

## Test lint rules

`eslint.config.mjs` enforces workspace `TESTING.md` §5b as errors: `@vitest/eslint-plugin` (rules only; it also matches `bun:test` calls) in `tests/` except E2E, `eslint-plugin-playwright` in E2E, and `@eslint-community/eslint-plugin-eslint-comments` `require-description` in both. `expect*`/`assert*` helpers count as assertions; `expect(value, message)` is allowed. For Result use `assertOk`/`assertErr` from `tests/utils/result-assertions.ts`, not conditional assertions.

## Test database

Integration global setup `tests/global-setup.ts` uses `tests/utils/test-db.ts` once per run.

| Database | Name |
|---|---|
| Template | `kinara_<slug>_tmpl_test` |
| Bun run | `kinara_<slug>_bun_<id>_test` |

- The primary checkout uses slug `main`; worktrees use their snake-cased basename. `TEST_DB_SLUG` overrides it.
- Names must match `^[a-z0-9_]+_test$` and fit PostgreSQL's 63-character limit before the first query. `deleteAllTestData` checks the `_test` pattern before deleting rows.
- Rebuild the template with `prisma migrate deploy` only when the `prisma/migrations` hash changes (stored as a database comment). Each run recreates its database with `CREATE DATABASE ... TEMPLATE`.
- `TEST_DATABASE_URL` must refer to a local server, without a DB name or `?host=`. The Bun wrapper supplies the run URL in the child process environment.
- Without `TEST_DATABASE_URL`, integration fails clearly; unit tests need no DB.

```bash
cp .env.test.example .env.test   # set local server user and password
bun run test
```

The helper reads only `TEST_*` from `.env.test`; a worktree without one uses the primary checkout's file. CI uses `postgres:16-alpine` with a server URL and creates `kinara_main_test`.

Run tests with `bun test` (via these scripts): `BunPasswordHasher` calls `Bun.password`, unavailable in Node. Bun-specific code is isolated in `src/infrastructure/auth/` behind `PasswordHasher` in `src/core/ports/`; core tests use the port and `tests/unit/infrastructure/bun-password-hasher.test.ts` tests the real adapter, including a legacy bcryptjs hash.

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
