import { beforeEach, describe, expect, it, vi } from 'bun:test';
import { hoisted } from '../../utils/bun-compat';

const db = hoisted(() => ({
  notification: { create: vi.fn() },
  proyek: { findUnique: vi.fn() },
  anggotaRKAnggota: { findMany: vi.fn() },
  pegawai: { findMany: vi.fn(), findUnique: vi.fn() },
  anggotaTim: { findFirst: vi.fn() },
  rKAnggota: { findUnique: vi.fn() },
}));
vi.mock('@/infrastructure/database/prisma/client', () => ({ prisma: db }));

import {
  createNotification,
  notifyProyekPicAssigned,
  notifyProyekStatusChanged,
  notifyRKAnggotaReviewed,
  notifyRKAnggotaSubmitted,
  notifyRKKetuaReviewed,
  notifyRKKetuaSubmitted,
} from '@/application/services/notification-service';

const recipients = () => db.notification.create.mock.calls.map(([args]) => args.data.userId);
const titles = () => db.notification.create.mock.calls.map(([args]) => args.data.title);
const proyekArgs = { proyekId: 'pr1', proyekName: 'Sensus', proyekCode: 'PRY-01' };

describe('notification-service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    db.notification.create.mockResolvedValue({ id: 'n1' });
  });

  it('createNotification melempar ulang kegagalan DB', async () => {
    db.notification.create.mockRejectedValueOnce(new Error('db down'));
    await expect(createNotification('u1', 't', 'm')).rejects.toThrow('db down');
  });

  describe('notifyProyekStatusChanged', () => {
    it('status sama tidak membaca DB', async () => {
      await notifyProyekStatusChanged({ ...proyekArgs, newStatus: 'DRAFT', previousStatus: 'DRAFT' });
      expect(db.proyek.findUnique).not.toHaveBeenCalled();
    });

    it('status BERJALAN hanya memberi tahu PIC', async () => {
      db.proyek.findUnique.mockResolvedValueOnce({ pics: [{ pegawai: { userId: 'pic' } }] });
      await notifyProyekStatusChanged({ ...proyekArgs, newStatus: 'BERJALAN', previousStatus: 'DRAFT' });
      expect(recipients()).toEqual(['pic']);
      expect(db.notification.create.mock.calls[0][0].data.message).toContain('berstatus berjalan');
      expect(db.anggotaRKAnggota.findMany).not.toHaveBeenCalled();
    });

    it('SELESAI: PIC lalu anggota, tanpa duplikasi PIC dan tanpa anggota tanpa userId', async () => {
      db.proyek.findUnique.mockResolvedValueOnce({ pics: [{ pegawai: { userId: 'pic' } }] });
      db.anggotaRKAnggota.findMany.mockResolvedValueOnce([{ pegawai: { userId: 'pic' } }, { pegawai: { userId: 'm1' } }, { pegawai: null }]);
      await notifyProyekStatusChanged({ ...proyekArgs, newStatus: 'SELESAI', previousStatus: 'BERJALAN' });
      expect(recipients()).toEqual(['pic', 'm1']);
      expect(titles()).toEqual(['Status Proyek Diperbarui: SELESAI', 'Proyek Selesai']);
    });

    it('SELESAI tanpa PIC tetap memberi tahu anggota; error DB ditelan', async () => {
      db.proyek.findUnique.mockResolvedValueOnce(null);
      db.anggotaRKAnggota.findMany.mockResolvedValueOnce([{ pegawai: { userId: 'm1' } }]);
      await notifyProyekStatusChanged({ ...proyekArgs, newStatus: 'SELESAI', previousStatus: 'BERJALAN' });
      expect(recipients()).toEqual(['m1']);
      db.proyek.findUnique.mockRejectedValueOnce(new Error('db down'));
      await expect(notifyProyekStatusChanged({ ...proyekArgs, newStatus: 'SELESAI', previousStatus: 'DRAFT' })).resolves.toBeUndefined();
    });

    it('kegagalan create per penerima tidak menghentikan proses', async () => {
      db.proyek.findUnique.mockResolvedValueOnce({ pics: [{ pegawai: { userId: 'pic' } }] });
      db.anggotaRKAnggota.findMany.mockResolvedValueOnce([{ pegawai: { userId: 'm1' } }]);
      db.notification.create.mockRejectedValue(new Error('gagal'));
      await expect(notifyProyekStatusChanged({ ...proyekArgs, newStatus: 'SELESAI', previousStatus: 'DRAFT' })).resolves.toBeUndefined();
      expect(db.notification.create).toHaveBeenCalledTimes(2);
    });
  });

  it('notifyRKKetuaSubmitted hanya ke PPK yang punya userId; error ditelan', async () => {
    db.pegawai.findMany.mockResolvedValueOnce([{ userId: 'ppk1' }, { userId: null }]);
    await notifyRKKetuaSubmitted({ rkKetuaName: 'RK', rkKetuaCode: 'RKK-01' });
    expect(recipients()).toEqual(['ppk1']);
    expect(db.pegawai.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { role: 'PPK', deletedAt: null } }));
    db.pegawai.findMany.mockRejectedValueOnce(new Error('db'));
    await expect(notifyRKKetuaSubmitted({ rkKetuaName: 'RK', rkKetuaCode: 'RKK-01' })).resolves.toBeUndefined();
  });

  it('notifyRKKetuaReviewed membedakan disetujui dan revisi; tanpa ketua tidak mengirim', async () => {
    db.anggotaTim.findFirst.mockResolvedValue({ pegawai: { userId: 'k1' } });
    await notifyRKKetuaReviewed({ timId: 't1', status: 'DISETUJUI', rkKetuaName: 'RK', rkKetuaCode: 'RKK-01' });
    await notifyRKKetuaReviewed({ timId: 't1', status: 'DITOLAK', rkKetuaName: 'RK', rkKetuaCode: 'RKK-01' });
    expect(titles()).toEqual(['Rencana Kinerja Ketua Disetujui', 'Rencana Kinerja Ketua Perlu Revisi']);
    db.anggotaTim.findFirst.mockResolvedValueOnce(null);
    await notifyRKKetuaReviewed({ timId: 't1', status: 'DISETUJUI', rkKetuaName: 'RK', rkKetuaCode: 'RKK-01' });
    db.anggotaTim.findFirst.mockRejectedValueOnce(new Error('db'));
    await notifyRKKetuaReviewed({ timId: 't1', status: 'DISETUJUI', rkKetuaName: 'RK', rkKetuaCode: 'RKK-01' });
    expect(db.notification.create).toHaveBeenCalledTimes(2);
  });

  it('notifyRKAnggotaSubmitted ke ketua tim; tanpa ketua dan error DB aman', async () => {
    db.rKAnggota.findUnique.mockResolvedValueOnce({ proyek: { rkKetua: { tim: { anggota: [{ pegawai: { userId: 'k1' } }] } } } });
    await notifyRKAnggotaSubmitted({ rkAnggotaId: 'r1', rkAnggotaName: 'RK', rkAnggotaCode: 'RKA-01' });
    db.rKAnggota.findUnique.mockResolvedValueOnce({ proyek: null });
    await notifyRKAnggotaSubmitted({ rkAnggotaId: 'r1', rkAnggotaName: 'RK', rkAnggotaCode: 'RKA-01' });
    db.rKAnggota.findUnique.mockRejectedValueOnce(new Error('db'));
    await notifyRKAnggotaSubmitted({ rkAnggotaId: 'r1', rkAnggotaName: 'RK', rkAnggotaCode: 'RKA-01' });
    expect(recipients()).toEqual(['k1']);
  });

  it('notifyRKAnggotaReviewed ke semua anggota ber-userId dengan judul sesuai status', async () => {
    db.anggotaRKAnggota.findMany.mockResolvedValue([{ pegawai: { userId: 'a1' } }, { pegawai: null }]);
    await notifyRKAnggotaReviewed({ rkAnggotaId: 'r1', status: 'DISETUJUI', rkAnggotaName: 'RK', rkAnggotaCode: 'RKA-01' });
    await notifyRKAnggotaReviewed({ rkAnggotaId: 'r1', status: 'REVISI', rkAnggotaName: 'RK', rkAnggotaCode: 'RKA-01' });
    expect(titles()).toEqual(['Rencana Kinerja Anggota Disetujui', 'Rencana Kinerja Anggota Perlu Revisi']);
    db.anggotaRKAnggota.findMany.mockRejectedValueOnce(new Error('db'));
    await expect(notifyRKAnggotaReviewed({ rkAnggotaId: 'r1', status: 'REVISI', rkAnggotaName: 'RK', rkAnggotaCode: 'RKA-01' })).resolves.toBeUndefined();
  });

  it('notifyProyekPicAssigned hanya bila PIC punya userId; error ditelan', async () => {
    db.pegawai.findUnique.mockResolvedValueOnce({ userId: 'pic' });
    await notifyProyekPicAssigned({ picId: 'p1', proyekName: 'Sensus', proyekCode: 'PRY-01' });
    db.pegawai.findUnique.mockResolvedValueOnce({ userId: null });
    await notifyProyekPicAssigned({ picId: 'p2', proyekName: 'Sensus', proyekCode: 'PRY-01' });
    db.pegawai.findUnique.mockRejectedValueOnce(new Error('db'));
    await notifyProyekPicAssigned({ picId: 'p3', proyekName: 'Sensus', proyekCode: 'PRY-01' });
    expect(recipients()).toEqual(['pic']);
  });
});
