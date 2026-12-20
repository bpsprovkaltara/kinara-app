import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it, mock } from 'bun:test';
import { resolve } from 'node:path';
import { invoke, sessionFor, type RouteHandler } from '../../utils/route-harness';

const actor = {
  role: 'AUDITOR',
  id: randomUUID(),
  userId: randomUUID(),
  nip: '990000000000000001',
  unitKerja: { id: randomUUID(), code: 'AUDIT', name: 'Unit Auditor Uji' },
};

mock.module('@/infrastructure/auth/auth', () => ({ auth: async () => sessionFor(actor) }));

const apiRoot = resolve(import.meta.dir, '../../../src/app/api/v1');
const mutations = ['POST', 'PUT', 'PATCH', 'DELETE'] as const;
const contextId = randomUUID();
const domainRoutes = Array.from(new Bun.Glob('**/route.ts').scanSync({ cwd: apiRoot }))
  // Autentikasi dan cron memakai session/identitas layanan tersendiri.
  .filter((route) => !route.startsWith('auth/') && !route.startsWith('cron/'))
  .filter((route) => /^export (?:async )?(?:function|const) (POST|PUT|PATCH|DELETE)\b/m
    .test(readFileSync(resolve(apiRoot, route), 'utf8')))
  .sort();

describe('Akses tulis AUDITOR pada API v1', () => {
  it.each(domainRoutes)('%s mengembalikan 403 untuk setiap metode tulis', async (route) => {
    const handlers = await import(resolve(apiRoot, route)) as Partial<Record<typeof mutations[number], RouteHandler>>;
    const params: Record<string, string> = {};
    const path = '/api/v1/' + route.replace(/\/route\.ts$/, '').replace(/\[([^\]]+)\]/g, (_, key: string) => {
      params[key] = contextId;
      return contextId;
    });

    for (const method of mutations) {
      const handler = handlers[method];
      if (!handler) continue;
      const response = await invoke(handler, { method, path, params, body: {} });
      expect(response.status).toBe(403);
      expect(response.json.error).toBe('AUDITOR hanya memiliki akses baca');
    }
  });
});
