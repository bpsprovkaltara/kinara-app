/**
 * Klien new-reminder: satu penerima vs batch, pemetaan galat, dan config yang mati bila tidak lengkap.
 */
import { afterEach, describe, expect, it } from 'bun:test';
import { readNewReminderConfig } from '@/infrastructure/new-reminder/config';
import { NewReminderHttpClient } from '@/infrastructure/new-reminder/NewReminderHttpClient';

type Call = { url: string; init: RequestInit; body: any };

function clientWith(respond: () => Response | Promise<Response>) {
  const calls: Call[] = [];
  const fetchImpl = (async (url: URL, init: RequestInit) => {
    calls.push({ url: String(url), init, body: JSON.parse(String(init.body)) });
    return respond();
  }) as unknown as typeof fetch;
  return { calls, client: new NewReminderHttpClient({ baseUrl: 'https://wa.example', apiKey: 'kunci', fetchImpl }) };
}
const message = (n: number) => ({ menaraPegawaiId: `m-${n}`, text: 'Halo', topic: 'Topik', idempotencyKey: `kinara:whatsapp:${n}:uji` });
const json = (body: unknown, status = 200) => () => Response.json(body, { status });

describe('NewReminderHttpClient', () => {
  it('satu penerima lewat /notifications dengan kunci API dan tanpa mengikuti redirect', async () => {
    const { calls, client } = clientWith(json({ ok: true, notification: { id: 'n1', status: 'QUEUED' } }, 202));
    expect(await client.send([message(1)])).toEqual([{ kind: 'ACCEPTED', notificationId: 'n1', status: 'ACCEPTED', reason: null }]);
    expect(calls[0].url).toBe('https://wa.example/api/v1/notifications');
    expect(calls[0].init).toMatchObject({ redirect: 'error', headers: { Authorization: 'Bearer kunci' } });
    expect(calls[0].body).toEqual({
      recipient: { menaraPegawaiId: 'm-1' }, message: 'Halo', topic: 'Topik', priority: 'urgent', idempotencyKey: 'kinara:whatsapp:1:uji',
    });
  });

  it('banyak penerima lewat /batch; hasil dicocokkan dengan indeks, bukan urutan', async () => {
    const { calls, client } = clientWith(json({ ok: true, results: [
      { index: 2, ok: false, error: 'unknown_user' },
      { index: 0, ok: true, notification: { id: 'n0', status: 'FAILED', lastError: 'nomor 62812 salah' }, deduplicated: true },
      { index: 1, ok: false, error: 'recipient_missing_phone' },
    ] }));
    expect(await client.send([message(0), message(1), message(2), message(3)])).toEqual([
      // Teks bebas dari gateway tidak ikut tersimpan.
      { kind: 'ACCEPTED', notificationId: 'n0', status: 'FAILED', reason: 'unknown_error' },
      { kind: 'REJECTED', reason: 'recipient_missing_phone' },
      { kind: 'RETRY', reason: 'unknown_user' },
      { kind: 'RETRY', reason: 'unknown_response' },
    ]);
    expect(calls[0].url).toBe('https://wa.example/api/v1/notifications/batch');
    expect(calls[0].body.items.map((item: any) => item.idempotencyKey)).toEqual([0, 1, 2, 3].map((n) => `kinara:whatsapp:${n}:uji`));
  });

  it.each([
    ['400 tetap', json({ error: 'recipient_missing_phone' }, 400), { kind: 'REJECTED', reason: 'recipient_missing_phone' }],
    ['400 sementara', json({ error: 'unknown_user' }, 400), { kind: 'RETRY', reason: 'unknown_user' }],
    ['401', json({ error: 'invalid_api_key' }, 401), { kind: 'RETRY', reason: 'invalid_api_key' }],
    ['502 bukan JSON', () => new Response('<html>', { status: 502 }), { kind: 'RETRY', reason: 'gateway_unreachable' }],
    ['200 tidak dikenal', json({ ok: true }), { kind: 'RETRY', reason: 'unknown_response' }],
    ['jaringan putus', () => { throw new Error('ECONNREFUSED'); }, { kind: 'RETRY', reason: 'gateway_unreachable' }],
  ])('%s', async (_name, respond, expected) => {
    expect(await clientWith(respond as () => Response).client.send([message(1)])).toEqual([expected] as never);
  });

  it('permintaan batch yang gagal seluruhnya memberi satu hasil per pesan', async () => {
    const outcomes = await clientWith(json({ error: 'server' }, 500)).client.send([message(1), message(2)]);
    expect(outcomes).toEqual([{ kind: 'RETRY', reason: 'server' }, { kind: 'RETRY', reason: 'server' }]);
    expect((await clientWith(json({ ok: true })).client.send([message(1), message(2)])).length).toBe(2);
  });
});

describe('readNewReminderConfig', () => {
  const KEYS = ['NEW_REMINDER_BASE_URL', 'NEW_REMINDER_API_KEY', 'NEW_REMINDER_WEBHOOK_SECRET'] as const;
  const original = KEYS.map((key) => process.env[key]);
  const originalNodeEnv = process.env.NODE_ENV;
  const set = (values: string[]) => KEYS.forEach((key, i) => { process.env[key] = values[i]; });
  afterEach(() => {
    KEYS.forEach((key, i) => { if (original[i] === undefined) delete process.env[key]; else process.env[key] = original[i]; });
    (process.env as Record<string, string | undefined>).NODE_ENV = originalNodeEnv;
  });

  it('mati bila satu nilai kosong atau URL tidak sah', () => {
    set(['https://wa.example', 'kunci', '']);
    expect(readNewReminderConfig()).toBeNull();
    set(['bukan url', 'kunci', 'rahasia']);
    expect(readNewReminderConfig()).toBeNull();
    set([' https://wa.example ', 'kunci', 'rahasia']);
    expect(readNewReminderConfig()).toEqual({ baseUrl: 'https://wa.example', apiKey: 'kunci', webhookSecret: 'rahasia' });
  });

  it('menolak HTTP biasa di production', () => {
    set(['http://wa.example', 'kunci', 'rahasia']);
    expect(readNewReminderConfig()).not.toBeNull();
    (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
    expect(readNewReminderConfig()).toBeNull();
  });
});
