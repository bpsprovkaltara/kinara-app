# Coding Standards — Kinara (Review Reference)

Judgement-call standards for code review in `kinara-app`. Mechanical checks (import boundaries, types, lint, extension packaging) live in `eslint.config.mjs` and CI; keep this file focused strictly on semantic decisions that automated tools cannot verify. Delete any rule here in the same commit that automates it.

## 1. Semantic Layer Placement

- Keep request-shape validation (Zod parsing, pagination params) in route handlers and business invariants (state transitions, eligibility, ownership rules) in `src/core/` returning `Result<T, AppError>`.
- Perform payload filtering and authorization scoping in one authoritative place (the composed service or use case), not duplicated across route handler and service.
- Prefer composed use cases + `unwrap` for new endpoints; avoid adding new raw `AppError`-throwing services or direct adapter instantiation in routes.

## 2. Transactional & Cache Purity

- Keep Prisma `$transaction` blocks strictly database-only: perform HTTP calls (Menara, KIPAPP, FCM) and filesystem I/O outside transactions, including inside helper functions called from a transaction.
- Trigger Redis cache invalidation only after the database write commits successfully; cache failures must degrade safely without breaking the request.

## 3. External Integrations & Idempotency

- Bind external IDs (e.g. KIPAPP `kegiatanperhariid`, Menara crosswalk IDs) only via explicit key matching. Never infer an external ID from positional fallbacks (`.at(-1)`, `[0]`) when a lookup misses — fail explicitly so later `PUT`/update calls cannot overwrite an unrelated record.
- Isolate per-entry failures inside batch operations (`try/catch` per item) so one failing entry is recorded cleanly (`PARTIAL` / `errorDetails` / retryable item) rather than aborting the entire batch.
- Keep all upstream KIPAPP URLs and payload mappings isolated inside `extension/src/kipapp-adapter.ts`; the extension must never hold Kinara tokens or call `/api/v1/*`.

## 4. Production Boundaries & Fail-Closed Security

- Gate every test or development hook exposed on `window` (e.g. `window.__KINARA_*`) behind `process.env.NODE_ENV !== 'production'`.
- Keep auth, bearer-token parsing, and cron secret verification strictly fail-closed: an invalid bearer token must reject rather than fall back to a cookie session, and a missing secret must never default to an open check.

## 5. Domain Language & Comments

- Align user-facing copy and domain concepts with [GLOSSARY.md](GLOSSARY.md) in Indonesian (**Impor**, **Kirim**, **Pelaksanaan**, **Belum dikirim**, **Terkirim**, **Perlu kirim ulang**) while keeping technical identifiers in English.
- Follow [docs/code-documentation.md](docs/code-documentation.md): write Indonesian comments only to explain non-obvious constraints, invariants, or workarounds — never to restate identifiers.

## 6. Test Signal Quality

- Assert observable behavior (HTTP status, error code, persisted state, rendered user guidance) on both positive and negative authorization paths; avoid tautological tests that only assert a mock was called.
- When mocking shared clients in component tests (e.g. `api-client.ts`), preserve exported error classes (`ApiError`) and realistic rejection shapes so error-handling branches are exercised.
