# ADR 0001: Record architecture decisions

Date: 2026-05-02
Status: Accepted

---

## Context

Architectural decisions for Kinara get made in conversations, PRs, and code reviews — then forgotten. New engineers have no record of *why* the system is shaped the way it is. The team risks re-litigating solved problems or reversing decisions that had good reasons.

Examples of decisions that needed a record:
- Why Clean Architecture over Next.js co-location conventions?
- Why UUID primary keys instead of auto-increment?
- Why JWT sessions instead of database sessions?
- Why soft delete everywhere, including in unique constraints?
- Why `sortOrder Float @default(65535)`?

---

## Decision

Significant architectural decisions will be recorded as **Architecture Decision Records (ADRs)** in `docs/decisions/`.

Each ADR is a Markdown file named `NNNN-<slug>.md` with a zero-padded sequential number.

### When to write an ADR

- A choice that is hard to reverse (schema design, auth strategy, framework selection)
- A choice that will surprise a new engineer reading the code
- A choice made after evaluating multiple options
- A choice with known trade-offs worth preserving

### When not to write an ADR

- Routine implementation details already obvious from the code
- Decisions already covered in `CLAUDE.md` conventions

---

## ADR format

```markdown
# ADR NNNN: <title>

Date: YYYY-MM-DD
Status: Proposed | Accepted | Deprecated | Superseded by ADR NNNN

## Context
What is the situation forcing a decision? What constraints exist?

## Decision
What did we decide?

## Consequences
What becomes easier? What becomes harder? Known trade-offs?
```

**Status values:**
- `Proposed` — under discussion, not yet final
- `Accepted` — in effect
- `Deprecated` — was accepted, no longer applies
- `Superseded by ADR NNNN` — replaced by a newer decision

Supersede rather than edit accepted ADRs — the history of *why* we changed course is as valuable as the current decision.

---

## Consequences

Easier:
- New engineers understand *why* the codebase is shaped the way it is without asking
- PR reviews can cite an ADR number instead of re-explaining context
- Architectural drift is detectable — a change that contradicts an ADR needs to justify the override or supersede it

Harder:
- Team must remember to write ADRs for qualifying decisions
- ADRs can become stale — supersede rather than silently edit

---

## Existing decisions to document

The following are in effect but not yet recorded as ADRs. Create them when capacity allows:

| Topic | Key trade-off |
|---|---|
| Clean Architecture + incremental V2 | More indirection vs. framework-agnostic domain |
| UUID primary keys | No sequential enumeration vs. larger index size |
| Soft delete with `deletedAt` in unique constraints | Audit trail vs. query complexity |
| JWT sessions, 30-day expiry | No DB round-trip vs. no instant revocation |
| `sortOrder Float @default(65535)` fractional indexing | Drag-drop without renumber vs. float precision drift over time |
| pnpm as package manager | Strict isolation vs. less ubiquitous than npm |
| Zod for all API input validation | Runtime safety vs. schema duplication with Prisma types |
| TanStack Query v5 for client data fetching | Caching + devtools vs. additional abstraction layer |
