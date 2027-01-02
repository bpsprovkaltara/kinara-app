import { resolveGetBahanUseCase } from '@/application/composition/bahan';
import { canSeeBahan } from '@/application/policies/access-bahan-policy';
import { NotFoundError } from '@/application/errors/NotFoundError';
import { unwrap } from './unwrap';

/** Muat bahan yang boleh dilihat aktor; tidak ada atau PERSONAL milik orang lain → 404. */
export async function loadVisibleBahan(id: string, pegawaiId: string | null) {
  const { bahan } = unwrap(await resolveGetBahanUseCase().execute(id));
  if (!canSeeBahan(pegawaiId, bahan)) throw new NotFoundError('Bahan not found');
  return bahan;
}
