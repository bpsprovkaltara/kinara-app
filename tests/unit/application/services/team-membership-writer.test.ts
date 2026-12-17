/**
 * Unit: pintu tulis tunggal keanggotaan tim (team-membership-writer).
 * Tanpa DB — memverifikasi delegasi ke client Prisma-shaped (biasa atau tx),
 * dan perhitungan tanggalMulai/tanggalSelesai dari zona waktu unit kerja
 * tim (ADR 0003).
 */
import { describe, expect, it, vi, setSystemTime } from 'bun:test';
import {
  addTeamMembership,
  changeTeamMembershipRole,
  removeTeamMembership,
} from '@/application/services/team-membership-writer';
import { DEFAULT_UNIT_KERJA_TIMEZONE } from '@/shared/utils/timezone';

function fakeClient(opts: { timUnitTimezone?: string | null; timExists?: boolean } = {}) {
  const { timUnitTimezone = 'Asia/Makassar', timExists = true } = opts;

  return {
    tim: {
      findUnique: vi.fn(async () =>
        timExists ? { unitKerja: timUnitTimezone === null ? null : { timezone: timUnitTimezone } } : null,
      ),
    },
    anggotaTim: {
      create: vi.fn(async ({ data }: any) => ({
        id: 'anggota-1',
        timId: data.timId,
        pegawaiId: data.pegawaiId,
        isKetua: data.isKetua,
        sumber: data.sumber,
        status: 'SESUAI',
        tanggalMulai: data.tanggalMulai,
        tanggalSelesai: null,
        catatan: null,
        createdAt: new Date('2026-01-01'),
        updatedAt: new Date('2026-01-01'),
        deletedAt: null,
      })),
      findUniqueOrThrow: vi.fn(async ({ where }: any) => ({ timId: 'tim-1', ...where })),
      update: vi.fn(async ({ where, data }: any) => ({
        id: where.id,
        timId: 'tim-1',
        pegawaiId: 'peg-1',
        isKetua: data.isKetua ?? false,
        sumber: 'MANUAL',
        status: 'SESUAI',
        tanggalMulai: new Date('2026-01-01'),
        tanggalSelesai: data.tanggalSelesai ?? null,
        catatan: null,
        createdAt: new Date('2026-01-01'),
        updatedAt: new Date('2026-01-02'),
        deletedAt: data.deletedAt ?? null,
      })),
    },
  };
}

describe('team-membership-writer', () => {
  it('addTeamMembership menulis create dengan isKetua default false, sumber MANUAL, dan tanggalMulai dari zona unit kerja', async () => {
    const client = fakeClient({ timUnitTimezone: 'Asia/Makassar' });
    const now = new Date('2026-03-10T16:30:00.000Z'); // 2026-03-11 WITA
    vi.useFakeTimers();
    setSystemTime(now);

    try {
      const result = await addTeamMembership(client as any, { timId: 'tim-1', pegawaiId: 'peg-1' });

      expect(client.tim.findUnique).toHaveBeenCalledWith({
        where: { id: 'tim-1' },
        select: { unitKerja: { select: { timezone: true } } },
      });
      expect(client.anggotaTim.create).toHaveBeenCalledWith({
        data: {
          timId: 'tim-1',
          pegawaiId: 'peg-1',
          isKetua: false,
          sumber: 'MANUAL',
          tanggalMulai: new Date('2026-03-11T00:00:00.000Z'),
        },
      });
      expect(result).toMatchObject({ timId: 'tim-1', pegawaiId: 'peg-1', isKetua: false, sumber: 'MANUAL' });
    } finally {
      vi.useRealTimers();
    }
  });

  it('addTeamMembership meneruskan isKetua true dan sumber KIPAPP bila diminta (mis. impor tim_matriks)', async () => {
    const client = fakeClient();

    await addTeamMembership(client as any, { timId: 'tim-1', pegawaiId: 'peg-ketua', isKetua: true, sumber: 'KIPAPP' });

    expect(client.anggotaTim.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ timId: 'tim-1', pegawaiId: 'peg-ketua', isKetua: true, sumber: 'KIPAPP' }),
      }),
    );
  });

  it('addTeamMembership memakai DEFAULT_UNIT_KERJA_TIMEZONE bila tim tanpa unitKerjaId', async () => {
    const client = fakeClient({ timUnitTimezone: null });

    await addTeamMembership(client as any, { timId: 'tim-tanpa-unit', pegawaiId: 'peg-1' });

    const call = client.anggotaTim.create.mock.calls[0][0];
    const expected = new Date(
      new Intl.DateTimeFormat('en-CA', {
        timeZone: DEFAULT_UNIT_KERJA_TIMEZONE,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(new Date()),
    );
    expect(call.data.tanggalMulai.toISOString().slice(0, 10)).toBe(expected.toISOString().slice(0, 10));
  });

  it('changeTeamMembershipRole menulis update isKetua pada id yang diberikan', async () => {
    const client = fakeClient();

    const result = await changeTeamMembershipRole(client as any, 'anggota-1', true);

    expect(client.anggotaTim.update).toHaveBeenCalledWith({
      where: { id: 'anggota-1' },
      data: { isKetua: true },
    });
    expect(result.isKetua).toBe(true);
  });

  it('removeTeamMembership mengisi tanggalSelesai dan deletedAt BERSAMAAN dalam satu update (bukan hard delete)', async () => {
    const client = fakeClient({ timUnitTimezone: 'Asia/Makassar' });

    await removeTeamMembership(client as any, 'anggota-1');

    expect(client.anggotaTim.findUniqueOrThrow).toHaveBeenCalledWith({
      where: { id: 'anggota-1' },
      select: { timId: true },
    });
    expect(client.anggotaTim.update).toHaveBeenCalledTimes(1);
    const call = client.anggotaTim.update.mock.calls[0][0];
    expect(call.where).toEqual({ id: 'anggota-1' });
    expect(call.data.deletedAt).toBeInstanceOf(Date);
    expect(call.data.tanggalSelesai).toBeInstanceOf(Date);
  });

  it('menerima client biasa maupun client transaksi (bentuk sama) tanpa membedakan', async () => {
    // Simulasi tx: Prisma.TransactionClient punya method model yang identik,
    // hanya tanpa $transaction/$connect — pintu tulis tidak boleh memanggil itu.
    const txLikeClient = fakeClient();

    await addTeamMembership(txLikeClient as any, { timId: 'tim-2', pegawaiId: 'peg-2' });

    expect(txLikeClient.anggotaTim.create).toHaveBeenCalledTimes(1);
  });
});
