import { afterAll, expect, it } from 'bun:test';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { deleteAllTestData } from '../utils/delete-all-test-data';
import { TEST_DB_NAME_PATTERN } from '../utils/test-db';

const prisma = new PrismaClient();
let parent = 'cleanup_restrict_a';
let child = 'cleanup_restrict_b';

afterAll(async () => {
  await prisma.$executeRawUnsafe(`DROP TABLE IF EXISTS ${child}`);
  await prisma.$executeRawUnsafe(`DROP TABLE IF EXISTS ${parent}`);
  await prisma.$disconnect();
});

it('membersihkan tabel induk yang ditemui sebelum anak dengan foreign key RESTRICT', async () => {
  const [{ name }] = await prisma.$queryRawUnsafe<Array<{ name: string }>>('SELECT current_database() AS name');
  expect(TEST_DB_NAME_PATTERN.test(name)).toBe(true);
  await prisma.$executeRawUnsafe('CREATE TABLE cleanup_restrict_a (id integer PRIMARY KEY, parent_id integer)');
  await prisma.$executeRawUnsafe('CREATE TABLE cleanup_restrict_b (id integer PRIMARY KEY, parent_id integer)');
  const [{ tables }] = await prisma.$queryRawUnsafe<Array<{ tables: string[] }>>("SELECT array_agg(tablename::text) AS tables FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'");
  expect(tables).toContain(parent);
  expect(tables).toContain(child);
  if (tables.indexOf(parent) > tables.indexOf(child)) [parent, child] = [child, parent];
  await prisma.$executeRawUnsafe(`ALTER TABLE ${child} ADD FOREIGN KEY (parent_id) REFERENCES ${parent}(id) ON DELETE RESTRICT`);
  await prisma.$executeRawUnsafe(`INSERT INTO ${parent} (id) VALUES (1)`);
  await prisma.$executeRawUnsafe(`INSERT INTO ${child} (id, parent_id) VALUES (1, 1)`);
  await expect(deleteAllTestData(prisma)).resolves.toBeUndefined();
});
