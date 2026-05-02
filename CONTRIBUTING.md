# Contributing to Kinara

## Branching strategy

| Branch | Purpose |
|---|---|
| `main` | Production-ready code. Protected — never commit directly. |
| `feat/<short-description>` | New features or domain modules |
| `fix/<short-description>` | Bug fixes |
| `refactor/<short-description>` | Code restructuring without behavior change |
| `chore/<short-description>` | Tooling, dependencies, config |
| `docs/<short-description>` | Documentation-only changes |

Branch off `main`. Delete branches after merge.

## Commit convention

Format: `<type>(<scope>): <subject>`

```
feat(task): add Kanban view with drag-and-drop
fix(auth): handle expired JWT on API routes
refactor(pegawai): extract modals into standalone components
chore(deps): upgrade prisma to 6.3
docs(api): document rk-ketua filter params
```

**Types:** `feat`, `fix`, `refactor`, `chore`, `docs`, `test`, `style`, `perf`

**Scope:** domain or layer name (e.g. `iku`, `tim`, `auth`, `task`, `db`)

**Subject rules:**
- Lowercase, no trailing period
- Imperative mood — "add" not "added" or "adds"
- 72 characters max

## Adding a new domain module

Follow this order — each step depends on the previous:

1. **Entity** — `src/core/entities/<Entity>.ts` (immutable, private props, `toJSON()`)
2. **Repository interface** — `src/core/repositories/I<Entity>Repository.ts` (interface + CreateDTO + UpdateDTO + Filters)
3. **Use cases** — `src/core/use-cases/<domain>/` (Create, List, Get, Update, Delete — one class each)
4. **Zod schemas** — `src/shared/validations/<domain>.validation.ts`
5. **Prisma repository** — `src/infrastructure/database/repositories/Prisma<Entity>Repository.ts`
6. **API routes** — `src/app/api/v1/<domain>/route.ts` and `[id]/route.ts` (V2 pattern: auth → validate → resolve use case → execute → map response)
7. **React Query hooks** — `src/presentation/hooks/use-<domain>.ts`
8. **Dashboard page** — `src/app/(dashboard)/<domain>/page.tsx`
9. **Tests** — `tests/api/<domain>.test.ts`

New endpoints **must** use the V2 route wrapper:

```typescript
export async function GET(request: NextRequest) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    // validate → resolve use case → execute → return ok()
  });
}
```

## Pull request checklist

- [ ] `pnpm run type-check` passes (zero errors)
- [ ] `pnpm lint` passes
- [ ] `pnpm test` passes
- [ ] New or changed business logic has tests in `tests/`
- [ ] New API endpoint follows V2 route pattern with `withErrorMapping`
- [ ] Schema change: `pnpm run db:generate` output committed, migration file included
- [ ] `GUIDE.md` updated if a new command or dev workflow was added
- [ ] `docs/ARCHITECTURE.md` updated if a new architectural pattern was introduced
- [ ] No secrets, credentials, or `.env` files staged

## PR description template

```
## What
One-paragraph summary of what changed and why.

## How
Key implementation decisions and trade-offs.

## Testing
How to verify manually. Reference seed data if applicable.

## Checklist
- [ ] type-check passes
- [ ] lint passes
- [ ] tests pass
- [ ] docs updated (if needed)
```

## Review process

1. Author opens PR against `main`, assigns at least one reviewer.
2. Reviewer checks: Clean Architecture compliance (no layer violations), authorization logic correctness, missing edge cases in tests.
3. At least **1 approval** required before merge.
4. Author merges (squash or merge commit).
5. Author deletes the branch after merge.

## Code conventions

- Indonesian for domain names, field names, UI text. English for code identifiers and technical terms.
- All tables use `snake_case` (`@map`), Prisma models use `PascalCase`.
- Timestamps: `createdAt`, `updatedAt`, `deletedAt` (all mapped to `snake_case`).
- Soft delete: always filter `deletedAt: null` in queries. Never hard-delete domain records.
- Unique constraints must include `deletedAt` to allow re-creation after soft delete.
- `sortOrder` defaults to `65535` (fractional indexing compatible).
- Import Prisma client only from `src/infrastructure/database/prisma/client.ts`.
