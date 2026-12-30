/**
 * Server Kinara kedua dengan SSO aktif, memakai build dan DB E2E yang disiapkan `e2e-server.sh`.
 * Bawaannya Accounts tiruan; `E2E_ACCOUNTS_URL` + `E2E_ACCOUNTS_SECRET` menunjuk Accounts
 * sungguhan yang sudah mengenal klien `kinara` dan akun Google uji di bawah.
 */
import { CLIENT_ID, CLIENT_SECRET, startFakeAccounts } from '../tests/utils/fake-accounts';
import { databaseUrl, loadEnvTest, testDatabaseNames, testServerUrl, worktreeSlug } from '../tests/utils/test-db';

loadEnvTest();
const dbServer = testServerUrl();
if (!dbServer) throw new Error('TEST_DATABASE_URL wajib diisi untuk E2E; lihat docs/testing.md');
process.env.DATABASE_URL = databaseUrl(dbServer, testDatabaseNames(worktreeSlug(), '_e2e').run);

const MENARA_ID = 'menara-uji-pegawai';
const { prisma } = await import('../src/infrastructure/database/prisma/client');
await prisma.pegawai.updateMany({ where: { email: 'pegawai2@test.local' }, data: { menaraPegawaiId: MENARA_ID } });
await prisma.$disconnect();

const accountsUrl =
  process.env.E2E_ACCOUNTS_URL ??
  (
    await startFakeAccounts({
      'google-pegawai': { sub: 'pegawai', menara_id: MENARA_ID },
      'google-tanpa-akses': { sub: 'tanpa-akses', menara_id: 'menara-uji-tidak-dikenal' },
    })
  ).origin;

const server = Bun.spawn(['bun', 'run', 'start', '--port', process.env.PORT!, '--hostname', '127.0.0.1'], {
  env: {
    ...process.env,
    ACCOUNTS_SSO_ENABLED: 'true',
    ACCOUNTS_URL: accountsUrl,
    ACCOUNTS_CLIENT_ID: CLIENT_ID,
    ACCOUNTS_CLIENT_SECRET: process.env.E2E_ACCOUNTS_SECRET ?? CLIENT_SECRET,
    ACCOUNTS_ALLOW_PASSWORD_LOGIN: 'emergency_only',
  },
  stdio: ['ignore', 'inherit', 'inherit'],
});
process.exit(await server.exited);
