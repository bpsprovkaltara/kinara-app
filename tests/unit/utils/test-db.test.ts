import { describe, expect, it } from 'bun:test';
import {
  assertTestDatabaseName,
  databaseUrl,
  prepareTestDatabase,
  testDatabaseNames,
  testServerUrl,
  worktreeSlug,
  type AdminClient,
} from '../../utils/test-db';

describe('guard DB uji', () => {
  it('nama wajib berakhiran _test dan aman', () => {
    expect(assertTestDatabaseName('kinara_main_test')).toBe('kinara_main_test');
    for (const name of ['kinara', 'kinara_dev', 'kinara_test; DROP', 'Suaraku_test', 'x_test_']) {
      expect(() => assertTestDatabaseName(name)).toThrow(/ditolak/);
    }
    expect(() => assertTestDatabaseName(`${'x'.repeat(59)}_test`)).toThrow(/63 karakter/);
  });

  it('server uji hanya lokal, tanpa override host', () => {
    expect(testServerUrl({})).toBeNull();
    expect(testServerUrl({ TEST_DATABASE_URL: 'postgresql://u@localhost:5432/' })?.hostname).toBe('localhost');
    expect(() => testServerUrl({ TEST_DATABASE_URL: 'postgresql://u@db.example.com:5432/' })).toThrow(/localhost/);
    expect(() => testServerUrl({ TEST_DATABASE_URL: 'postgresql://u@localhost:5432/?host=prod' })).toThrow(/localhost/);
    expect(() => testServerUrl({ TEST_DATABASE_URL: 'mysql://u@localhost/' })).toThrow(/postgresql/);
  });

  it('nama turunan slug dan URL tidak pernah keluar dari pola', () => {
    expect(testDatabaseNames('fitur_x')).toEqual({ template: 'kinara_fitur_x_tmpl_test', run: 'kinara_fitur_x_test' });
    expect(testDatabaseNames('main', '_e2e').run).toBe('kinara_main_e2e_test');
    expect(databaseUrl(new URL('postgresql://u@localhost:5432/'), 'kinara_main_test')).toBe(
      'postgresql://u@localhost:5432/kinara_main_test',
    );
    expect(() => databaseUrl(new URL('postgresql://u@localhost:5432/'), 'kinara')).toThrow(/ditolak/);
  });

  it('TEST_DB_SLUG menimpa slug worktree', () => {
    expect(worktreeSlug('/tmp', { TEST_DB_SLUG: 'Fitur-Baru' })).toBe('fitur_baru');
  });

  it('slug tidak aman ditolak sebelum query pertama', async () => {
    const sql: string[] = [];
    const admin: AdminClient = { query: async (q) => (sql.push(q), { rows: [] }) };
    await expect(
      prepareTestDatabase({ server: new URL('postgresql://u@localhost/'), slug: 'a-b', admin, hash: 'h', migrate: () => {} }),
    ).rejects.toThrow(/ditolak/);
    expect(sql).toEqual([]);
  });

  it('templat dimigrasikan hanya saat hash berubah; DB run selalu dibuat ulang dari templat', async () => {
    let comment: string | undefined;
    const sql: string[] = [];
    const admin: AdminClient = {
      query: async (q) => {
        sql.push(q);
        const set = q.match(/COMMENT ON DATABASE .* IS '(.*)'/);
        if (set) comment = set[1];
        return { rows: q.startsWith('SELECT') && comment ? [{ comment }] : [] };
      },
    };
    let migrations = 0;
    const opts = { server: new URL('postgresql://u@localhost/'), slug: 'main', admin, migrate: () => void migrations++ };

    await prepareTestDatabase({ ...opts, hash: 'h1' });
    const url = await prepareTestDatabase({ ...opts, hash: 'h1' });
    expect(migrations).toBe(1);
    await prepareTestDatabase({ ...opts, hash: 'h2' });
    expect(migrations).toBe(2);
    expect(url).toBe('postgresql://u@localhost/kinara_main_test');
    expect(sql.filter((q) => q.includes('TEMPLATE "kinara_main_tmpl_test"'))).toHaveLength(3);
  });

  it('dua slug menghasilkan dua DB run dan dua templat terpisah', async () => {
    const sql: string[] = [];
    const admin: AdminClient = { query: async (q) => (sql.push(q), { rows: [] }) };
    const opts = { server: new URL('postgresql://u@localhost/'), admin, hash: 'h', migrate: () => {} };
    const a = await prepareTestDatabase({ ...opts, slug: 'fitur_a' });
    const b = await prepareTestDatabase({ ...opts, slug: 'fitur_b' });
    expect(a).toBe('postgresql://u@localhost/kinara_fitur_a_test');
    expect(b).toBe('postgresql://u@localhost/kinara_fitur_b_test');
    expect(sql).toContain('CREATE DATABASE "kinara_fitur_a_test" TEMPLATE "kinara_fitur_a_tmpl_test"');
    expect(sql).toContain('CREATE DATABASE "kinara_fitur_b_test" TEMPLATE "kinara_fitur_b_tmpl_test"');
  });
});
