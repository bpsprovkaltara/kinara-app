/**
 * ============================================================================
 * PRISMA CLIENT SINGLETON
 * ============================================================================
 *
 * CRITICAL: This file exports a SINGLETON instance of PrismaClient.
 * Always import prisma from THIS file, never create createPrismaClient() elsewhere.
 *
 * PURPOSE:
 * Ensures only ONE Prisma Client instance exists across the application.
 * Multiple instances cause connection pool exhaustion and performance issues.
 *
 * PROBLEM WITHOUT SINGLETON (Next.js Hot Reload):
 * ```ts
 * // ❌ BAD: Direct instantiation
 * const prisma = createPrismaClient();
 *
 * // In Next.js development:
 * // - Code changes → hot reload
 * // - File re-imports → createPrismaClient()
 * // - Previous client still exists in memory
 * // - Result: Connection pool exhausted after ~10 reloads
 * // - Error: "Can't reach database server... Too many connections"
 * ```
 *
 * SOLUTION: Global Singleton Pattern
 * - Store client on globalThis (persists across hot reloads)
 * - Reuse existing client if present
 * - Only create new client on first import
 *
 * CONNECTION POOLING:
 * Prisma maintains a connection pool to PostgreSQL.
 * Default pool size: 10 connections (configurable via DATABASE_URL)
 * Pool is shared across all queries using this client instance.
 *
 * USAGE THROUGHOUT CODEBASE:
 * ```ts
 * // ✅ CORRECT: Import singleton
 * import { prisma } from '@/infrastructure/database/prisma/client';
 *
 * // Use in API routes
 * const users = await prisma.user.findMany();
 *
 * // Use in repositories
 * class PrismaIKURepository {
 *   constructor(private prisma: PrismaClient) {}
 * }
 * const repo = new PrismaIKURepository(prisma);
 *
 * // Use in transactions
 * await prisma.$transaction(async (tx) => {
 *   await tx.user.create({...});
 *   await tx.pegawai.create({...});
 * });
 * ```
 *
 * LOGGING CONFIGURATION:
 * - Development: Log queries, errors, warnings (for debugging)
 * - Production: Log only errors (performance, avoid log pollution)
 *
 * LOG LEVELS:
 * - 'query': All SQL queries (shows what Prisma generates)
 * - 'info': Lifecycle events (connection, migration)
 * - 'warn': Non-fatal warnings (slow queries)
 * - 'error': Errors (connection failures, constraint violations)
 *
 * ENVIRONMENT-BASED BEHAVIOR:
 * - Development/Test: Client stored on globalThis (survives hot reload)
 * - Production: New client each deployment (no hot reload in production)
 *
 * DATABASE CONNECTION:
 * Connection string from DATABASE_URL environment variable:
 * ```
 * DATABASE_URL="postgresql://user:password@localhost:5432/dbname?schema=public&connection_limit=10"
 * ```
 *
 * GRACEFUL SHUTDOWN:
 * In production, should disconnect on process termination:
 * ```ts
 * process.on('beforeExit', async () => {
 *   await prisma.$disconnect();
 * });
 * ```
 * Next.js handles this automatically for serverless functions.
 *
 * TESTING:
 * For tests, can override with test database:
 * ```ts
 * // test-setup.ts
 * process.env.DATABASE_URL = "postgresql://...test-db";
 * const prisma = createPrismaClient(); // Separate test client
 * ```
 *
 * TRANSACTIONS:
 * Use this client for transactions:
 * ```ts
 * await prisma.$transaction(async (tx) => {
 *   // Pass 'tx' to repositories instead of 'prisma'
 *   const rkJptRepo = new PrismaRKJPTRepository(tx);
 *   const ikiJptRepo = new PrismaIKIJPTRepository(tx);
 *
 *   const rkJpt = await rkJptRepo.create({...});
 *   await ikiJptRepo.create({ rkJptId: rkJpt.id, ... });
 * });
 * ```
 */

import { PrismaClient } from './generated-client';
import { PrismaPg } from '@prisma/adapter-pg';

/**
 * Pabrik PrismaClient (Prisma 7 wajib driver adapter).
 * Dipakai singleton aplikasi dan dipakai ulang test/script/seed yang butuh
 * koneksi sendiri ke database tertentu (mis. kinara_test).
 */
export function createPrismaClient(
  connectionString: string = process.env.DATABASE_URL!,
): PrismaClient {
  return new PrismaClient({
    adapter: new PrismaPg({ connectionString }),
    log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
  });
}

/**
 * Global Type Extension
 *
 * Extends the globalThis type to include optional prisma property.
 * This allows TypeScript to accept globalThis.prisma without errors.
 *
 * globalThis is a standard JavaScript object available everywhere.
 * It's like window in browsers, but works in Node.js too.
 */
const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

/**
 * Prisma Client Singleton Export
 *
 * PATTERN: Nullish Coalescing (??)
 * - If globalForPrisma.prisma exists → use it (reuse)
 * - If undefined → create createPrismaClient()
 *
 * FIRST IMPORT (cold start):
 * - globalForPrisma.prisma is undefined
 * - Creates new PrismaClient with logging config
 * - In dev mode, stores on globalForPrisma.prisma
 *
 * SUBSEQUENT IMPORTS (hot reload in dev):
 * - globalForPrisma.prisma exists
 * - Reuses existing client
 * - No new connections opened
 *
 * LOGGING OPTIONS:
 * - Development: ['query', 'error', 'warn']
 *   Shows all SQL queries in console for debugging
 *   Example output:
 *   ```
 *   prisma:query SELECT "id", "email" FROM "users" WHERE "email" = $1
 *   prisma:query Parameters: ['user@example.com']
 *   ```
 *
 * - Production: ['error']
 *   Only logs errors to avoid performance overhead
 *   Production logs should go to monitoring service (Sentry, etc.)
 *
 * OTHER PRISMACLIENT OPTIONS (not used here):
 * ```ts
 * new PrismaClient({
 *   log: ['query', 'info', 'warn', 'error'],
 *   errorFormat: 'pretty', // or 'minimal', 'colorless'
 *   datasources: {
 *     db: {
 *       url: process.env.DATABASE_URL
 *     }
 *   }
 * })
 * ```
 */
export const prisma = globalForPrisma.prisma ?? createPrismaClient();

/**
 * Global Storage (Development Only)
 *
 * In non-production environments, store the client on globalThis.
 * This preserves the instance across Next.js hot reloads.
 *
 * WHEN THIS RUNS:
 * - First import: Creates client, stores on globalForPrisma.prisma
 * - Hot reload: Code re-runs, but globalForPrisma.prisma exists → skip creation
 *
 * WHY NOT IN PRODUCTION:
 * - Production doesn't have hot reload
 * - Each deployment gets fresh process
 * - No need to persist across reloads
 * - Serverless functions get new instance per cold start anyway
 *
 * MEMORY LEAK PREVENTION:
 * Without this, each hot reload creates orphaned PrismaClient:
 * - Old client still in memory (with open connections)
 * - New client also in memory
 * - After 10 reloads: 10 clients × 10 connections = 100 connections
 * - PostgreSQL default max connections: 100
 * - Result: Connection pool exhausted
 */
if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}

/**
 * Default Export
 *
 * Provides both named export (prisma) and default export.
 * Both reference the same singleton instance.
 *
 * IMPORT STYLES (both work):
 * ```ts
 * import { prisma } from '@/infrastructure/database/prisma/client';
 * import prisma from '@/infrastructure/database/prisma/client';
 * ```
 *
 * RECOMMENDATION: Use named export for consistency.
 */
export default prisma;

/**
 * ============================================================================
 * USAGE PATTERNS
 * ============================================================================
 *
 * 1. BASIC QUERIES:
 * ```ts
 * import { prisma } from '@/infrastructure/database/prisma/client';
 *
 * const users = await prisma.user.findMany();
 * const user = await prisma.user.findUnique({ where: { id: '...' } });
 * await prisma.user.create({ data: { email: '...', password: '...' } });
 * ```
 *
 * 2. REPOSITORY INJECTION:
 * ```ts
 * import { prisma } from '@/infrastructure/database/prisma/client';
 * import { PrismaIKURepository } from '@/infrastructure/database/repositories/PrismaIKURepository';
 *
 * const repo = new PrismaRKJPTRepository(prisma);
 * const rkJpts = await repo.findAll({ organizationId: '...' });
 * ```
 *
 * 3. TRANSACTIONS:
 * ```ts
 * await prisma.$transaction(async (tx) => {
 *   const rkJpt = await tx.rKJPT.create({ data: {...} });
 *   await tx.iKIJPT.create({ data: { rkJptId: rkJpt.id, ... } });
 *   // All or nothing - both succeed or both rollback
 * });
 * ```
 *
 * 4. INTERACTIVE TRANSACTIONS (with isolation level):
 * ```ts
 * await prisma.$transaction(
 *   async (tx) => {
 *     const iku = await tx.iKU.findUnique({ where: { id: '...' } });
 *     await tx.iKU.update({ where: { id: iku.id }, data: { target: 100 } });
 *   },
 *   {
 *     isolationLevel: 'Serializable',
 *     maxWait: 5000,
 *     timeout: 10000,
 *   }
 * );
 * ```
 *
 * 5. RAW SQL (when needed):
 * ```ts
 * const result = await prisma.$queryRaw`
 *   SELECT * FROM iku
 *   WHERE target > ${threshold}
 * `;
 * ```
 *
 * 6. MIDDLEWARE (global hooks):
 * ```ts
 * prisma.$use(async (params, next) => {
 *   const before = Date.now();
 *   const result = await next(params);
 *   const after = Date.now();
 *   console.log(`Query ${params.model}.${params.action} took ${after - before}ms`);
 *   return result;
 * });
 * ```
 *
 * 7. CONNECTION MANAGEMENT:
 * ```ts
 * // Connect explicitly (usually automatic)
 * await prisma.$connect();
 *
 * // Disconnect on shutdown
 * await prisma.$disconnect();
 *
 * // Check connection
 * await prisma.$queryRaw`SELECT 1`;
 * ```
 */

/**
 * ============================================================================
 * TROUBLESHOOTING
 * ============================================================================
 *
 * ERROR: "Can't reach database server"
 * - Check DATABASE_URL in .env
 * - Verify PostgreSQL is running (docker-compose up -d)
 * - Check network/firewall
 *
 * ERROR: "Too many connections"
 * - Multiple PrismaClient instances created
 * - Always import from this file (singleton)
 * - Restart Next.js dev server
 * - Check for PrismaClient() in other files
 *
 * ERROR: "Unknown argument: `log`"
 * - Prisma Client not generated
 * - Run: npm run db:generate
 *
 * ERROR: "Unique constraint failed"
 * - Database constraint violation
 * - Check schema.prisma @@unique and @unique directives
 * - Handle in use case or API layer
 *
 * SLOW QUERIES:
 * - Enable query logging (development mode)
 * - Add database indexes for frequently queried columns
 * - Use SELECT specific fields instead of SELECT *
 * - Consider pagination for large result sets
 *
 * CONNECTION POOL EXHAUSTED:
 * - Increase connection_limit in DATABASE_URL
 * - Default: 10, can increase to 20-50
 * - Example: DATABASE_URL="postgresql://...?connection_limit=20"
 * - Monitor with: SELECT count(*) FROM pg_stat_activity;
 *
 * MIGRATIONS:
 * - Run migrations: npm run db:migrate
 * - Check status: npx prisma migrate status
 * - Reset database: npx prisma migrate reset (DANGER: deletes all data)
 * - Generate client after schema changes: npm run db:generate
 */
