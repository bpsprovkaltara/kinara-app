/**
 * Modul: notification-service.ts
 * Tanggung jawab: Helper pengiriman notifikasi ke pengguna;
 *   dipakai di route/service layer sebagai operasi best-effort (tidak menggagalkan request).
 */

import { prisma } from '@/infrastructure/database/prisma/client';

export async function createNotification(
  userId: string,
  title: string,
  message: string,
  link?: string
) {
  try {
    return await prisma.notification.create({
      data: {
        userId,
        title,
        message,
        link,
      },
    });
  } catch (error) {
    console.error('Error creating notification:', error);
    throw error;
  }
}

/**
 * Mengirim notifikasi ke PIC proyek saat status berubah.
 * Jika status baru SELESAI, semua anggota RK Anggota proyek juga dinotifikasi
 * (kecuali PIC utama agar tidak duplikasi).
 * Semua operasi ini best-effort — kegagalan dicatat di console, tidak dilempar.
 */
export async function notifyProyekStatusChanged({
  proyekId,
  newStatus,
  previousStatus,
  proyekName,
  proyekCode,
}: {
  proyekId: string;
  newStatus: string;
  previousStatus: string;
  proyekName: string;
  proyekCode: string;
}): Promise<void> {
  if (newStatus === previousStatus) return;

  try {
    // Ambil PIC utama proyek untuk notifikasi status
    const proyek = await prisma.proyek.findUnique({
      where: { id: proyekId },
      select: {
        pics: {
          where: { isPrimary: true },
          take: 1,
          select: { pegawai: { select: { userId: true } } },
        },
      },
    });

    const statusText = newStatus === 'SELESAI' ? 'selesai' : newStatus.toLowerCase();
    const picUserId = proyek?.pics?.[0]?.pegawai?.userId;

    if (picUserId) {
      await createNotification(
        picUserId,
        `Status Proyek Diperbarui: ${newStatus}`,
        `Proyek "${proyekName}" (${proyekCode}) kini berstatus ${statusText}.`,
        '/proyek',
      ).catch((err) => console.error('notifyProyekStatusChanged PIC error:', err));
    }

    // Broadcast ke semua anggota RK Anggota jika proyek selesai
    if (newStatus === 'SELESAI') {
      const members = await prisma.anggotaRKAnggota.findMany({
        where: { rkAnggota: { proyekId }, deletedAt: null },
        select: { pegawai: { select: { userId: true } } },
      });

      for (const member of members) {
        const memberUserId = member.pegawai?.userId;
        // Hindari duplikasi notifikasi ke PIC
        if (memberUserId && memberUserId !== picUserId) {
          await createNotification(
            memberUserId,
            'Proyek Selesai',
            `Proyek "${proyekName}" (${proyekCode}) di mana Anda terlibat telah selesai.`,
            '/proyek',
          ).catch((err) => console.error('notifyProyekStatusChanged member error:', err));
        }
      }
    }
  } catch (err) {
    console.error('notifyProyekStatusChanged error:', err);
  }
}

/**
 * Mengirim notifikasi ke semua KEPALA saat RK Ketua diajukan.
 * Best-effort — kegagalan dicatat di console, tidak dilempar.
 */
export async function notifyRKKetuaSubmitted({
  rkKetuaName,
  rkKetuaCode,
}: {
  rkKetuaName: string;
  rkKetuaCode: string;
}): Promise<void> {
  try {
    // Notifikasi pengajuan hanya dikirim ke KEPALA — approver satu-satunya
    const admins = await prisma.pegawai.findMany({
      where: { role: 'KEPALA', deletedAt: null },
      select: { userId: true },
    });

    for (const admin of admins) {
      if (admin.userId) {
        await createNotification(
          admin.userId,
          'Rencana Kinerja Ketua Diajukan',
          `Rencana Kinerja Ketua "${rkKetuaName}" (${rkKetuaCode}) telah diajukan dan memerlukan review.`,
          '/rk-ketua',
        ).catch((err) => console.error('notifyRKKetuaSubmitted error:', err));
      }
    }
  } catch (err) {
    console.error('notifyRKKetuaSubmitted error:', err);
  }
}

/**
 * Mengirim notifikasi ke ketua tim saat RK Ketua disetujui atau perlu revisi.
 * Best-effort — kegagalan dicatat di console, tidak dilempar.
 */
export async function notifyRKKetuaReviewed({
  timId,
  status,
  rkKetuaName,
  rkKetuaCode,
}: {
  timId: string;
  status: string;
  rkKetuaName: string;
  rkKetuaCode: string;
}): Promise<void> {
  try {
    const ketua = await prisma.anggotaTim.findFirst({
      where: { timId, isKetua: true, deletedAt: null },
      select: { pegawai: { select: { userId: true } } },
    });

    const ownerUserId = ketua?.pegawai?.userId;
    if (ownerUserId) {
      const statusText = status === 'DISETUJUI' ? 'disetujui' : 'memerlukan revisi';
      await createNotification(
        ownerUserId,
        `Rencana Kinerja Ketua ${status === 'DISETUJUI' ? 'Disetujui' : 'Perlu Revisi'}`,
        `Rencana Kinerja Ketua "${rkKetuaName}" (${rkKetuaCode}) telah ${statusText}.`,
        '/rk-ketua',
      ).catch((err) => console.error('notifyRKKetuaReviewed error:', err));
    }
  } catch (err) {
    console.error('notifyRKKetuaReviewed error:', err);
  }
}

/**
 * Mengirim notifikasi ke Ketua Tim saat RK Anggota diajukan.
 * Ketua Tim ditentukan dari tim yang memiliki proyek terkait RK Anggota.
 * Best-effort — kegagalan dicatat di console, tidak dilempar.
 */
export async function notifyRKAnggotaSubmitted({
  rkAnggotaId,
  rkAnggotaName,
  rkAnggotaCode,
}: {
  rkAnggotaId: string;
  rkAnggotaName: string;
  rkAnggotaCode: string;
}): Promise<void> {
  try {
    // Ambil Ketua Tim dari relasi RKAnggota → Proyek → RKKetua → Tim → AnggotaTim (isKetua)
    const rkAnggota = await prisma.rKAnggota.findUnique({
      where: { id: rkAnggotaId },
      select: {
        proyek: {
          select: {
            rkKetua: {
              select: {
                tim: {
                  select: {
                    anggota: {
                      where: { isKetua: true, deletedAt: null },
                      take: 1,
                      select: { pegawai: { select: { userId: true } } },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    const ketuaTimUserId = rkAnggota?.proyek?.rkKetua?.tim?.anggota?.[0]?.pegawai?.userId;
    if (ketuaTimUserId) {
      await createNotification(
        ketuaTimUserId,
        'Rencana Kinerja Anggota Diajukan',
        `Rencana Kinerja Anggota "${rkAnggotaName}" (${rkAnggotaCode}) telah diajukan dan memerlukan review.`,
        '/rk-anggota',
      ).catch((err) => console.error('notifyRKAnggotaSubmitted error:', err));
    }
  } catch (err) {
    console.error('notifyRKAnggotaSubmitted error:', err);
  }
}

/**
 * Mengirim notifikasi ke semua anggota RK Anggota saat status disetujui atau perlu revisi.
 * Best-effort — kegagalan dicatat di console, tidak dilempar.
 */
export async function notifyRKAnggotaReviewed({
  rkAnggotaId,
  status,
  rkAnggotaName,
  rkAnggotaCode,
}: {
  rkAnggotaId: string;
  status: string;
  rkAnggotaName: string;
  rkAnggotaCode: string;
}): Promise<void> {
  try {
    // Notify semua anggota M2M (AnggotaRKAnggota) yang aktif
    const members = await prisma.anggotaRKAnggota.findMany({
      where: { rkAnggotaId, deletedAt: null },
      select: { pegawai: { select: { userId: true } } },
    });

    const statusText = status === 'DISETUJUI' ? 'disetujui' : 'memerlukan revisi';
    const statusTitle = status === 'DISETUJUI' ? 'Disetujui' : 'Perlu Revisi';

    for (const member of members) {
      if (member.pegawai?.userId) {
        await createNotification(
          member.pegawai.userId,
          `Rencana Kinerja Anggota ${statusTitle}`,
          `Rencana Kinerja Anggota "${rkAnggotaName}" (${rkAnggotaCode}) telah ${statusText}.`,
          '/rk-anggota',
        ).catch((err) => console.error('notifyRKAnggotaReviewed error:', err));
      }
    }
  } catch (err) {
    console.error('notifyRKAnggotaReviewed error:', err);
  }
}

/**
 * Mengirim notifikasi ke Pegawai yang baru ditugaskan sebagai PIC proyek.
 * Best-effort — kegagalan dicatat di console, tidak dilempar.
 */
export async function notifyProyekPicAssigned({
  picId,
  proyekName,
  proyekCode,
}: {
  picId: string;
  proyekName: string;
  proyekCode: string;
}): Promise<void> {
  try {
    const pegawai = await prisma.pegawai.findUnique({
      where: { id: picId },
      select: { userId: true },
    });

    if (pegawai?.userId) {
      await createNotification(
        pegawai.userId,
        'Ditugaskan Sebagai PIC Proyek',
        `Anda ditugaskan sebagai PIC untuk proyek baru: "${proyekName}" (${proyekCode}).`,
        '/proyek',
      ).catch((err) => console.error('notifyProyekPicAssigned error:', err));
    }
  } catch (err) {
    console.error('notifyProyekPicAssigned error:', err);
  }
}
