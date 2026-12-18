/**
 * Integration M2 — carry-over saat siklus ditutup tidak boleh menyentuh aktivitas
 * dengan RK diarsipkan (PERLU_TAUTAN_ULANG). PostgreSQL nyata (kinara_test).
 */
import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { PrismaSiklusPenugasanRepository } from '@/infrastructure/database/repositories/PrismaSiklusPenugasanRepository';
import { PrismaAktivitasRepository } from '@/infrastructure/database/repositories/PrismaAktivitasRepository';
import { CloseSiklusPenugasanUseCase } from '@/core/use-cases/siklus-penugasan/CloseSiklusPenugasan';
import { cleanupTestData } from '../../utils/test-helpers';
import { createM2Base, createM2Pegawai, createM2RkGraph, createM2Tim } from './m2-fixture';

const prisma = new PrismaClient();

let timId: string;
let periodeId: string;
let rkAktifId: string;
let rkArsipId: string;

async function createSiklusPair(jenis: 'BULANAN' | 'MINGGUAN', current: [string, string], next: [string, string]) {
  const mk = (range: [string, string], status: 'BERJALAN' | 'DRAFT') =>
    prisma.siklusPenugasan.create({
      data: { timId, periodeKinerjaId: periodeId, jenis, startDate: new Date(range[0]), endDate: new Date(range[1]), status },
    });
  return { current: await mk(current, 'BERJALAN'), next: await mk(next, 'DRAFT') };
}

async function createRows(siklusId: string, tag: string) {
  const base = { siklusId, tipePeriode: 'PERIODIK' as const, status: 'REVIEW' as const, dueDate: new Date('2026-06-20') };
  const tertaut = await prisma.aktivitas.create({
    data: { ...base, rkAnggotaId: rkAktifId, code: `AKT-${tag}1`, name: `Aktivitas Test M2 carry ${tag} tertaut` },
  });
  const arsip = await prisma.aktivitas.create({
    data: { ...base, rkAnggotaId: rkArsipId, code: `AKT-${tag}2`, name: `Aktivitas Test M2 carry ${tag} arsip` },
  });
  return { tertaut, arsip };
}

beforeAll(async () => {
  await cleanupTestData(prisma);
  const { unitKerja, periode } = await createM2Base(prisma);
  periodeId = periode.id;
  const owner = await createM2Pegawai(prisma, unitKerja);
  const tim = await createM2Tim(prisma, unitKerja.id, periode.id, [{ pegawaiId: owner.id, isKetua: true }]);
  timId = tim.id;
  const graph = await createM2RkGraph(prisma, { timId, unitKerjaId: unitKerja.id, periodeId, anggotaPegawaiId: owner.id });
  rkAktifId = graph.rkAnggotaId;
  const arsip = await prisma.rKAnggota.create({
    data: { proyekId: graph.proyekId, code: 'RKA-TEST-M2-CARRY-ARSIP', name: 'RK Test M2 carry arsip', status: 'DRAFT', anggota: { create: { pegawaiId: owner.id } } },
  });
  rkArsipId = arsip.id;
  await prisma.rKAnggota.update({ where: { id: arsip.id }, data: { deletedAt: new Date() } });
});

afterAll(async () => {
  await cleanupTestData(prisma);
  await prisma.$disconnect();
});

describe('Close siklus — aktivitas dengan RK diarsipkan tidak ikut carry-over (M2 §4.3/§5.3)', () => {
  it('closeWithCarryOver: baris tertaut dipindah, baris RK arsip tetap utuh', async () => {
    const { current, next } = await createSiklusPair('BULANAN', ['2026-06-01', '2026-06-30'], ['2026-07-01', '2026-07-31']);
    const { tertaut, arsip } = await createRows(current.id, 'C');

    const result = await new PrismaSiklusPenugasanRepository(prisma).closeWithCarryOver(current.id);
    expect(result.carryOverCount).toBe(1);
    expect(result.incompleteCount).toBe(1);

    expect(await prisma.aktivitas.findUniqueOrThrow({ where: { id: tertaut.id } }))
      .toMatchObject({ siklusId: next.id, status: 'TODO', carryOverCount: 1 });
    expect(await prisma.aktivitas.findUniqueOrThrow({ where: { id: arsip.id } }))
      .toMatchObject({ siklusId: current.id, status: 'REVIEW', carryOverCount: 0 });
  });

  it('jalur fallback (tanpa closeWithCarryOver): perilaku sama', async () => {
    const { current, next } = await createSiklusPair('MINGGUAN', ['2026-08-03', '2026-08-09'], ['2026-08-10', '2026-08-16']);
    const { tertaut, arsip } = await createRows(current.id, 'F');

    const real = new PrismaSiklusPenugasanRepository(prisma);
    const fallbackRepo = {
      findById: real.findById.bind(real),
      save: real.save.bind(real),
      findNextSiklus: real.findNextSiklus.bind(real),
    };
    const result = await new CloseSiklusPenugasanUseCase(fallbackRepo as never, new PrismaAktivitasRepository(prisma)).execute(current.id);
    expect(result.ok).toBe(true);

    expect(await prisma.aktivitas.findUniqueOrThrow({ where: { id: tertaut.id } }))
      .toMatchObject({ siklusId: next.id, status: 'TODO', carryOverCount: 1 });
    expect(await prisma.aktivitas.findUniqueOrThrow({ where: { id: arsip.id } }))
      .toMatchObject({ siklusId: current.id, status: 'REVIEW', carryOverCount: 0 });
  });
});
