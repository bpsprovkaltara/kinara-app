/**
 * Unit tests: CloseDueCyclesForActiveTims
 * Fokus: auto-assess sebelum close dan batas pembuatan siklus mingguan.
 *
 * Menggunakan PrismaClient nyata (test DB) karena use case memanggil Prisma langsung.
 */

import { describe, it, expect, beforeAll, afterAll } from 'bun:test';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import {
  createTestHierarchy,
  createTestPegawai,
  createTestUser,
  cleanupTestData,
} from '../../utils/test-helpers';
import { addTeamMembership } from '@/application/services/team-membership-writer';
import { PrismaSiklusPenugasanRepository } from '@/infrastructure/database/repositories/PrismaSiklusPenugasanRepository';
import { PrismaAktivitasRepository } from '@/infrastructure/database/repositories/PrismaAktivitasRepository';
import { PrismaLaporanBulananRepository } from '@/infrastructure/database/repositories/PrismaLaporanBulananRepository';
import { CreateSiklusPenugasanUseCase } from '@/core/use-cases/siklus-penugasan/CreateSiklusPenugasan';
import { ReleaseSiklusPenugasanUseCase } from '@/core/use-cases/siklus-penugasan/ReleaseSiklusPenugasan';
import { CreateAktivitasUseCase } from '@/core/use-cases/aktivitas/CreateAktivitas';
import { CloseDueCyclesForActiveTimsUseCase } from '@/core/use-cases/siklus-penugasan/CloseDueCyclesForActiveTims';

const prisma = new PrismaClient();

function buildCloseDueUseCase() {
  return new CloseDueCyclesForActiveTimsUseCase(
    new PrismaSiklusPenugasanRepository(prisma),
    new PrismaAktivitasRepository(prisma),
    new PrismaLaporanBulananRepository(prisma),
    prisma,
  );
}

describe('CloseDueCyclesForActiveTims', () => {
  let timId: string;
  let periodeId: string;
  let ketuaPegawaiId: string;
  let rkAnggotaId: string;

  beforeAll(async () => {
    await cleanupTestData(prisma);
    const h = await createTestHierarchy(prisma);
    timId = h.tim.id;
    periodeId = h.periode.id;
    ketuaPegawaiId = h.pegawai.id;

    // Anggota tim
    const anggotaUser = await createTestUser(prisma);
    const anggotaPegawai = await createTestPegawai(prisma, anggotaUser.id, {
      unitKerjaId: h.unitKerja.id,
    });
    await addTeamMembership(prisma, { timId, pegawaiId: anggotaPegawai.id, isKetua: false });
    const rka = await prisma.rKAnggota.create({
      data: {
        proyekId: h.proyek.id,
        code: 'RKA-CLOSE-TEST',
        name: 'RK Anggota Close Test',
        status: 'DRAFT',
        anggota: { create: { pegawaiId: anggotaPegawai.id } },
      },
    });
    rkAnggotaId = rka.id;
  });

  afterAll(async () => {
    await cleanupTestData(prisma);
    await prisma.$disconnect();
  });

  it('auto-assess: tugas PERIODIK selesai otomatis sebelum carry-over', async () => {
    const siklusRepo = new PrismaSiklusPenugasanRepository(prisma);
    const aktivitasRepo = new PrismaAktivitasRepository(prisma);
    const createSiklus = new CreateSiklusPenugasanUseCase(siklusRepo);
    const releaseSiklus = new ReleaseSiklusPenugasanUseCase(siklusRepo);
    const createAktivitas = new CreateAktivitasUseCase(aktivitasRepo);

    // Siklus minggu-1 Juli 2026 (Minggu 5 Jul – Sabtu 11 Jul)
    const w1Start = new Date('2026-07-05');
    const w1End = new Date('2026-07-11');
    const s1 = await createSiklus.execute({
      timId,
      periodeKinerjaId: periodeId,
      jenis: 'MINGGUAN',
      startDate: w1Start,
      endDate: w1End,
    });
    expect(s1.ok).toBe(true);

    await releaseSiklus.execute(s1.value.siklus!.id, ketuaPegawaiId);

    // Buat siklus minggu-2 (Minggu 12 Jul – Sabtu 18 Jul)
    const w2Start = new Date('2026-07-12');
    const w2End = new Date('2026-07-18');
    const s2 = await createSiklus.execute({
      timId,
      periodeKinerjaId: periodeId,
      jenis: 'MINGGUAN',
      startDate: w2Start,
      endDate: w2End,
    });
    expect(s2.ok).toBe(true);

    // Buat tugas PERIODIK yang belum selesai di siklus 1
    const akt = await createAktivitas.execute({
      rkAnggotaId,
      siklusId: s1.value.siklus!.id,
      name: 'Tugas carry-over Juli',
      status: 'IN_PROGRESS',
      tipePeriode: 'PERIODIK',
    });
    expect(akt.ok).toBe(true);
    const aktId = akt.value.aktivitas!.id;

    // Jalankan close-due dengan tanggal 12 Jul (endDate s1 = 11 Jul sudah lewat)
    const closeUseCase = buildCloseDueUseCase();
    const result = await closeUseCase.execute(new Date('2026-07-12'), 'MINGGUAN');

    expect(result.ok).toBe(true);
    expect(result.value.closed).toBeGreaterThanOrEqual(1);

    // Tugas selesai otomatis sehingga tidak perlu dipindah ke siklus berikut.
    const after = await aktivitasRepo.findById(aktId);
    expect(after?.siklusId).toBe(s1.value.siklus!.id);
    expect(after?.status).toBe('DONE');
    expect(result.value.totalAutoAssessed).toBeGreaterThanOrEqual(1);
  });

  it('tim nonaktif: siklus yang sudah terbuka ditutup dan tidak ada siklus baru', async () => {
    const source = await prisma.tim.findUniqueOrThrow({ where: { id: timId } });
    const inactive = await prisma.tim.create({
      data: {
        name: 'Tim Lampu Mati',
        isActive: false,
        unitKerjaId: source.unitKerjaId,
        periodeId: source.periodeId,
      },
    });
    const siklusRepo = new PrismaSiklusPenugasanRepository(prisma);
    const createSiklus = new CreateSiklusPenugasanUseCase(siklusRepo);
    const releaseSiklus = new ReleaseSiklusPenugasanUseCase(siklusRepo);
    const created = await createSiklus.execute({
      timId: inactive.id,
      periodeKinerjaId: periodeId,
      jenis: 'MINGGUAN',
      startDate: new Date('2026-06-07'),
      endDate: new Date('2026-06-13'),
    });
    expect(created.ok).toBe(true);
    const siklusId = created.value.siklus!.id;
    await releaseSiklus.execute(siklusId, ketuaPegawaiId);

    const result = await buildCloseDueUseCase().execute(new Date('2026-06-14'), 'MINGGUAN');
    expect(result.ok).toBe(true);

    const closed = await prisma.siklusPenugasan.findUniqueOrThrow({ where: { id: siklusId } });
    expect(closed.status).toBe('DITUTUP');
    const openedAfter = await prisma.siklusPenugasan.count({
      where: { timId: inactive.id, id: { not: siklusId }, deletedAt: null },
    });
    expect(openedAfter).toBe(0);
    const stillThere = await prisma.tim.findUniqueOrThrow({ where: { id: inactive.id } });
    expect(stillThere.deletedAt).toBeNull();
    expect(stillThere.isActive).toBe(false);
  });

  it('batas bulan: tidak carry-over dan tidak buat siklus baru jika sudah lintas bulan', async () => {
    const siklusRepo = new PrismaSiklusPenugasanRepository(prisma);
    const aktivitasRepo = new PrismaAktivitasRepository(prisma);
    const createSiklus = new CreateSiklusPenugasanUseCase(siklusRepo);
    const releaseSiklus = new ReleaseSiklusPenugasanUseCase(siklusRepo);
    const createAktivitas = new CreateAktivitasUseCase(aktivitasRepo);

    // Siklus minggu terakhir Juli 2026 (Minggu 26 Jul – Sabtu 1 Agt 2026)
    // Sabtu 1 Agt adalah lintas bulan
    const w4Start = new Date('2026-07-26');
    const w4End = new Date('2026-08-01'); // lintas bulan
    const s4 = await createSiklus.execute({
      timId,
      periodeKinerjaId: periodeId,
      jenis: 'MINGGUAN',
      startDate: w4Start,
      endDate: w4End,
    });
    expect(s4.ok).toBe(true);
    await releaseSiklus.execute(s4.value.siklus!.id, ketuaPegawaiId);

    // Tugas PERIODIK
    const akt = await createAktivitas.execute({
      rkAnggotaId,
      siklusId: s4.value.siklus!.id,
      name: 'Tugas batas bulan',
      status: 'TODO',
      tipePeriode: 'PERIODIK',
    });
    const aktId = akt.value.aktivitas!.id;

    // Close pada 2 Agt (endDate = 1 Agt sudah lewat)
    const closeUseCase = buildCloseDueUseCase();
    const result = await closeUseCase.execute(new Date('2026-08-02'), 'MINGGUAN');
    expect(result.ok).toBe(true);

    // Siklus minggu 2 Agt tidak dibuat (bulan Agustus ≠ Juli)
    const augustWeek = await prisma.siklusPenugasan.count({
      where: { timId, jenis: 'MINGGUAN', startDate: new Date('2026-08-02'), deletedAt: null },
    });
    expect(augustWeek).toBe(0);

    // Tugas tetap di siklus aslinya (carry-over tidak terjadi karena tidak ada siklus berikut)
    const after = await aktivitasRepo.findById(aktId);
    expect(after?.siklusId).toBe(s4.value.siklus!.id);
  });

  it('siklus DRAFT yang tak pernah dirilis ikut ditutup dan minggu berikutnya dirilis', async () => {
    const siklusRepo = new PrismaSiklusPenugasanRepository(prisma);
    const createSiklus = new CreateSiklusPenugasanUseCase(siklusRepo);
    const created = await createSiklus.execute({
      timId,
      periodeKinerjaId: periodeId,
      jenis: 'MINGGUAN',
      startDate: new Date('2026-09-06'),
      endDate: new Date('2026-09-12'),
    });
    expect(created.ok).toBe(true);
    const draftId = created.value.siklus!.id;

    // 13 Sep 00.05 WITA = 12 Sep 16.05 UTC
    const result = await buildCloseDueUseCase().execute(new Date('2026-09-12T16:05:00Z'), 'MINGGUAN');
    expect(result.ok).toBe(true);

    const draftAfter = await prisma.siklusPenugasan.findUniqueOrThrow({ where: { id: draftId } });
    expect(draftAfter.status).toBe('DITUTUP');
    const next = await prisma.siklusPenugasan.findFirstOrThrow({
      where: { timId, jenis: 'MINGGUAN', startDate: new Date('2026-09-13'), deletedAt: null },
    });
    expect(next.status).toBe('DIRILIS');
  });

  it('Sabtu siang WITA: siklus yang berakhir hari itu belum ditutup', async () => {
    const siklusRepo = new PrismaSiklusPenugasanRepository(prisma);
    const created = await new CreateSiklusPenugasanUseCase(siklusRepo).execute({
      timId,
      periodeKinerjaId: periodeId,
      jenis: 'MINGGUAN',
      startDate: new Date('2026-10-04'),
      endDate: new Date('2026-10-10'),
    });
    expect(created.ok).toBe(true);
    await new ReleaseSiklusPenugasanUseCase(siklusRepo).execute(created.value.siklus!.id, ketuaPegawaiId);

    // Sabtu 10 Okt 12.00 WITA = 04.00 UTC
    await buildCloseDueUseCase().execute(new Date('2026-10-10T04:00:00Z'), 'MINGGUAN');
    const row = await prisma.siklusPenugasan.findUniqueOrThrow({ where: { id: created.value.siklus!.id } });
    expect(row.status).toBe('DIRILIS');
  });
});
