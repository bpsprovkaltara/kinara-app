# Kinara incident runbook

Deployment, backups and rollback are covered in [deployment](deployment.md) and [Coolify deployment](deployment-coolify.md). Operator-maintained on-call contacts, monitoring URLs and alert thresholds are not set in this repository.

## Initial checks

Use the host's actual container name and verified connection settings. Avoid printing credentials, tokens or personal data.

```bash
curl --fail --silent --show-error http://localhost:3000/api/health
docker ps --filter name=kinara
docker logs kinara --tail 100
psql "$DATABASE_URL" -c 'SELECT 1;'
df -h
```

Treat full outage or data-integrity incidents as urgent; prioritize the affected service and establish an incident owner. The operator maintains severity definitions and response targets.

## Application unavailable

Inspect application and database health, container logs, disk capacity and recent deployment/migration changes. Confirm the host's actual deployment topology before restarting any service. If the issue followed a deploy, assess schema compatibility and use the documented rollback procedure; do not replace a container without preserving its environment, mounts and secrets.

## Database unavailable

Check connectivity from the application host, database service health, connection limits and disk space. PostgreSQL may be a separately managed resource rather than a local container. Escalate to its operator; do not reset or modify the production schema to diagnose connectivity.

## Login fails

Verify the configured public/auth URLs, secret availability, database health and status of a known test account without exposing credentials. Do not print environment variables or put passwords in shell history. Review authentication errors in redacted logs.

When Accounts SSO is active and Accounts is unreachable, an emergency local admin can sign in through **Akses admin darurat** (`/login?local=1`). Remember that switching `ACCOUNTS_SSO_ENABLED=false` does not assign known passwords to accounts auto-created by Menara sync; see the SSO rollback and password-reset steps in [Coolify deployment](deployment-coolify.md#accounts-sso) before turning SSO off.

## API errors or slow responses

Review recent redacted application logs and health. Check database reachability and migration status through the deployment tooling. For slow queries, inspect activity and indexes with the database operator; canceling queries or modifying indexes requires an explicit operational decision. See [database](database.md).

## Low disk space

Check filesystem and volume usage. Identify safe retention and expansion options with the operator; do not indiscriminately prune Docker images or volumes. Preserve uploaded files and database backups.

## Backup and recovery

Maintain encrypted database backups and upload-volume backups in separate storage; test restore in an isolated environment. The operator maintains actual locations, retention and restore access. Confirm backup freshness and migration compatibility before a rollback; migrations may not be backward-compatible.

## Post-incident review

Record a timeline, impact, root cause, verified fix and follow-up actions. Update this runbook when the incident reveals a reproducible operational gap; keep credentials and personal information out of the record.
