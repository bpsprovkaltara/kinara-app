/**
 * Cakupan berkas untuk gate coverage. Daftar yang sama dulu hidup di
 * `vitest.config.ts` (`coverage.include`/`exclude`): `src/**` dan `proxy.ts`,
 * tanpa client Prisma hasil `prisma generate` dan berkas deklarasi tipe.
 */
export const COVERAGE_EXCLUDE = ['src/infrastructure/database/prisma/generated-client/'];

export const dalamCakupan = (berkas: string): boolean =>
  (berkas.startsWith('src/') || berkas === 'proxy.ts') &&
  /\.(ts|tsx|js|jsx|mjs|cjs)$/.test(berkas) &&
  !berkas.endsWith('.d.ts') &&
  !COVERAGE_EXCLUDE.some((e) => berkas.startsWith(e));
