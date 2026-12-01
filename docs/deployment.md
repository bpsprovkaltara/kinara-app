# Deployment

## Environments

| Environment | Purpose | Source branch |
|---|---|---|
| Local | Development | any |
| Staging | Pre-production testing | `main` (pre-release) |
| Production | Live system | `main` (tagged release) |

> [!todo] Need input from team: Confirm the actual hosting target (VPS, Vercel, cloud provider, on-premise).

---

## Environment variables

Set all variables in the target environment before deploying. Never commit `.env` files.

| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` | Yes | PostgreSQL 16 connection string, e.g. `postgresql://app:secret@db:5432/kinara` |
| `NEXTAUTH_SECRET` | Yes | Random 32-byte string — `openssl rand -base64 32` |
| `NEXTAUTH_URL` | Yes | Canonical app URL, e.g. `https://kinara.example.gov.id` |
| `REDIS_URL` | No | Redis connection string; without it cache operations bypass Redis |
| `NEXT_PUBLIC_APP_URL` | No | Public-facing URL for client-side use |
| `NODE_ENV` | Auto | Set to `production` in the runtime image |

---

## Docker deployment

### Build image

```bash
docker build -t kinara:$(git rev-parse --short HEAD) .
```

Build stages in `Dockerfile`:

| Stage | Base | Purpose |
|---|---|---|
| `deps` | `oven/bun:1.3.14-alpine` | `bun install --frozen-lockfile` |
| `builder` | `oven/bun:1.3.14-alpine` | Generate Prisma client, build, then install production dependencies |
| `runner` | `oven/bun:1.3.14-alpine` | Runs as non-root `nextjs`; healthcheck requests `/api/health` |

### Infrastructure production/staging

```bash
POSTGRES_USER=kinara POSTGRES_PASSWORD='<secret>' POSTGRES_DB=kinara \
  docker compose --profile production up -d
docker compose --profile production down       # data persists in volumes
```

Compose tidak digunakan untuk development/test. Kedua environment tersebut memakai PostgreSQL host-local dengan database terpisah.

### Run application

```bash
docker run -d \
  --name kinara \
  -p 3000:3000 \
  --env DATABASE_URL="postgresql://app:secret@db:5432/kinara" \
  --env NEXTAUTH_SECRET="<32-byte-secret>" \
  --env NEXTAUTH_URL="https://kinara.example.gov.id" \
  kinara:<tag>
```

---

## First deploy (fresh database)

```bash
# 1. Start application. The entrypoint (scripts/docker-entrypoint.sh) runs
#    `prisma migrate deploy` first, so an empty database is migrated from zero;
#    later starts report "No pending migrations to apply".
docker run -d --name kinara ... kinara:<tag>


```

**Never run `prisma db push` or `prisma migrate dev` against production** — these bypass migration history.

---

## Deploy procedure

```mermaid
flowchart TD
    A[Merge PR to main] --> B[CI: type-check + lint + tests]
    B --> C{Pass?}
    C -->|No| D[Fix and re-push]
    C -->|Yes| E[Build Docker image]
    E --> F[Push to registry]
    F --> G[Container start: entrypoint runs prisma migrate deploy]
    G --> H[Swap application container]
    H --> I[Verify health check]
    I --> J{200 OK?}
    J -->|No| K[Rollback — see below]
    J -->|Yes| L[Done]
```

### Steps

```bash
# 1. Build and tag
IMAGE_TAG=$(git rev-parse --short HEAD)
docker build -t kinara:$IMAGE_TAG .

# 2. Push to registry
docker push registry.example.com/kinara:$IMAGE_TAG

# 3. Replace container (the entrypoint applies pending migrations before start)
docker stop kinara && docker rm kinara
docker run -d --name kinara \
  --env-file /etc/kinara/production.env \
  -p 3000:3000 \
  kinara:$IMAGE_TAG

# 4. Health check
curl -f http://localhost:3000/login || echo "FAILED"
```

> [!todo] Need input from team: Add CI/CD pipeline config (GitHub Actions workflow) once hosting target is confirmed.

---

## Rollback procedure

**Application only (no schema changes):**

```bash
docker stop kinara && docker rm kinara
docker run -d --name kinara \
  --env-file /etc/kinara/production.env \
  -p 3000:3000 \
  kinara:<PREVIOUS_TAG>
```

**With schema changes:**

Prisma does not generate automatic down migrations. Before any destructive migration:

1. Take a database backup (see below).
2. If rollback needed: restore backup, then start previous image tag.

Additive migrations (new columns/tables with defaults) are generally safe to roll back — the old app version ignores unknown columns.

---

## Database backup and restore

```bash
# Backup
pg_dump \
  --format=custom \
  --no-acl \
  --no-owner \
  -d "$DATABASE_URL" \
  -f "kinara_$(date +%Y%m%d_%H%M%S).dump"

# Restore
pg_restore \
  --no-acl \
  --no-owner \
  -d "$DATABASE_URL" \
  kinara_20260211_095118.dump
```

> [!todo] Need input from team: Define backup schedule (daily?), retention period, and offsite storage location.

---

## Health check

> [!todo] Need input from team: No `/api/health` endpoint exists yet. Recommend adding one that checks DB connectivity.

Current workaround:

```bash
curl -f http://localhost:3000/login
# Returns 200 if app is running and can serve pages
```

---

## Node.js version

The `Dockerfile` uses `oven/bun:1.3.14-alpine` for its build and runtime stages. For host tooling, `.node-version` pins Node.js 24.
