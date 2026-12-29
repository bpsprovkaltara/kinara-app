/**
 * Kontrak fail-closed semua route cron (CLAUDE.md): CRON_SECRET unset, header
 * kosong, atau secret salah → 401, dan handler tidak menjalankan pekerjaannya.
 * Daftar route sengaja eksplisit agar route cron baru ikut ditambahkan di sini.
 */
import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { invoke, type RouteHandler } from '../../utils/route-harness';

const CRON_SECRET = 'test-cron-secret-0123456789abcdef';
const original = process.env.CRON_SECRET;
const routes: Record<string, RouteHandler> = {};

beforeAll(async () => {
  Object.assign(routes, {
    'integrations/menara': (await import('@/app/api/v1/cron/integrations/menara/route')).POST,
    'notifikasi/deadline': (await import('@/app/api/v1/cron/notifikasi/deadline/route')).POST,
    'notifikasi/whatsapp': (await import('@/app/api/v1/cron/notifikasi/whatsapp/route')).POST,
    'penugasan/auto-assess': (await import('@/app/api/v1/cron/penugasan/auto-assess/route')).POST,
    'penugasan/close-cycles': (await import('@/app/api/v1/cron/penugasan/close-cycles/route')).POST,
    'penugasan/open-cycles': (await import('@/app/api/v1/cron/penugasan/open-cycles/route')).POST,
    'penugasan/release-scheduled': (await import('@/app/api/v1/cron/penugasan/release-scheduled/route')).POST,
    'uploads/cleanup': (await import('@/app/api/v1/cron/uploads/cleanup/route')).POST,
  });
});

afterAll(() => {
  if (original === undefined) delete process.env.CRON_SECRET;
  else process.env.CRON_SECRET = original;
});

describe('Route cron tanpa secret valid → 401 (temuan 10)', () => {
  it('CRON_SECRET tidak diset', async () => {
    delete process.env.CRON_SECRET;
    for (const [name, route] of Object.entries(routes)) {
      const path = `/api/v1/cron/${name}`;
      expect((await invoke(route, { method: 'POST', path, headers: { 'x-cron-secret': CRON_SECRET } })).status, name).toBe(401);
    }
  });

  it('header kosong atau secret salah', async () => {
    process.env.CRON_SECRET = CRON_SECRET;
    for (const [name, route] of Object.entries(routes)) {
      const path = `/api/v1/cron/${name}`;
      expect((await invoke(route, { method: 'POST', path })).status, `${name} tanpa header`).toBe(401);
      expect((await invoke(route, { method: 'POST', path, headers: { 'x-cron-secret': 'salah' } })).status, `${name} salah`).toBe(401);
    }
  });
});
