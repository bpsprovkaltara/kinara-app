# Code documentation guide

This guide supplements `.cursor/rules/code-documentation.mdc` and the repo's agent instructions. Write comments that explain context, constraints and decisions; avoid narrating self-explanatory code. Source comments use Indonesian and technical identifiers use English.

## Documentation levels

### Short inline comments

Explain framework workarounds, the reason for an `eslint-disable` or cast, and operation ordering that must be preserved.

### JSDoc

For exported functions and hooks in `src/shared`, `src/infrastructure`, and `src/presentation/hooks`, give a one-sentence purpose. Add `@param` and `@returns` when the contract is not obvious; use `@throws` or `@example` when useful.

### Longer blocks

Explain use cases with complex business rules, routes with hierarchical authorization, and authentication, upload or external-integration flows.

## Layer examples

| Layer | Contracts worth explaining |
|---|---|
| `core/use-cases` | Permissions, workflow status, soft delete |
| `infrastructure/auth` | JWT, cookies, secrets and middleware/RSC boundaries |
| `app/api/v1` | Query filters, pagination and HTTP errors |
| `presentation` | Debounce, optimistic UI and empty states |
| `shared/validations` | Optional fields and Zod transforms |

## Avoid

Do not repeat variable or function names, leave comments stale after a refactor, or add lengthy documentation to trivial accessors.

## Batch scripts

```bash
bun run docs:annotate
bun run docs:annotate:exports
```

These scripts add initial headers or JSDoc only where a `/**` block is missing. Review generated comments and manually clarify complex business logic.

## Cursor automation

`.cursor/rules/code-documentation.mdc` provides an always-applied rule and `.cursor/hooks.json` registers a post-tool reminder after edits under `src/`. Other agents should follow the same instructions in `AGENTS.md`.
