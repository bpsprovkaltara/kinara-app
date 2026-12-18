/**
 * Perubahan tim lewat impor KIPAPP `tim_matriks` (issue #58, AC1): hanya
 * jalur ini yang bisa mengubah `unitKerjaId`/`periodeId` tim hari ini —
 * sekali saja, pengisian null → nilai (ownership-conflict guard di
 * `upsertTim` menolak perubahan dari satu nilai nyata ke nilai nyata lain,
 * lihat kipapp-resolvers.ts) — jadi diuji langsung lewat `upsertTim`,
 * terpisah dari jalur manual (`tim-team-changes.test.ts`).
 *
 * `upsertTim` MEMBUFFER event TIM_DIUBAH (`pendingTeamChanges`), tidak
 * mencatatnya langsung (review independen, issue #58 — deadlock regresi
 * sama dengan issue #57, lihat komentar `upsertTim` di kipapp-resolvers.ts
 * dan `tim-team-changed-import-lock-order.test.ts`) — tiap pemanggilan uji
 * di sini mem-flush buffer itu sendiri lewat `recordTimTeamChange`, meniru
 * urutan produksi `kipapp-scope-tim-matriks.ts`/`kipapp-scope-proyek.ts`.
 */
import { afterAll, describe, expect, it } from 'bun:test';
import { randomUUID } from 'crypto';
import { PrismaClient, type SyncTimMembershipChangeType } from '@/infrastructure/database/prisma/generated-client';
import { emptyEntityCounters } from '@/application/services/kipapp/kipapp-entry';
import { upsertTim, type PendingTeamChangeEvent } from '@/application/services/kipapp/kipapp-resolvers';
import { addTeamMembership } from '@/application/services/team-membership-writer';
import { recordTimTeamChange } from '@/application/services/sync-api/tim-membership-change-writer';
import { createTestPegawai, createTestPeriode, createTestUnitKerja } from '../../utils/test-helpers';
import { deleteAllTestData } from '../../utils/delete-all-test-data';

const prisma = new PrismaClient();

afterAll(async () => {
  await deleteAllTestData(prisma);
  await prisma.$disconnect();
});

async function changesFor(timId: string, changeType: SyncTimMembershipChangeType) {
  return prisma.syncTimMembershipChange.findMany({ where: { timId, changeType } });
}

/** `upsertTim` lalu flush `pendingTeamChanges`, meniru urutan produksi. */
async function upsertTimAndFlush(input: Parameters<typeof upsertTim>[1]) {
  return prisma.$transaction(async (tx) => {
    const pendingTeamChanges: PendingTeamChangeEvent[] = [];
    const tim = await upsertTim(tx, input, emptyEntityCounters(), pendingTeamChanges);
    for (const event of pendingTeamChanges) {
      await recordTimTeamChange(tx, event);
    }
    return tim;
  });
}

describe('Perubahan tim lewat impor KIPAPP di feed changes Sync API (issue #58)', () => {
  it('pengisian unit kerja/periode pertama kali (null → nilai) menghasilkan TIM_DIUBAH per keanggotaan aktif', async () => {
    const kipappTimId = `kipapp-tim-${randomUUID()}`;
    const tim = await prisma.tim.create({
      data: { name: 'Tim KIPAPP Belum Tertaut Unit', kipappTimId, isActive: true },
    });
    const unit = await createTestUnitKerja(prisma, { name: `Unit KIPAPP Fill ${Date.now()}` });
    const periode = await createTestPeriode(prisma);
    const pegawai1 = await createTestPegawai(prisma, undefined, { unitKerjaId: unit.id });
    const pegawai2 = await createTestPegawai(prisma, undefined, { unitKerjaId: unit.id });
    const m1 = await addTeamMembership(prisma, { timId: tim.id, pegawaiId: pegawai1.id, sumber: 'KIPAPP' });
    const m2 = await addTeamMembership(prisma, { timId: tim.id, pegawaiId: pegawai2.id, sumber: 'KIPAPP' });

    await upsertTimAndFlush({
      kipappTimId,
      name: tim.name,
      fallbackName: tim.name,
      unitKerjaId: unit.id,
      periodeId: periode.id,
    });

    const entries = await changesFor(tim.id, 'TIM_DIUBAH');
    expect(entries).toHaveLength(2);
    expect(entries.map((e) => e.anggotaTimId).sort()).toEqual([m1.id, m2.id].sort());
    for (const entry of entries) {
      expect(entry.state).toMatchObject({
        tim: { unitKerja: { id: unit.id }, periode: { id: periode.id } },
      });
    }
  });

  it('impor ulang dengan nilai identik (nama/unit kerja/periode sama) tidak menambah entri', async () => {
    const kipappTimId = `kipapp-tim-${randomUUID()}`;
    const unit = await createTestUnitKerja(prisma, { name: `Unit KIPAPP Stable ${Date.now()}` });
    const periode = await createTestPeriode(prisma);
    const tim = await prisma.tim.create({
      data: { name: 'Tim KIPAPP Stabil', kipappTimId, unitKerjaId: unit.id, periodeId: periode.id, isActive: true },
    });
    const pegawai = await createTestPegawai(prisma, undefined, { unitKerjaId: unit.id });
    await addTeamMembership(prisma, { timId: tim.id, pegawaiId: pegawai.id, sumber: 'KIPAPP' });

    await upsertTimAndFlush({ kipappTimId, name: tim.name, fallbackName: tim.name, unitKerjaId: unit.id, periodeId: periode.id });

    expect(await changesFor(tim.id, 'TIM_DIUBAH')).toHaveLength(0);
  });

  it('kipappLevel berubah sendirian (bukan nama/unit kerja/periode) tidak menambah entri', async () => {
    const kipappTimId = `kipapp-tim-${randomUUID()}`;
    const unit = await createTestUnitKerja(prisma, { name: `Unit KIPAPP Level ${Date.now()}` });
    const periode = await createTestPeriode(prisma);
    const tim = await prisma.tim.create({
      data: {
        name: 'Tim KIPAPP Level',
        kipappTimId,
        unitKerjaId: unit.id,
        periodeId: periode.id,
        kipappLevel: 1,
        isActive: true,
      },
    });
    const pegawai = await createTestPegawai(prisma, undefined, { unitKerjaId: unit.id });
    await addTeamMembership(prisma, { timId: tim.id, pegawaiId: pegawai.id, sumber: 'KIPAPP' });

    await upsertTimAndFlush({
      kipappTimId,
      name: tim.name,
      fallbackName: tim.name,
      level: 2,
      unitKerjaId: unit.id,
      periodeId: periode.id,
    });

    const refreshed = await prisma.tim.findUniqueOrThrow({ where: { id: tim.id } });
    expect(refreshed.kipappLevel).toBe(2);
    expect(await changesFor(tim.id, 'TIM_DIUBAH')).toHaveLength(0);
  });

  it('daftar tim resmi menimpa nama, termasuk hasil edit manual, dan nama kosong tidak menghapus', async () => {
    const kipappTimId = `kipapp-tim-${randomUUID()}`;
    const unit = await createTestUnitKerja(prisma, { name: `Unit Nama Resmi ${Date.now()}` });
    const periode = await createTestPeriode(prisma);
    const tim = await prisma.tim.create({
      data: { name: 'Nama Manual', kipappTimId, unitKerjaId: unit.id, periodeId: periode.id, isActive: true },
    });
    const base = { kipappTimId, fallbackName: 'Cadangan', unitKerjaId: unit.id, periodeId: periode.id, overwriteName: true };

    const renamed = await upsertTimAndFlush({ ...base, name: 'Nama Daftar Resmi' });
    expect(renamed.name).toBe('Nama Daftar Resmi');

    const kept = await upsertTimAndFlush({ ...base, name: '   ' });
    expect(kept.name).toBe('Nama Daftar Resmi');
  });

  it('scope proyek tidak menimpa nama yang sudah ada, dan mengisi nama saat tim baru', async () => {
    const kipappTimId = `kipapp-tim-${randomUUID()}`;
    const unit = await createTestUnitKerja(prisma, { name: `Unit Nama Proyek ${Date.now()}` });
    const periode = await createTestPeriode(prisma);
    const existing = await prisma.tim.create({
      data: { name: 'Nama Roster', kipappTimId, unitKerjaId: unit.id, periodeId: periode.id, isActive: false },
    });

    const untouched = await upsertTimAndFlush({
      kipappTimId,
      name: 'Nama dari Proyek',
      fallbackName: `Tim ${kipappTimId}`,
      unitKerjaId: unit.id,
      periodeId: periode.id,
      overwriteName: false,
    });
    expect(untouched.id).toBe(existing.id);
    expect(untouched.name).toBe('Nama Roster');

    const created = await upsertTimAndFlush({
      kipappTimId: `kipapp-tim-${randomUUID()}`,
      name: 'Tim Baru dari Proyek',
      fallbackName: 'Tim Cadangan',
      unitKerjaId: unit.id,
      periodeId: periode.id,
      overwriteName: false,
    });
    expect(created.name).toBe('Tim Baru dari Proyek');
  });
});
