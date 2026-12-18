/**
 * Integrasi: skrip ops legacy `check-anggota-status.ts` (root) dan
 * `scripts/fix-deleted-anggota.ts` setelah keputusan pengguna (issue #58):
 *   - TIDAK ada lagi hapus permanen maupun "restore" baris riwayat;
 *   - riwayat keanggotaan (baris lama, `tanggalSelesai`, feed changes) utuh;
 *   - kembali ke tim = keanggotaan BARU lewat pintu tulis terdaftar
 *     (`PrismaAnggotaTimRepository.create`: kunci tim, penulis bersama, dan
 *     entri TAMBAH di transaksi yang sama), bukan membuka baris lama.
 *
 * Dibuktikan lewat dua seam nyata: modul `scripts/lib/anggota-tim-cli.ts`
 * (rencana/terapkan rejoin, transaksi, konflik) dan proses skrip aslinya
 * (`bun <skrip> ...`). Subproses HANYA boleh menyentuh DB uji `kinara_*_test`:
 * `DATABASE_URL` dioper eksplisit dari DB run worktree dan dicek dulu.
 */
import { spawnSync } from 'node:child_process';
import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { PrismaAnggotaTimRepository } from '@/infrastructure/database/repositories/PrismaAnggotaTimRepository';
import { todayInTimezone } from '@/shared/utils/timezone';
import { applyRejoin, planRejoin } from '../../../scripts/lib/anggota-tim-cli';
import { createTestPegawai, createTestTim, createTestUnitKerja } from '../../utils/test-helpers';
import { deleteAllTestData } from '../../utils/delete-all-test-data';

const prisma = new PrismaClient();
const repo = new PrismaAnggotaTimRepository(prisma);
const REPO_ROOT = process.cwd();
const FIX_SCRIPT = 'scripts/fix-deleted-anggota.ts';
const CHECK_SCRIPT = 'check-anggota-status.ts';

beforeAll(() => {
  // Pagar keras: subproses tidak boleh pernah mengarah ke DB selain *_test.
  const dbName = new URL(process.env.DATABASE_URL ?? 'postgresql://invalid/none').pathname.slice(1);
  expect(dbName).toMatch(/^kinara_[a-z0-9_]+_test$/);
});

afterAll(async () => {
  await deleteAllTestData(prisma);
  await prisma.$disconnect();
});

let seq = 0;
async function seedTimDanPegawai(pegawaiOverrides: Record<string, unknown> = {}) {
  seq += 1;
  const unit = await createTestUnitKerja(prisma, { timezone: 'Asia/Makassar' });
  const tim = await createTestTim(prisma, { unitKerjaId: unit.id });
  const pegawai = await createTestPegawai(prisma, undefined, {
    unitKerjaId: unit.id,
    nip: `88${Date.now()}${seq}${Math.floor(Math.random() * 1000)}`,
    email: `rejoin-${Date.now()}-${seq}-${Math.floor(Math.random() * 1_000_000)}@example.com`,
    ...pegawaiOverrides,
  });
  return { unit, tim, pegawai };
}

/** Keanggotaan yang sudah berakhir lewat jalur manual (TAMBAH lalu KELUAR di feed changes). */
async function seedHistoricalMembership(options: { isKetua?: boolean; pegawaiOverrides?: Record<string, unknown> } = {}) {
  const { tim, pegawai } = await seedTimDanPegawai(options.pegawaiOverrides);
  const created = await repo.create({ timId: tim.id, pegawaiId: pegawai.id, isKetua: options.isKetua ?? false });
  await repo.softDelete(created.id);
  const historical = await prisma.anggotaTim.findUniqueOrThrow({ where: { id: created.id } });
  return { tim, pegawai, historical };
}

const countMemberships = (timId: string, pegawaiId: string) =>
  prisma.anggotaTim.count({ where: { timId, pegawaiId } });
const countEvents = (timId: string, pegawaiId: string) =>
  prisma.syncTimMembershipChange.count({ where: { timId, pegawaiId } });

function runScript(script: string, args: string[]) {
  const result = spawnSync('bun', [script, ...args], {
    cwd: REPO_ROOT,
    env: { ...process.env, DATABASE_URL: process.env.DATABASE_URL },
    encoding: 'utf8',
    timeout: 60_000,
  });
  return { status: result.status, output: `${result.stdout}${result.stderr}` };
}

describe('planRejoin / applyRejoin (modul skrip)', () => {
  it('planRejoin hanya membaca: status READY untuk riwayat yang sah dan tidak menulis apa pun', async () => {
    const { tim, pegawai, historical } = await seedHistoricalMembership();
    const rows = await countMemberships(tim.id, pegawai.id);
    const events = await countEvents(tim.id, pegawai.id);

    const plan = await planRejoin(prisma, historical.id);

    expect(plan.status).toBe('READY');
    expect(await countMemberships(tim.id, pegawai.id)).toBe(rows);
    expect(await countEvents(tim.id, pegawai.id)).toBe(events);
  });

  it('applyRejoin membuat keanggotaan BARU + satu entri TAMBAH; baris riwayat, peran ketua, dan role pegawai tidak disentuh', async () => {
    const { tim, pegawai, historical } = await seedHistoricalMembership({ isKetua: true });
    // Role dikembalikan ke PEGAWAI: rejoin tidak boleh mempromosikan ulang (tanpa tebakan peran).
    await prisma.pegawai.update({ where: { id: pegawai.id }, data: { role: 'PEGAWAI' } });
    const eventsBefore = await prisma.syncTimMembershipChange.findMany({
      where: { anggotaTimId: historical.id },
      orderBy: { cursor: 'asc' },
    });

    const result = await applyRejoin(prisma, historical.id);

    expect(result.status).toBe('DIBUAT');
    const rows = await prisma.anggotaTim.findMany({ where: { timId: tim.id, pegawaiId: pegawai.id } });
    expect(rows).toHaveLength(2);
    const baru = rows.find((r) => r.id !== historical.id)!;
    expect(baru).toMatchObject({
      timId: tim.id,
      pegawaiId: pegawai.id,
      isKetua: false,
      deletedAt: null,
      tanggalSelesai: null,
      sumber: 'MANUAL',
      status: 'SESUAI',
    });
    expect(baru.tanggalMulai).toEqual(todayInTimezone('Asia/Makassar'));

    // Baris lama persis sama (tidak dipulihkan, tanggalSelesai/deletedAt/isKetua utuh).
    expect(await prisma.anggotaTim.findUniqueOrThrow({ where: { id: historical.id } })).toEqual(historical);
    expect((await prisma.pegawai.findUniqueOrThrow({ where: { id: pegawai.id } })).role).toBe('PEGAWAI');

    // Feed: entri lama utuh; baris baru punya tepat satu TAMBAH dengan state-nya.
    expect(
      await prisma.syncTimMembershipChange.findMany({ where: { anggotaTimId: historical.id }, orderBy: { cursor: 'asc' } }),
    ).toEqual(eventsBefore);
    const eventsBaru = await prisma.syncTimMembershipChange.findMany({ where: { anggotaTimId: baru.id } });
    expect(eventsBaru).toHaveLength(1);
    expect(eventsBaru[0].changeType).toBe('TAMBAH');
    expect(eventsBaru[0].state).toMatchObject({ id: baru.id, isKetua: false, deletedAt: null, tanggalSelesai: null });
  });

  it('applyRejoin kedua kali pada target yang sama → konflik, tidak ada baris atau entri tambahan', async () => {
    const { tim, pegawai, historical } = await seedHistoricalMembership();
    await applyRejoin(prisma, historical.id);
    const rows = await countMemberships(tim.id, pegawai.id);
    const events = await countEvents(tim.id, pegawai.id);

    const again = await applyRejoin(prisma, historical.id);

    expect(again.status).toBe('KONFLIK_AKTIF');
    expect(await countMemberships(tim.id, pegawai.id)).toBe(rows);
    expect(await countEvents(tim.id, pegawai.id)).toBe(events);
  });

  it('keanggotaan aktif lain untuk tim+pegawai yang sama (ditambah lewat UI) → KONFLIK_AKTIF, tidak menulis', async () => {
    const { tim, pegawai, historical } = await seedHistoricalMembership();
    await repo.create({ timId: tim.id, pegawaiId: pegawai.id });
    const rows = await countMemberships(tim.id, pegawai.id);
    const events = await countEvents(tim.id, pegawai.id);

    const result = await applyRejoin(prisma, historical.id);

    expect(result.status).toBe('KONFLIK_AKTIF');
    expect(await countMemberships(tim.id, pegawai.id)).toBe(rows);
    expect(await countEvents(tim.id, pegawai.id)).toBe(events);
  });

  it('dua applyRejoin bersamaan: tepat satu keanggotaan aktif dan satu TAMBAH (partial unique index + kunci tim)', async () => {
    const { tim, pegawai, historical } = await seedHistoricalMembership();
    const eventsBefore = await countEvents(tim.id, pegawai.id);

    const results = await Promise.all([applyRejoin(prisma, historical.id), applyRejoin(prisma, historical.id)]);

    expect(results.map((r) => r.status).sort()).toEqual(['DIBUAT', 'KONFLIK_AKTIF']);
    expect(await prisma.anggotaTim.count({ where: { timId: tim.id, pegawaiId: pegawai.id, deletedAt: null } })).toBe(1);
    expect(await countEvents(tim.id, pegawai.id)).toBe(eventsBefore + 1);
  });

  it('target yang masih aktif → SUDAH_AKTIF (no-op), tidak ada baris atau entri baru', async () => {
    const { tim, pegawai } = await seedTimDanPegawai();
    const aktif = await repo.create({ timId: tim.id, pegawaiId: pegawai.id });
    const events = await countEvents(tim.id, pegawai.id);

    const result = await applyRejoin(prisma, aktif.id);

    expect(result.status).toBe('SUDAH_AKTIF');
    expect(await countMemberships(tim.id, pegawai.id)).toBe(1);
    expect(await countEvents(tim.id, pegawai.id)).toBe(events);
  });

  it('id tidak ada → TIDAK_DITEMUKAN', async () => {
    const result = await applyRejoin(prisma, '00000000-0000-4000-8000-000000000000');
    expect(result.status).toBe('TIDAK_DITEMUKAN');
  });

  it('tim sudah dihapus → TIM_TIDAK_TERSEDIA, tidak menulis', async () => {
    const { tim, pegawai, historical } = await seedHistoricalMembership();
    await prisma.tim.update({ where: { id: tim.id }, data: { deletedAt: new Date() } });
    const rows = await countMemberships(tim.id, pegawai.id);

    const result = await applyRejoin(prisma, historical.id);

    expect(result.status).toBe('TIM_TIDAK_TERSEDIA');
    expect(await countMemberships(tim.id, pegawai.id)).toBe(rows);
  });

  it('pegawai tidak AKTIF → PEGAWAI_TIDAK_TERSEDIA, tidak menulis', async () => {
    const { tim, pegawai, historical } = await seedHistoricalMembership();
    await prisma.pegawai.update({ where: { id: pegawai.id }, data: { status: 'PENSIUN' } });
    const rows = await countMemberships(tim.id, pegawai.id);

    const result = await applyRejoin(prisma, historical.id);

    expect(result.status).toBe('PEGAWAI_TIDAK_TERSEDIA');
    expect(await countMemberships(tim.id, pegawai.id)).toBe(rows);
  });

  it('rollback: bila entri feed gagal ditulis, baris keanggotaan baru ikut batal (satu transaksi)', async () => {
    const { tim, pegawai, historical } = await seedHistoricalMembership();
    const rows = await countMemberships(tim.id, pegawai.id);
    const events = await countEvents(tim.id, pegawai.id);

    // Klien yang transaksinya menolak penulisan entri feed — bila rejoin menulis
    // baris di luar transaksi pintu tulis, barisnya akan tertinggal.
    const failingFeed = new Proxy(prisma, {
      get(target, prop) {
        if (prop !== '$transaction') {
          const value = Reflect.get(target, prop, target);
          return typeof value === 'function' ? value.bind(target) : value;
        }
        return (fn: (tx: unknown) => Promise<unknown>, options?: unknown) =>
          target.$transaction(
            (tx) =>
              fn(
                new Proxy(tx, {
                  get(txTarget, txProp) {
                    if (txProp === 'syncTimMembershipChange') {
                      return {
                        create: async () => {
                          throw new Error('feed gagal');
                        },
                      };
                    }
                    const value = Reflect.get(txTarget, txProp, txTarget);
                    return typeof value === 'function' ? value.bind(txTarget) : value;
                  },
                }),
              ),
            options as never,
          );
      },
    }) as PrismaClient;

    await expect(applyRejoin(failingFeed, historical.id)).rejects.toThrow('feed gagal');

    expect(await countMemberships(tim.id, pegawai.id)).toBe(rows);
    expect(await countEvents(tim.id, pegawai.id)).toBe(events);
  });
});

describe('scripts/fix-deleted-anggota.ts (proses nyata, DB uji)', () => {
  it('tanpa argumen: hanya daftar read-only — tidak memulihkan dan tidak menghapus baris riwayat', async () => {
    const { tim, pegawai, historical } = await seedHistoricalMembership();

    const { status, output } = runScript(FIX_SCRIPT, []);

    expect(status).toBe(0);
    expect(output).toContain(historical.id);
    expect(await prisma.anggotaTim.findUniqueOrThrow({ where: { id: historical.id } })).toEqual(historical);
    expect(await countMemberships(tim.id, pegawai.id)).toBe(1);
  });

  it.each(['delete', 'restore'])('aksi legacy "%s" ditolak (exit ≠ 0) dan riwayat tetap utuh', async (action) => {
    const { tim, pegawai, historical } = await seedHistoricalMembership();

    const { status, output } = runScript(FIX_SCRIPT, [action]);

    expect(status).not.toBe(0);
    expect(output).toContain('rejoin');
    expect(await prisma.anggotaTim.findUniqueOrThrow({ where: { id: historical.id } })).toEqual(historical);
    expect(await countMemberships(tim.id, pegawai.id)).toBe(1);
  });

  it('rejoin tanpa target → bantuan pemakaian, exit ≠ 0, tidak ada tulis massal', async () => {
    const { tim, pegawai, historical } = await seedHistoricalMembership();

    const { status } = runScript(FIX_SCRIPT, ['rejoin', '--confirm']);

    expect(status).not.toBe(0);
    expect(await prisma.anggotaTim.findUniqueOrThrow({ where: { id: historical.id } })).toEqual(historical);
    expect(await countMemberships(tim.id, pegawai.id)).toBe(1);
  });

  it('rejoin <id> tanpa --confirm = preflight read-only; dengan --confirm hanya target itu yang dibuatkan keanggotaan baru', async () => {
    const target = await seedHistoricalMembership();
    const lain = await seedHistoricalMembership();

    const preflight = runScript(FIX_SCRIPT, ['rejoin', target.historical.id]);
    expect(preflight.status).toBe(0);
    expect(preflight.output).toContain('--confirm');
    expect(await countMemberships(target.tim.id, target.pegawai.id)).toBe(1);

    const apply = runScript(FIX_SCRIPT, ['rejoin', target.historical.id, '--confirm']);
    expect(apply.status).toBe(0);
    expect(await countMemberships(target.tim.id, target.pegawai.id)).toBe(2);
    expect(await prisma.anggotaTim.count({ where: { timId: target.tim.id, pegawaiId: target.pegawai.id, deletedAt: null } })).toBe(1);
    // Riwayat anggota lain tidak ikut berubah.
    expect(await prisma.anggotaTim.findUniqueOrThrow({ where: { id: lain.historical.id } })).toEqual(lain.historical);
    expect(await countMemberships(lain.tim.id, lain.pegawai.id)).toBe(1);

    const again = runScript(FIX_SCRIPT, ['rejoin', target.historical.id, '--confirm']);
    expect(again.status).not.toBe(0);
    expect(await countMemberships(target.tim.id, target.pegawai.id)).toBe(2);
  });
});

describe('check-anggota-status.ts (proses nyata, DB uji)', () => {
  it('tanpa id → bantuan pemakaian (tidak ada ID hardcoded), exit ≠ 0', () => {
    const { status, output } = runScript(CHECK_SCRIPT, []);
    expect(status).not.toBe(0);
    expect(output).toContain('rejoin');
  });

  it('<id> saja: inspeksi read-only', async () => {
    const { tim, pegawai, historical } = await seedHistoricalMembership();

    const { status, output } = runScript(CHECK_SCRIPT, [historical.id]);

    expect(status).toBe(0);
    expect(output).toContain(historical.id);
    expect(await prisma.anggotaTim.findUniqueOrThrow({ where: { id: historical.id } })).toEqual(historical);
    expect(await countMemberships(tim.id, pegawai.id)).toBe(1);
  });

  it.each(['delete', 'restore'])('<id> %s ditolak dan riwayat tetap utuh', async (action) => {
    const { tim, pegawai, historical } = await seedHistoricalMembership();

    const { status } = runScript(CHECK_SCRIPT, [historical.id, action]);

    expect(status).not.toBe(0);
    expect(await prisma.anggotaTim.findUniqueOrThrow({ where: { id: historical.id } })).toEqual(historical);
    expect(await countMemberships(tim.id, pegawai.id)).toBe(1);
  });

  it('<id> rejoin --confirm membuat keanggotaan baru; tanpa --confirm hanya preflight', async () => {
    const { tim, pegawai, historical } = await seedHistoricalMembership();

    const preflight = runScript(CHECK_SCRIPT, [historical.id, 'rejoin']);
    expect(preflight.status).toBe(0);
    expect(await countMemberships(tim.id, pegawai.id)).toBe(1);

    const apply = runScript(CHECK_SCRIPT, [historical.id, 'rejoin', '--confirm']);
    expect(apply.status).toBe(0);
    expect(await countMemberships(tim.id, pegawai.id)).toBe(2);
    expect(await prisma.anggotaTim.findUniqueOrThrow({ where: { id: historical.id } })).toEqual(historical);
  });
});
