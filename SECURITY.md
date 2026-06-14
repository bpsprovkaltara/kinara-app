# Security policy

## Supported versions

| Version | Supported |
|---|---|
| 0.1.x (current) | Yes |
| < 0.1.0 | No |

Kinara is pre-1.0. Only the latest release on `main` receives security fixes.

## Reporting a vulnerability

**Do not open a public GitHub issue for security vulnerabilities.**

Email the maintainer at **izzudin609@gmail.com** with subject: `[SECURITY] Kinara — <brief description>`.

Include:
- Description of the vulnerability and affected component
- Steps to reproduce
- Potential impact assessment
- Suggested fix if you have one

Acknowledgement within **48 hours**, status update within **7 days**. If a fix requires time, disclosure timeline will be coordinated before going public.

## Security model

### Authentication

- Email + password via NextAuth v5 Credentials provider.
- Passwords hashed with bcryptjs.
- JWT sessions, 30-day expiry, secret set via `NEXTAUTH_SECRET`.
- Soft-deleted or inactive users (`isActive: false`) cannot authenticate.

### Authorization

- Route-level: all `/api/v1/*` and `/dashboard/*` require a valid session, enforced by NextAuth middleware (`middleware.ts` → `src/infrastructure/auth/middleware.ts`).
- Domain-level: role checked per route handler. Roles: `PPK`, `ADMIN_HR`, `ATASAN`, `PEGAWAI`, `AUDITOR`.
- Hierarchy traversal: `evaluateRKAnggotaAccessPolicy()`, `evaluateAktivitasAccessPolicy()`, and helpers in `src/application/policies/team-membership.ts` verify ownership or team leadership before granting write access.

### Input validation

- All API inputs validated via Zod schemas before reaching use cases.
- Prisma parameterized queries — no raw SQL string interpolation.

### Known limitations

- No rate limiting on authentication endpoints (`/api/auth/*`).
- No brute-force lockout on login.
- Redis provisioned but not active in application code — cache layer not hardened.

> [!todo] Need input from team: Planned timeline for adding rate limiting to authentication endpoints?
