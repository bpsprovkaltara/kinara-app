# Runbook

Incident response playbooks and operational procedures for Kinara.

> [!todo] Need input from team: Fill in on-call contacts, monitoring URLs, and alert thresholds once infrastructure is confirmed.

---

## On-call contacts

| Role | Contact |
|---|---|
| Primary engineer | > [!todo] |
| Secondary / escalation | > [!todo] |
| Database admin | > [!todo] |

---

## Monitoring

> [!todo] Need input from team: Add links to dashboards, log aggregator, and uptime monitor once infrastructure is set up.

Manual checks until monitoring exists:

```bash
# Application
curl -f http://localhost:3000/login

# Container status
docker ps --filter name=kinara

# Recent logs
docker logs kinara --tail 100

# Database connectivity
psql "$DATABASE_URL" -c "SELECT 1;"

# Disk
df -h
```

---

## Severity levels

| Level | Description | Target response |
|---|---|---|
| P1 — Critical | App down, all users affected | Immediate |
| P2 — High | Core feature broken (login, task CRUD) | < 1 hour |
| P3 — Medium | Non-core feature broken, workaround exists | < 4 hours |
| P4 — Low | Minor / cosmetic | Next business day |

---

## Playbook: application not responding (P1)

Symptoms: HTTP timeout, 502/503, port 3000 unreachable.

```bash
# Check container
docker ps --filter name=kinara

# Check crash reason
docker logs kinara --tail 200

# Restart
docker restart kinara

# Verify
curl -f http://localhost:3000/login && echo "OK"
```

If still failing — check DB:

```bash
psql "$DATABASE_URL" -c "SELECT 1;"
```

If DB unreachable: see [database unreachable](#playbook-database-unreachable-p1).

If container keeps crashing — roll back:

```bash
docker stop kinara && docker rm kinara
docker run -d --name kinara \
  --env-file /etc/kinara/production.env \
  -p 3000:3000 \
  kinara:<PREVIOUS_TAG>
```

---

## Playbook: database unreachable (P1)

Symptoms: `PrismaClientInitializationError`, all API routes return 500.

```bash
# Check container
docker ps --filter name=kinara_postgres
docker logs kinara_postgres --tail 100

# Restart
docker restart kinara_postgres

# Verify
psql "$DATABASE_URL" -c "SELECT 1;"

# Restart app to re-establish connection pool
docker restart kinara
```

If disk is full:

```bash
df -h
# Free space or expand volume, then restart containers
```

---

## Playbook: login not working (P2)

Symptoms: Login page loads, credentials always rejected.

```bash
# Test known-good credentials
curl -X POST http://localhost:3000/api/auth/callback/credentials \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@kinara.dev","password":"admin"}'

# Confirm NEXTAUTH_SECRET is set
docker exec kinara env | grep NEXTAUTH

# Confirm NEXTAUTH_URL matches actual domain (mismatch breaks JWT cookie)
docker exec kinara env | grep NEXTAUTH_URL

# Check user active status
psql "$DATABASE_URL" -c \
  "SELECT id, email, is_active, deleted_at FROM users WHERE email = 'user@example.com';"
```

---

## Playbook: high API error rate (P2)

Symptoms: Many 500 responses, users reporting broken features.

```bash
# Recent errors
docker logs kinara --tail 500 | grep -i error

# Prisma errors (schema mismatch after bad migration)
docker logs kinara --tail 500 | grep -i prisma

# DB reachable?
psql "$DATABASE_URL" -c "SELECT COUNT(*) FROM users;"

# Migration status
psql "$DATABASE_URL" -c \
  "SELECT migration_name, finished_at FROM _prisma_migrations ORDER BY finished_at DESC LIMIT 5;"
```

If bad migration: see [rollback in deployment.md](./deployment.md#rollback-procedure).

---

## Playbook: slow API responses (P3)

```bash
# Long-running queries
psql "$DATABASE_URL" -c \
  "SELECT pid, now() - query_start AS duration, left(query, 80) AS query
   FROM pg_stat_activity
   WHERE (now() - query_start) > interval '5 seconds'
   AND state = 'active';"

# Kill a specific query if needed
psql "$DATABASE_URL" -c "SELECT pg_cancel_backend(<pid>);"

# Sequential scan check — tables missing indexes
psql "$DATABASE_URL" -c \
  "SELECT relname, seq_scan, idx_scan
   FROM pg_stat_user_tables
   ORDER BY seq_scan DESC LIMIT 10;"
```

For index recommendations see [database.md](./database.md#recommended-indexes-not-yet-added).

---

## Playbook: disk space low (P3)

```bash
du -sh /var/lib/docker/volumes/*

psql "$DATABASE_URL" -c \
  "SELECT pg_size_pretty(pg_database_size(current_database())) AS db_size;"

# Remove old Docker images (older than 30 days)
docker image prune -a --filter "until=720h"
```

---

## Routine operations

### Create database backup

```bash
pg_dump \
  --format=custom \
  --no-acl \
  --no-owner \
  -d "$DATABASE_URL" \
  -f "kinara_$(date +%Y%m%d_%H%M%S).dump"
```

### Apply migration (production)

```bash
# Check status first
docker run --rm --env-file /etc/kinara/production.env \
  kinara:<tag> npx prisma migrate status

# Apply
docker run --rm --env-file /etc/kinara/production.env \
  kinara:<tag> npx prisma migrate deploy
```

### Disable a user account

```bash
psql "$DATABASE_URL" -c \
  "UPDATE users SET is_active = false WHERE email = 'user@example.com';"
```

Takes effect at next login. Existing JWT tokens expire naturally after 30 days.

### Audit trail lookup

Prototype (ADR 0003) saat ini mengisi `activity_logs` untuk mutasi Pegawai.
Entity lain masih kosong sampai rollout. Ganti `entity_type` sesuai entity
yang sudah di-wire (`pegawai`, nanti `aktivitas`, dll.).

```bash
psql "$DATABASE_URL" -c \
  "SELECT verb, field, old_value, new_value, created_at
   FROM activity_logs
   WHERE entity_type = 'pegawai' AND entity_id = '<uuid>'
   ORDER BY created_at DESC LIMIT 20;"
```

---

## Post-incident review checklist

After any P1 or P2 incident:

- [ ] Timeline documented: detected, resolved, actions taken
- [ ] Root cause identified
- [ ] Fix applied and verified in production
- [ ] Follow-up tasks created to prevent recurrence
- [ ] This runbook updated if a new scenario was encountered
