/**
 * Unit: pintu tulis tunggal keanggotaan tim (team-membership-writer).
 * Tanpa DB — memverifikasi delegasi ke client Prisma-shaped (biasa atau tx).
 */
import { describe, expect, it, vi } from 'vitest';
import {
  addTeamMembership,
  changeTeamMembershipRole,
  removeTeamMembership,
} from '@/application/services/team-membership-writer';

function fakeClient() {
  return {
    anggotaTim: {
      create: vi.fn(async ({ data }: any) => ({
        id: 'anggota-1',
        timId: data.timId,
        pegawaiId: data.pegawaiId,
        isKetua: data.isKetua,
        createdAt: new Date('2026-01-01'),
        updatedAt: new Date('2026-01-01'),
        deletedAt: null,
      })),
      update: vi.fn(async ({ where, data }: any) => ({
        id: where.id,
        timId: 'tim-1',
        pegawaiId: 'peg-1',
        isKetua: data.isKetua ?? false,
        createdAt: new Date('2026-01-01'),
        updatedAt: new Date('2026-01-02'),
        deletedAt: data.deletedAt ?? null,
      })),
    },
  };
}

describe('team-membership-writer', () => {
  it('addTeamMembership menulis create dengan isKetua default false', async () => {
    const client = fakeClient();

    const result = await addTeamMembership(client as any, { timId: 'tim-1', pegawaiId: 'peg-1' });

    expect(client.anggotaTim.create).toHaveBeenCalledWith({
      data: { timId: 'tim-1', pegawaiId: 'peg-1', isKetua: false },
    });
    expect(result).toMatchObject({ timId: 'tim-1', pegawaiId: 'peg-1', isKetua: false });
  });

  it('addTeamMembership meneruskan isKetua true bila diminta (mis. ketua tim baru)', async () => {
    const client = fakeClient();

    await addTeamMembership(client as any, { timId: 'tim-1', pegawaiId: 'peg-ketua', isKetua: true });

    expect(client.anggotaTim.create).toHaveBeenCalledWith({
      data: { timId: 'tim-1', pegawaiId: 'peg-ketua', isKetua: true },
    });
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

  it('removeTeamMembership mengisi deletedAt (soft delete), bukan hard delete', async () => {
    const client = fakeClient();

    await removeTeamMembership(client as any, 'anggota-1');

    expect(client.anggotaTim.update).toHaveBeenCalledTimes(1);
    const call = client.anggotaTim.update.mock.calls[0][0];
    expect(call.where).toEqual({ id: 'anggota-1' });
    expect(call.data.deletedAt).toBeInstanceOf(Date);
  });

  it('menerima client biasa maupun client transaksi (bentuk sama) tanpa membedakan', async () => {
    // Simulasi tx: Prisma.TransactionClient punya method model yang identik,
    // hanya tanpa $transaction/$connect — pintu tulis tidak boleh memanggil itu.
    const txLikeClient = fakeClient();

    await addTeamMembership(txLikeClient as any, { timId: 'tim-2', pegawaiId: 'peg-2' });

    expect(txLikeClient.anggotaTim.create).toHaveBeenCalledTimes(1);
  });
});
