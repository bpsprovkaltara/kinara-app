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
| `REDIS_URL` | No | Redis connection string (reserved, unused in app code) |
| `NEXT_PUBLIC_APP_URL` | No | Public-facing URL for client-side use |
| `NODE_ENV` | Auto | Set to `production` by `npm start` |

---

## Docker deployment

### Build image

```bash
docker build -t kinara:$(git rev-parse --short HEAD) .
```

Three-stage build in `Dockerfile`:

| Stage | Base | Purpose |
|---|---|---|
| `deps` | `node:22-alpine` | `npm ci` — install all deps |
| `builder` | `node:22-alpine` | `npm run build`, then `npm prune --omit=dev` |
| `runner` | `node:22-alpine` | Minimal image. Runs as non-root `nextjs` (uid 1001) |

### Infrastructure production/staging

```bash
POSTGRES_USER=kinara POSTGRES_PASSWORD='<secret>' POSTGRES_DB=kinara \
  docker compose --profile production up -d
docker compose --profile production down       # data persists in volumes
docker compose --profile production down -v    # destructive: removes volumes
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
# 1. Apply all migrations (non-interactive, safe for production)
docker run --rm --env-file .env kinara:<tag> npx prisma migrate deploy

# 2. Start application
docker run -d --name kinara ... kinara:<tag>

# 3. (Staging only) Seed sample data
docker run --rm --env-file .env kinara:<tag> npx tsx prisma/seed.ts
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
    F --> G[prisma migrate deploy on target DB]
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

# 3. Run migration against production DB
docker run --rm --env-file /etc/kinara/production.env \
  kinara:$IMAGE_TAG npx prisma migrate deploy

# 4. Replace container
docker stop kinara && docker rm kinara
docker run -d --name kinara \
  --env-file /etc/kinara/production.env \
  -p 3000:3000 \
  kinara:$IMAGE_TAG

# 5. Health check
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

Requires **Node.js 22 LTS**. The `Dockerfile` pins `node:22-alpine`. Confirm with `node --version` for non-Docker deployments.
