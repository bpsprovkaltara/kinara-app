/**
 * Integration tests — penugasan periodik, usulan bottom-up, lampiran & verifikasi, carry-over
 */
import { describe, it, expect, beforeAll, afterAll } from 'bun:test';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import {
  createTestHierarchy,
  createTestPegawai,
  createTestUser,
  cleanupTestData,
} from '../utils/test-helpers';
import { addTeamMembership } from '@/application/services/team-membership-writer';

import { PrismaKategoriPekerjaanRepository } from '@/infrastructure/database/repositories/PrismaKategoriPekerjaanRepository';
import { PrismaSiklusPenugasanRepository } from '@/infrastructure/database/repositories/PrismaSiklusPenugasanRepository';
import { PrismaAktivitasRepository } from '@/infrastructure/database/repositories/PrismaAktivitasRepository';
import { PrismaAktivitasLampiranRepository } from '@/infrastructure/database/repositories/PrismaAktivitasLampiranRepository';

import { ListKategoriPekerjaanUseCase } from '@/core/use-cases/kategori-pekerjaan/ListKategoriPekerjaan';
import { CreateSiklusPenugasanUseCase } from '@/core/use-cases/siklus-penugasan/CreateSiklusPenugasan';
import { ReleaseSiklusPenugasanUseCase } from '@/core/use-cases/siklus-penugasan/ReleaseSiklusPenugasan';
import { CloseSiklusPenugasanUseCase } from '@/core/use-cases/siklus-penugasan/CloseSiklusPenugasan';
import { CreateAktivitasUseCase } from '@/core/use-cases/aktivitas/CreateAktivitas';
import { ProposeAktivitasUseCase } from '@/core/use-cases/aktivitas/ProposeAktivitas';
import { ApproveAktivitasProposalUseCase } from '@/core/use-cases/aktivitas/ApproveAktivitasProposal';
import { RejectAktivitasProposalUseCase } from '@/core/use-cases/aktivitas/RejectAktivitasProposal';
import { SubmitAktivitasForReviewUseCase } from '@/core/use-cases/aktivitas/SubmitAktivitasForReview';
import { VerifyAktivitasCompletionUseCase } from '@/core/use-cases/aktivitas/VerifyAktivitasCompletion';
import { CreateAktivitasLampiranUseCase } from '@/core/use-cases/aktivitas-lampiran/CreateAktivitasLampiran';
import { ApproveAktivitasLampiranUseCase } from '@/core/use-cases/aktivitas-lampiran/ApproveAktivitasLampiran';
import { RejectAktivitasLampiranUseCase } from '@/core/use-cases/aktivitas-lampiran/RejectAktivitasLampiran';
import { getWeekBounds, addDays } from '@/shared/utils/siklus-dates';

const prisma = new PrismaClient();

type Fixture = {
  ketuaPegawaiId: string;
  anggotaPegawaiId: string;
  timId: string;
  periodeId: string;
  rkAnggotaId: string;
  kategoriId: string;
};

async function setupFixture(): Promise<Fixture> {
  const h = await createTestHierarchy(prisma);

  const anggotaUser = await createTestUser(prisma);
  const anggotaPegawai = await createTestPegawai(prisma, anggotaUser.id, {
    unitKerjaId: h.unitKerja.id,
    role: 'PEGAWAI',
    namaLengkap: 'Anggota Test',
  });

  await addTeamMembership(prisma, { timId: h.tim.id, pegawaiId: anggotaPegawai.id, isKetua: false });

  const rkAnggota = await prisma.rKAnggota.create({
    data: {
      proyekId: h.proyek.id,
      code: 'RK-A-PENUGASAN',
      name: 'RK Anggota Penugasan Test',
      status: 'DRAFT',
      anggota: {
        create: { pegawaiId: anggotaPegawai.id },
      },
    },
  });

  let kategori = await prisma.kategoriPekerjaan.findFirst({
    where: { kode: 'DOKUMEN_LAPORAN', deletedAt: null },
  });
  if (!kategori) {
    kategori = await prisma.kategoriPekerjaan.create({
      data: {
        kode: 'DOKUMEN_LAPORAN',
        nama: 'Penyusunan Dokumen/Laporan',
        defaultJenisBukti: 'DOKUMEN',
        wajibFile: true,
        wajibLink: false,
        minLampiran: 1,
      },
    });
  }

  return {
    ketuaPegawaiId: h.pegawai.id,
    anggotaPegawaiId: anggotaPegawai.id,
    timId: h.tim.id,
    periodeId: h.periode.id,
    rkAnggotaId: rkAnggota.id,
    kategoriId: kategori.id,
  };
}

describe('Penugasan periodik — full workflow', () => {
  let fx: Fixture;
  let kategoriRepo: PrismaKategoriPekerjaanRepository;
  let siklusRepo: PrismaSiklusPenugasanRepository;
  let aktivitasRepo: PrismaAktivitasRepository;
  let lampiranRepo: PrismaAktivitasLampiranRepository;

  let siklusMingguanId: string;

  beforeAll(async () => {
    await cleanupTestData(prisma);
    fx = await setupFixture();
    kategoriRepo = new PrismaKategoriPekerjaanRepository(prisma);
    siklusRepo = new PrismaSiklusPenugasanRepository(prisma);
    aktivitasRepo = new PrismaAktivitasRepository(prisma);
    lampiranRepo = new PrismaAktivitasLampiranRepository(prisma);
  });

  afterAll(async () => {
    await cleanupTestData(prisma);
    await prisma.$disconnect();
  });

  it('lists active kategori pekerjaan', async () => {
    const result = await new ListKategoriPekerjaanUseCase(kategoriRepo).execute({ isActive: true });
    expect(result.ok).toBe(true);
    expect(result.value.data!.length).toBeGreaterThan(0);
    expect(result.value.data!.some((k) => k.kode === 'DOKUMEN_LAPORAN')).toBe(true);
  });

  it('creates siklus mingguan in DRAFT', async () => {
    const { start, end } = getWeekBounds(new Date('2026-06-02'));
    const result = await new CreateSiklusPenugasanUseCase(siklusRepo).execute({
      timId: fx.timId,
      periodeKinerjaId: fx.periodeId,
      jenis: 'MINGGUAN',
      startDate: start,
      endDate: end,
    });
    expect(result.ok, result.ok ? undefined : result.error.message).toBe(true);
    expect(result.value.siklus!.status).toBe('DRAFT');
    siklusMingguanId = result.value.siklus!.id;
  });

  it('rejects duplicate siklus for same tim/jenis/startDate', async () => {
    const { start, end } = getWeekBounds(new Date('2026-06-02'));
    const dup = await new CreateSiklusPenugasanUseCase(siklusRepo).execute({
      timId: fx.timId,
      periodeKinerjaId: fx.periodeId,
      jenis: 'MINGGUAN',
      startDate: start,
      endDate: end,
    });
    expect(dup.ok).toBe(false);
    expect(dup.error.message).toContain('sudah ada');
  });

  it('releases siklus to DIRILIS', async () => {
    const result = await new ReleaseSiklusPenugasanUseCase(siklusRepo).execute(
      siklusMingguanId,
      fx.ketuaPegawaiId,
    );
    expect(result.ok).toBe(true);
    expect(result.value.siklus!.status).toBe('DIRILIS');
    const json = result.value.siklus!.toJSON();
    expect(json.releasedAt).toBeTruthy();
  });

  it('ketua assigns top-down aktivitas to siklus', async () => {
    const result = await new CreateAktivitasUseCase(aktivitasRepo).execute({
      rkAnggotaId: fx.rkAnggotaId,
      siklusId: siklusMingguanId,
      kategoriPekerjaanId: fx.kategoriId,
      name: 'Susun laporan mingguan',
      status: 'TODO',
      origin: 'TOP_DOWN',
      tipePeriode: 'PERIODIK',
    });
    expect(result.ok, result.ok ? undefined : result.error.message).toBe(true);
    expect(result.value.aktivitas!.origin).toBe('TOP_DOWN');
    expect(result.value.aktivitas!.siklusId).toBe(siklusMingguanId);
  });

  it('anggota proposes bottom-up task (USULAN)', async () => {
    const result = await new ProposeAktivitasUseCase(aktivitasRepo).execute({
      rkAnggotaId: fx.rkAnggotaId,
      siklusId: siklusMingguanId,
      name: 'Tugas insidental usulan anggota',
      description: 'Belum terpikirkan ketua',
    });
    expect(result.ok).toBe(true);
    expect(result.value.aktivitas!.origin).toBe('BOTTOM_UP');
    expect(result.value.aktivitas!.approvalStatus).toBe('USULAN');
  });

  it('ketua approves bottom-up proposal', async () => {
    const pending = await aktivitasRepo.findAll({
      rkAnggotaId: fx.rkAnggotaId,
      approvalStatus: 'USULAN',
    });
    expect(pending.length).toBeGreaterThan(0);

    const result = await new ApproveAktivitasProposalUseCase(aktivitasRepo).execute(
      pending[0].id,
      fx.ketuaPegawaiId,
      siklusMingguanId,
    );
    expect(result.ok).toBe(true);
    expect(result.value.aktivitas!.approvalStatus).toBe('DISETUJUI');
  });

  it('ketua rejects bottom-up proposal with reason', async () => {
    const proposed = await new ProposeAktivitasUseCase(aktivitasRepo).execute({
      rkAnggotaId: fx.rkAnggotaId,
      name: 'Usulan yang ditolak',
    });
    expect(proposed.ok).toBe(true);

    const result = await new RejectAktivitasProposalUseCase(aktivitasRepo).execute(
      proposed.value.aktivitas!.id,
      fx.ketuaPegawaiId,
      'Tugas sudah tercakup di penugasan lain',
    );
    expect(result.ok).toBe(true);
    expect(result.value.aktivitas!.approvalStatus).toBe('DITOLAK');
  });

  describe('lampiran & verifikasi', () => {
    let aktivitasId: string;

    it('blocks submit-review when min lampiran not met', async () => {
      const created = await new CreateAktivitasUseCase(aktivitasRepo).execute({
        rkAnggotaId: fx.rkAnggotaId,
        kategoriPekerjaanId: fx.kategoriId,
        name: 'Aktivitas untuk verifikasi bukti',
        status: 'IN_PROGRESS',
        origin: 'TOP_DOWN',
      });
      expect(created.ok, created.ok ? undefined : created.error.message).toBe(true);
      aktivitasId = created.value.aktivitas!.id;

      const result = await new SubmitAktivitasForReviewUseCase(
        aktivitasRepo,
        lampiranRepo,
        kategoriRepo,
      ).execute(aktivitasId);
      expect(result.ok).toBe(false);
      expect(result.error.message).toMatch(/Minimal/i);
    });

    it('creates lampiran and submits for review', async () => {
      const lampiran = await new CreateAktivitasLampiranUseCase(lampiranRepo).execute({
        aktivitasId,
        jenis: 'DOKUMEN',
        judul: 'Laporan mingguan.pdf',
        filePath: 'storage/aktivitas/test/laporan.pdf',
        mimeType: 'application/pdf',
        sizeBytes: BigInt(1024),
        uploadedById: fx.anggotaPegawaiId,
      });
      expect(lampiran.ok).toBe(true);

      const submit = await new SubmitAktivitasForReviewUseCase(
        aktivitasRepo,
        lampiranRepo,
        kategoriRepo,
      ).execute(aktivitasId);
      expect(submit.ok).toBe(true);
      expect(submit.value.aktivitas!.status).toBe('REVIEW');
    });

    it('ketua approves lampiran and verifies aktivitas to DONE', async () => {
      const lampiranList = await lampiranRepo.findByAktivitasId(aktivitasId);
      expect(lampiranList.length).toBeGreaterThan(0);

      await new ApproveAktivitasLampiranUseCase(lampiranRepo).execute(
        aktivitasId,
        lampiranList[0].id,
        fx.ketuaPegawaiId,
      );

      // Sertakan penilaian (rentangNilai wajib di use case yang sudah diperbarui)
      const verify = await new VerifyAktivitasCompletionUseCase(
        aktivitasRepo,
        lampiranRepo,
      ).execute(aktivitasId, { rentangNilai: 'NILAI_95_100', dinilaiById: fx.ketuaPegawaiId });
      expect(verify.ok).toBe(true);
      expect(verify.value.outcome).toBe('DONE');
      expect(verify.value.aktivitas!.status).toBe('DONE');
    });

    it('rejecting lampiran sends aktivitas to REVISI on verify', async () => {
      const created = await new CreateAktivitasUseCase(aktivitasRepo).execute({
        rkAnggotaId: fx.rkAnggotaId,
        kategoriPekerjaanId: fx.kategoriId,
        name: 'Aktivitas revisi bukti',
        status: 'IN_PROGRESS',
      });
      const id = created.value.aktivitas!.id;

      const lampiran = await new CreateAktivitasLampiranUseCase(lampiranRepo).execute({
        aktivitasId: id,
        jenis: 'FOTO',
        judul: 'Screenshot tidak jelas',
        filePath: 'storage/aktivitas/test/blur.png',
        uploadedById: fx.anggotaPegawaiId,
      });
      await new SubmitAktivitasForReviewUseCase(
        aktivitasRepo,
        lampiranRepo,
        kategoriRepo,
      ).execute(id);

      await new RejectAktivitasLampiranUseCase(lampiranRepo).execute(
        id,
        lampiran.value.lampiran!.id,
        fx.ketuaPegawaiId,
        'Foto tidak terbaca',
      );

      const verify = await new VerifyAktivitasCompletionUseCase(
        aktivitasRepo,
        lampiranRepo,
      ).execute(id);
      expect(verify.value.outcome).toBe('REVISI');
      expect(verify.value.aktivitas!.status).toBe('REVISI');
    });
  });

  it('carry-over: moves incomplete PERIODIK tasks to next siklus on close', async () => {
    const week1 = getWeekBounds(new Date('2026-07-07'));
    const week2 = getWeekBounds(new Date('2026-07-14'));

    const s1 = await new CreateSiklusPenugasanUseCase(siklusRepo).execute({
      timId: fx.timId,
      periodeKinerjaId: fx.periodeId,
      jenis: 'MINGGUAN',
      startDate: week1.start,
      endDate: week1.end,
    });
    expect(s1.ok, s1.ok ? undefined : s1.error.message).toBe(true);

    await new ReleaseSiklusPenugasanUseCase(siklusRepo).execute(
      s1.value.siklus!.id,
      fx.ketuaPegawaiId,
    );

    const s2 = await new CreateSiklusPenugasanUseCase(siklusRepo).execute({
      timId: fx.timId,
      periodeKinerjaId: fx.periodeId,
      jenis: 'MINGGUAN',
      startDate: week2.start,
      endDate: week2.end,
    });
    expect(s2.ok, s2.ok ? undefined : s2.error.message).toBe(true);

    const incomplete = await new CreateAktivitasUseCase(aktivitasRepo).execute({
      rkAnggotaId: fx.rkAnggotaId,
      siklusId: s1.value.siklus!.id,
      name: 'Tugas belum selesai minggu 1',
      status: 'IN_PROGRESS',
      tipePeriode: 'PERIODIK',
      dueDate: week1.end,
    });
    const aktivitasId = incomplete.value.aktivitas!.id;

    const close = await new CloseSiklusPenugasanUseCase(siklusRepo, aktivitasRepo).execute(
      s1.value.siklus!.id,
      'Ada tugas yang dilanjutkan',
    );
    expect(close.ok).toBe(true);
    expect(close.value.carryOverCount).toBeGreaterThanOrEqual(1);

    const after = await aktivitasRepo.findById(aktivitasId);
    expect(after!.siklusId).toBe(s2.value.siklus!.id);
    expect(after!.carryOverCount).toBeGreaterThanOrEqual(1);
    expect(after!.status).toBe('TODO');
  });

  it('carry-over: skips LINTAS_PERIODE tasks', async () => {
    const week3 = getWeekBounds(new Date('2026-08-04'));
    const week4 = getWeekBounds(new Date('2026-08-11'));

    const s3 = await new CreateSiklusPenugasanUseCase(siklusRepo).execute({
      timId: fx.timId,
      jenis: 'MINGGUAN',
      startDate: week3.start,
      endDate: week3.end,
    });
    const s4 = await new CreateSiklusPenugasanUseCase(siklusRepo).execute({
      timId: fx.timId,
      jenis: 'MINGGUAN',
      startDate: week4.start,
      endDate: week4.end,
    });
    expect(s3.ok && s4.ok).toBe(true);

    await new ReleaseSiklusPenugasanUseCase(siklusRepo).execute(
      s3.value.siklus!.id,
      fx.ketuaPegawaiId,
    );

    const lintas = await new CreateAktivitasUseCase(aktivitasRepo).execute({
      rkAnggotaId: fx.rkAnggotaId,
      siklusId: s3.value.siklus!.id,
      name: 'Proyek lintas 3 minggu',
      status: 'IN_PROGRESS',
      tipePeriode: 'LINTAS_PERIODE',
      dueDate: addDays(week3.end, 14),
    });
    const lintasId = lintas.value.aktivitas!.id;

    await new CloseSiklusPenugasanUseCase(siklusRepo, aktivitasRepo).execute(s3.value.siklus!.id);

    const after = await aktivitasRepo.findById(lintasId);
    expect(after!.siklusId).toBe(s3.value.siklus!.id);
    expect(after!.tipePeriode).toBe('LINTAS_PERIODE');
  });
});
