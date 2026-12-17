/**
 * Integrasi: pintu tulis tunggal keanggotaan tim terhadap PostgreSQL uji.
 * Membuktikan door bisa ikut transaksi pemanggil (rollback ikut batal),
 * mencakup ketiga pola pemanggil asli (tambah anggota, ubah peran,
 * keluarkan), dan invariant riwayat periode (ADR 0003 / issue #51):
 * tanggalMulai/tanggalSelesai sadar zona waktu unit kerja, CHECK constraint
 * "satu dari dua", keunikan keanggotaan aktif, dan keanggotaan baru saat
 * pegawai kembali ke tim yang sama.
 */
import { afterAll, describe, expect, it } from 'bun:test';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import {
  addTeamMembership,
  changeTeamMembershipRole,
  removeTeamMembership,
} from '@/application/services/team-membership-writer';
import { todayInTimezone } from '@/shared/utils/timezone';
import { createTestPegawai, createTestTim, createTestUnitKerja } from '../../utils/test-helpers';
import { deleteAllTestData } from '../../utils/delete-all-test-data';

const prisma = new PrismaClient();

afterAll(async () => {
  await deleteAllTestData(prisma);
  await prisma.$disconnect();
});

describe('team-membership-writer (integrasi)', () => {
  it('addTeamMembership menulis baris anggotaTim aktif dengan tanggalMulai, sumber MANUAL, dan status SESUAI', async () => {
    const unit = await createTestUnitKerja(prisma, { timezone: 'Asia/Makassar' });
    const tim = await createTestTim(prisma, { unitKerjaId: unit.id });
    const pegawai = await createTestPegawai(prisma, undefined, { unitKerjaId: unit.id });

    const created = await addTeamMembership(prisma, { timId: tim.id, pegawaiId: pegawai.id, isKetua: true });

    const row = await prisma.anggotaTim.findUnique({ where: { id: created.id } });
    expect(row).toMatchObject({
      timId: tim.id,
      pegawaiId: pegawai.id,
      isKetua: true,
      deletedAt: null,
      sumber: 'MANUAL',
      status: 'SESUAI',
      tanggalSelesai: null,
    });
    expect(row?.tanggalMulai).toEqual(todayInTimezone('Asia/Makassar'));
  });

  it('addTeamMembership menghitung tanggalMulai dari zona waktu UnitKerja tim, bukan UTC server', async () => {
    const unitWita = await createTestUnitKerja(prisma, { timezone: 'Asia/Makassar' });
    const unitWib = await createTestUnitKerja(prisma, { timezone: 'Asia/Jakarta' });
    const timWita = await createTestTim(prisma, { unitKerjaId: unitWita.id });
    const timWib = await createTestTim(prisma, { unitKerjaId: unitWib.id });
    const pegawai = await createTestPegawai(prisma, undefined, { unitKerjaId: unitWita.id });
    const pegawai2 = await createTestPegawai(prisma, undefined, { unitKerjaId: unitWib.id });

    const anggotaWita = await addTeamMembership(prisma, { timId: timWita.id, pegawaiId: pegawai.id });
    const anggotaWib = await addTeamMembership(prisma, { timId: timWib.id, pegawaiId: pegawai2.id });

    expect(anggotaWita.tanggalMulai).toEqual(todayInTimezone('Asia/Makassar'));
    expect(anggotaWib.tanggalMulai).toEqual(todayInTimezone('Asia/Jakarta'));
  });

  it('addTeamMembership memakai zona waktu bawaan (Asia/Makassar) bila tim tanpa unitKerjaId', async () => {
    const tim = await createTestTim(prisma); // tanpa unitKerjaId
    const pegawai = await createTestPegawai(prisma);

    const created = await addTeamMembership(prisma, { timId: tim.id, pegawaiId: pegawai.id });

    expect(created.tanggalMulai).toEqual(todayInTimezone('Asia/Makassar'));
  });

  it('changeTeamMembershipRole dan removeTeamMembership menulis update/soft-delete, mengisi tanggalSelesai dan deletedAt bersamaan', async () => {
    const unit = await createTestUnitKerja(prisma, { timezone: 'Asia/Makassar' });
    const tim = await createTestTim(prisma, { unitKerjaId: unit.id });
    const pegawai = await createTestPegawai(prisma, undefined, { unitKerjaId: unit.id });
    const membership = await addTeamMembership(prisma, { timId: tim.id, pegawaiId: pegawai.id });

    await changeTeamMembershipRole(prisma, membership.id, true);
    const promoted = await prisma.anggotaTim.findUnique({ where: { id: membership.id } });
    expect(promoted?.isKetua).toBe(true);

    await removeTeamMembership(prisma, membership.id);
    const removed = await prisma.anggotaTim.findUnique({ where: { id: membership.id } });
    expect(removed?.deletedAt).not.toBeNull();
    expect(removed?.tanggalSelesai).toEqual(todayInTimezone('Asia/Makassar'));
  });

  it('bisa dipanggil di dalam transaksi pemanggil dan ikut rollback bila langkah lain gagal', async () => {
    const unit = await createTestUnitKerja(prisma);
    const tim = await createTestTim(prisma, { unitKerjaId: unit.id });
    const pegawai = await createTestPegawai(prisma, undefined, { unitKerjaId: unit.id });

    await expect(
      prisma.$transaction(async (tx) => {
        await addTeamMembership(tx, { timId: tim.id, pegawaiId: pegawai.id, isKetua: true });
        // Simulasi langkah lain pada transaksi yang sama gagal setelah door menulis.
        throw new Error('simulasi gagal setelah tulis keanggotaan');
      }),
    ).rejects.toThrow('simulasi gagal setelah tulis keanggotaan');

    const row = await prisma.anggotaTim.findFirst({ where: { timId: tim.id, pegawaiId: pegawai.id } });
    expect(row).toBeNull();
  });

  it('transaksi yang berhasil menyimpan tulisan door secara permanen', async () => {
    const unit = await createTestUnitKerja(prisma);
    const tim = await createTestTim(prisma, { unitKerjaId: unit.id });
    const pegawai = await createTestPegawai(prisma, undefined, { unitKerjaId: unit.id });

    const membershipId = await prisma.$transaction(async (tx) => {
      const membership = await addTeamMembership(tx, { timId: tim.id, pegawaiId: pegawai.id });
      await changeTeamMembershipRole(tx, membership.id, true);
      return membership.id;
    });

    const row = await prisma.anggotaTim.findUnique({ where: { id: membershipId } });
    expect(row).toMatchObject({ timId: tim.id, pegawaiId: pegawai.id, isKetua: true, deletedAt: null });
  });

  it('pegawai yang kembali ke tim yang sama mendapat keanggotaan baru; yang lama tidak berubah', async () => {
    const unit = await createTestUnitKerja(prisma);
    const tim = await createTestTim(prisma, { unitKerjaId: unit.id });
    const pegawai = await createTestPegawai(prisma, undefined, { unitKerjaId: unit.id });

    const first = await addTeamMembership(prisma, { timId: tim.id, pegawaiId: pegawai.id });
    await removeTeamMembership(prisma, first.id);
    const firstAfterRemove = await prisma.anggotaTim.findUnique({ where: { id: first.id } });

    const second = await addTeamMembership(prisma, { timId: tim.id, pegawaiId: pegawai.id });

    expect(second.id).not.toBe(first.id);
    expect(second.deletedAt).toBeNull();
    expect(second.tanggalSelesai).toBeNull();

    // Baris lama tidak berubah oleh penambahan baris baru.
    const firstAfterRejoin = await prisma.anggotaTim.findUnique({ where: { id: first.id } });
    expect(firstAfterRejoin).toMatchObject({
      deletedAt: firstAfterRemove?.deletedAt,
      tanggalSelesai: firstAfterRemove?.tanggalSelesai,
    });

    // Hanya satu baris aktif untuk pasangan tim+pegawai ini.
    const active = await prisma.anggotaTim.findMany({ where: { timId: tim.id, pegawaiId: pegawai.id, deletedAt: null } });
    expect(active).toHaveLength(1);
    expect(active[0].id).toBe(second.id);
  });

  it('hanya satu keanggotaan aktif per pasangan tim+pegawai (partial unique index)', async () => {
    const unit = await createTestUnitKerja(prisma);
    const tim = await createTestTim(prisma, { unitKerjaId: unit.id });
    const pegawai = await createTestPegawai(prisma, undefined, { unitKerjaId: unit.id });

    await addTeamMembership(prisma, { timId: tim.id, pegawaiId: pegawai.id });

    // PrismaPromise hanya thenable; rejects/resolves bun:test mensyaratkan Promise asli.
    await expect(
      Promise.resolve(prisma.anggotaTim.create({
        data: { timId: tim.id, pegawaiId: pegawai.id, isKetua: false, sumber: 'MANUAL', tanggalMulai: new Date() },
      })),
    ).rejects.toThrow();
  });

  it('database menolak baris yang hanya mengisi salah satu dari tanggalSelesai/deletedAt (CHECK constraint)', async () => {
    const unit = await createTestUnitKerja(prisma);
    const tim = await createTestTim(prisma, { unitKerjaId: unit.id });
    const pegawai = await createTestPegawai(prisma, undefined, { unitKerjaId: unit.id });
    const membership = await addTeamMembership(prisma, { timId: tim.id, pegawaiId: pegawai.id });

    // Hanya tanggalSelesai terisi, deletedAt tetap null -> rejected.
    await expect(
      Promise.resolve(prisma.$executeRawUnsafe(
        `UPDATE "anggota_tim" SET "tanggal_selesai" = CURRENT_DATE WHERE "id" = $1`,
        membership.id,
      )),
    ).rejects.toThrow();

    // Hanya deletedAt terisi, tanggalSelesai tetap null -> rejected juga.
    await expect(
      Promise.resolve(prisma.$executeRawUnsafe(
        `UPDATE "anggota_tim" SET "deleted_at" = now() WHERE "id" = $1`,
        membership.id,
      )),
    ).rejects.toThrow();

    // Keduanya terisi bersamaan -> diterima.
    await prisma.$executeRawUnsafe(
      `UPDATE "anggota_tim" SET "tanggal_selesai" = CURRENT_DATE, "deleted_at" = now() WHERE "id" = $1`,
      membership.id,
    );
    const row = await prisma.anggotaTim.findUnique({ where: { id: membership.id } });
    expect(row?.deletedAt).not.toBeNull();
    expect(row?.tanggalSelesai).not.toBeNull();
  });

  it('backfill migrasi: tanggalMulai dari created_at dan sumber KIPAPP/MANUAL dari Tim.kipappTimId', async () => {
    // Simulasi baris "sebelum migrasi": insert langsung lewat SQL mentah
    // dengan tanggal_mulai dan sumber SALAH (seolah belum pernah dibackfill),
    // lalu jalankan ulang persis statement backfill dari migration.sql dan
    // buktikan hasilnya benar — lihat
    // prisma/migrations/20261116130000_anggota_tim_riwayat_periode/migration.sql.
    const unitKipapp = await createTestUnitKerja(prisma);
    const timKipapp = await createTestTim(prisma, { unitKerjaId: unitKipapp.id, kipappTimId: `kipapp-${Date.now()}` });
    const timManual = await createTestTim(prisma, { unitKerjaId: unitKipapp.id });
    const pegawaiKipapp = await createTestPegawai(prisma, undefined, { unitKerjaId: unitKipapp.id });
    const pegawaiManual = await createTestPegawai(prisma, undefined, { unitKerjaId: unitKipapp.id });

    const createdAtKipapp = new Date('2026-01-05T03:00:00.000Z');
    const createdAtManual = new Date('2026-02-20T03:00:00.000Z');

    const rowKipapp = await addTeamMembership(prisma, { timId: timKipapp.id, pegawaiId: pegawaiKipapp.id });
    const rowManual = await addTeamMembership(prisma, { timId: timManual.id, pegawaiId: pegawaiManual.id });

    // "Rusak" dulu seolah pre-migration: tanggal_mulai jauh di masa depan,
    // sumber dibalik sengaja (KIPAPP<->MANUAL tertukar).
    await prisma.$executeRawUnsafe(
      `UPDATE "anggota_tim" SET "created_at" = $1, "tanggal_mulai" = '2099-01-01', "sumber" = 'MANUAL' WHERE "id" = $2`,
      createdAtKipapp,
      rowKipapp.id,
    );
    await prisma.$executeRawUnsafe(
      `UPDATE "anggota_tim" SET "created_at" = $1, "tanggal_mulai" = '2099-01-01', "sumber" = 'KIPAPP' WHERE "id" = $2`,
      createdAtManual,
      rowManual.id,
    );

    // Statement backfill persis dari migration.sql langkah 3-4, dijalankan ulang.
    await prisma.$executeRawUnsafe(`
      UPDATE "anggota_tim" SET "tanggal_mulai" = "created_at"::date WHERE TRUE
    `);
    await prisma.$executeRawUnsafe(`
      UPDATE "anggota_tim" AS at
      SET "sumber" = CASE
        WHEN t."kipapp_tim_id" IS NOT NULL THEN 'KIPAPP'::"SumberKeanggotaanTim"
        ELSE 'MANUAL'::"SumberKeanggotaanTim"
      END
      FROM "tim" AS t
      WHERE t."id" = at."tim_id"
    `);

    const fixedKipapp = await prisma.anggotaTim.findUnique({ where: { id: rowKipapp.id } });
    const fixedManual = await prisma.anggotaTim.findUnique({ where: { id: rowManual.id } });

    expect(fixedKipapp?.tanggalMulai).toEqual(new Date('2026-01-05T00:00:00.000Z'));
    expect(fixedKipapp?.sumber).toBe('KIPAPP');
    expect(fixedManual?.tanggalMulai).toEqual(new Date('2026-02-20T00:00:00.000Z'));
    expect(fixedManual?.sumber).toBe('MANUAL');
  });

  it('akses berbasis keanggotaan berperilaku sama seperti sebelumnya: dicabut setelah dikeluarkan', async () => {
    const unit = await createTestUnitKerja(prisma);
    const tim = await createTestTim(prisma, { unitKerjaId: unit.id });
    const pegawai = await createTestPegawai(prisma, undefined, { unitKerjaId: unit.id });

    const membership = await addTeamMembership(prisma, { timId: tim.id, pegawaiId: pegawai.id });
    const activeBefore = await prisma.anggotaTim.findMany({ where: { pegawaiId: pegawai.id, deletedAt: null } });
    expect(activeBefore.map((m) => m.timId)).toContain(tim.id);

    await removeTeamMembership(prisma, membership.id);

    const activeAfter = await prisma.anggotaTim.findMany({ where: { pegawaiId: pegawai.id, deletedAt: null } });
    expect(activeAfter.map((m) => m.timId)).not.toContain(tim.id);
  });
});
