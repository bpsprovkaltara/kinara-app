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
| All Bun test lanes | `bun run test` | Unit, component and integration |
| CI gate | `bun run test:coverage` | Unit, component and integration with coverage thresholds |
| E2E | `bun run test:e2e` | Playwright login, role matrix, axe and Menara UI |
| Menara E2E | `bun run test:e2e:menara` | E2E filtered to `tests/e2e/menara-pegawai.spec.ts` |

Coverage of the three lanes is merged by `scripts/coverage-gate.ts`. Unit tests must not use a DB, and only the component lane registers a DOM (so server tests never see `window`); the unit lane has no global setup to populate `DATABASE_URL`.

### Migration to `bun test` (issue #124)

`bun run test:unit` runs the unit lane on `bun test`; Vitest and Vite were removed in issue #124. Test files import from `bun:test`. `bunfig.toml` loads `tests/bun-preload.ts` (test env values, the `next/server` stub, and the missing `vi` helpers: `hoisted`, `mocked`, `setSystemTime`, `stubEnv`, `stubGlobal`). Always pass `--isolate`: without it `mock.module` leaks into later files, and `bunfig.toml` does not read that option. Bun does not hoist `vi.mock`, so import the unit under test with `await import(...)` after the mocks.

`bun run test:integration` runs `tests/{integration,api}/**/*.test.ts` serially with `--isolate`. The wrapper clones and seeds one disposable database before starting Bun, passes its URL as `DATABASE_URL`, and drops it when the process exits. Bun skips automatic `.env` loading for this lane. The test database helper still reads `TEST_*` from `.env.test`.

## Coverage

Coverage comes from `bun test --coverage`. Bun reports lines and functions in lcov. The gate includes all `src/` except the generated Prisma client and `*.d.ts` files (`NOT_SOURCE` in [coverage-gate.ts](../scripts/coverage-gate.ts)). Bun omits files that tests never load, so the gate estimates their size and counts them at 0%.

The global floor may only increase toward the 80% target in [issue #43](https://github.com/bpsprovkaltara/kinara-app/issues/43). The component lane covers interactive forms, shared controls, dashboard sections and the IKU, Pegawai, Proyek and Tim pages. The presentation gate measures `src/presentation/`. App pages count toward the global gate.

| Group | Lines measured | Lines floor | Functions measured | Functions floor |
|---|---:|---:|---:|---:|
| Global | 54.34% | 54.2% | 54.02% | 53.9% |
| Presentation | 33.26% | 33.1% | 22.13% | 22% |
| Server | 86.50% | 80% | 88.40% | 80% |
| Menara | 97.39% | 80% | 96.30% | 80% |
| Sync-tim | 99.56% | 80% | 100.00% | 80% |

Measurements are from the local full run on 2026-12-19. The global and presentation floors leave a margin for CI variation.

`bun run test:coverage` merges the unit, component and integration lcov reports and names any group below its floor. The server gate covers the layers listed in `SERVER_CODE`. The Menara and sync-tim gates cover the files listed in `GROUPS`.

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
| KEPALA | `kepala@test.local` | Unit Uji A | KEPALA dashboard; manage employees, IKU, teams and integrations |
| SUPER_ADMIN | `superadmin@test.local` | Unit Uji A | All KEPALA and UMUM rights in every satker; the only role that manages Super Admin accounts |
| UMUM | `umum@test.local` | Unit Uji A | Manage employees and integration mappings; general dashboard |
| PEGAWAI | `atasan@test.local` | Unit Uji A | Direct supervisor (`atasanId`) of `pegawai`; not a team member |
| PEGAWAI | `pegawai@test.local` | Unit Uji A | Employee dashboard and own activity; denied employee management |
| AUDITOR | `auditor@test.local` | Unit Uji A | Read access in all modules, within the applicable data scope |
| — | `nonaktif@test.local` | Unit Uji A | Login denied for inactive user/employee |
| — | `tanpaunit@test.local` | — | Login denied; no employee/unit record |
| PEGAWAI | `pegawai2@test.local` | Unit Uji B | Unit isolation; cannot see Unit Uji A data |

A team lead is not a role; Kinara records `AnggotaTim.isKetua`. Development seed also creates demo `*@kinara.dev` data. The seed refuses `NODE_ENV=production` or a DB name other than `kinara`, `*_dev` or `*_test` (`prisma/seeds/seed-guard.ts`); reruns do not duplicate data.

## End-to-end tests

`bun run test:e2e` uses headless Chromium by default and the same `TEST_DATABASE_URL` as the integration lane; headed mode requires a user request.

- `playwright.config.ts` chooses a free port and starts `scripts/e2e-server.sh` with `reuseExistingServer: false`; `E2E_BASE_URL` bypasses the managed server.
- The script creates `kinara_<slug>_e2e_test` from the shared test template (`scripts/e2e-prepare-db.ts`), seeds it, creates a Webpack production build, and starts it on loopback. Redis and Menara are disabled; auth secrets are test-only.
- Setup in `tests/e2e/auth.setup.ts` logs in once per role and stores ignored `.auth/<role>.json` state.
- `tests/e2e/accounts-sso.spec.ts` uses a second server (`scripts/e2e-sso-server.ts`, `E2E_SSO_PORT`) with SSO on, a fake Accounts and the same build and database. It is the only test that proves `src/proxy.ts` is part of the build. Set `E2E_ACCOUNTS_URL` and `E2E_ACCOUNTS_SECRET` to use a real local Accounts. Skipped with `E2E_BASE_URL`. `E2E_SKIP_BUILD=1` reuses an existing `.next`.
- `tests/e2e/login.spec.ts` alone exercises login forms: active users enter, bad passwords and inactive/unassigned accounts are rejected, and anonymous dashboard requests redirect.
- `tests/e2e/role-matrix.spec.ts` checks each role dashboard/menu, axe scan and a 403 for another role's page/API; see `tests/e2e/roles.ts`. KEPALA has no denied case because it is the highest role.
- `tests/e2e/aktivitas-saya.spec.ts` checks that Aktivitas Saya leaves room for the list: the KIPAPP status stays one button above it (on the toggle's row at laptop width) with details that open inside the screen at laptop and 390px width, the status filter's counts add up to the whole list and filter it, toolbar actions fit a 390px screen, and axe passes. It saves its screenshots to `test-results/ui-screenshots/`.
- Axe tests WCAG 2.0/2.1/2.2 A and AA; serious/critical violations fail.
- `tests/e2e/ui-screenshots.spec.ts` covers the top-bar global search: a Tim or Kegiatan result opens its list with exactly that row, and the results panel stays inside a 390px screen. It saves manual-review screenshots to `test-results/ui-screenshots/`, which CI uploads as the `ui-screenshots` artifact.
- `tests/e2e/date-picker.spec.ts` opens every form with a date in a UTC+8 browser (desktop and 390px), checks that the design system calendar fits the screen and works by keyboard, and checks the dates sent on save. Save requests are intercepted, so demo data does not change; manual-review screenshots go to `test-results/date-picker/`.
- `tests/e2e/kartu-tabel.spec.ts` opens every list page, the project detail tabs, Kelola Anggota Tim and Aktivitas Saya at 1280px and 390px with some names made very long. No table may hide content to the right, tables start in the upper half of the laptop screen, and "Selengkapnya" opens the full name by keyboard. Screenshots go to `test-results/ui-screenshots/tata-*.png`.

- `tests/e2e/kegiatan-form.spec.ts` opens the four Kegiatan forms at 1366px and 390px, checks the drawer width, that a very long RK Anggota name stays inside it, and that closing with unsaved input asks first; one test saves Metode for real and restores it, and one compares the RK Anggota listed on edit with the kegiatan's own aktivitas. Screenshots go to `test-results/ui-screenshots/kegiatan-*.png`.
- `tests/e2e/kegiatan-bahan.spec.ts` opens a kegiatan's Bahan page from `/kegiatan` and from a project at 1366px and 390px, attaches and removes a Bahan for real, checks that the back button and browser history restore the list's search and filter or the project's Kegiatan tab; axe passes. Screenshots go to `test-results/ui-screenshots/bahan-*.png`.
- `tests/e2e/walkthrough-regressions.spec.ts` checks that AUDITOR can read the execution modules without access to write actions, and that RK Anggota does not fetch the employee directory.
- CI sets `forbidOnly` and `failOnFlakyTests` with one trace retry; a pass after retry still fails. Local retry is zero.
- Locally and in CI, Playwright runs one worker. Scenarios use a shared test database and some update seeded team membership.
- To test a build started separately, set `E2E_BASE_URL` to its origin and configure the server with the same `AUTH_URL` and a seeded test database. Install Chromium once with `bunx playwright install chromium`.
- Traces, screenshots and videos are saved under ignored `test-results/` only on failure, except `tests/e2e/motion-recording.spec.ts`, which always records video (desktop 1280×720 and phone 390×844 walkthroughs of page transitions, sidebar, dialogs, sheets, popovers and tabs, with fixed pauses for manual review). CI runs E2E on each PR and uploads this directory on failure. CI also uploads the motion videos on every run as the `motion-recording` artifact (7 days).

Kinara enforces role access in APIs rather than page routing: pages for another role can open, but menus are hidden and APIs return 403.

## Scenario categories

Workspace `TESTING.md` §7 categories applied here: authentication and sessions (including inactive/unassigned rejection); positive and denied role matrix; main entity flow IKU → RK Ketua → Proyek → Kegiatan/RK Anggota → Aktivitas; validation and edge cases; status/approval transitions; KIPAPP and Menara contracts; assignment and deadline cron; and cross-unit isolation using `pegawai2` in Unit Uji B.

## Redis

Tests do not use Redis. Without `REDIS_URL`, `cacheAside()` uses `BYPASS`; dashboard/search tests verify that the API still serves requests.
