/**
 * Guard seed (TESTING.md workspace §4): seed hanya boleh menulis ke DB dev
 * utama `kinara`, DB dev worktree `*_dev`, atau DB uji `*_test`, dan tidak
 * pernah saat `NODE_ENV=production`.
 */
const ALLOWED_DB_NAME = /^(kinara|[a-z0-9_]+_dev|[a-z0-9_]+_test)$/;

export function assertSeedTarget(
  databaseUrl: string | undefined,
  nodeEnv: string | undefined = process.env.NODE_ENV,
): string {
  if (nodeEnv === 'production') {
    throw new Error('Seed ditolak: NODE_ENV=production');
  }
  if (!databaseUrl) throw new Error('Seed ditolak: DATABASE_URL kosong');
  const name = decodeURIComponent(new URL(databaseUrl).pathname.replace(/^\//, ''));
  if (!ALLOWED_DB_NAME.test(name)) {
    throw new Error(`Seed ditolak: database "${name}" bukan kinara, *_dev, atau *_test`);
  }
  return name;
}
