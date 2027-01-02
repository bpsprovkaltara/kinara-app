import { NotFoundError } from '@/application/errors/NotFoundError';
import { getKegiatanProyekId } from '@/application/policies/access-kegiatan-policy';
import { canReadProyek } from '@/application/policies/access-proyek-policy';
import { prisma } from '@/infrastructure/database/prisma/client';
import type { AuthSession } from './session';

export async function requireReadableKegiatan(session: AuthSession, kegiatanId: string) {
  const proyekId = await getKegiatanProyekId(prisma, kegiatanId);
  const pegawai = session.user?.pegawai;
  const scope = { pegawaiId: pegawai?.id ?? '__no_pegawai__', role: pegawai?.role ?? '', unitKerjaId: pegawai?.unitKerja?.id ?? null };
  if (!proyekId || !(await canReadProyek(prisma, scope, proyekId))) throw new NotFoundError('Kegiatan not found');
  return scope.pegawaiId;
}
