import { AuthorizationError } from '@/application/errors/AuthorizationError';
import { isAuditor } from '@/application/policies/role-policy';
import { mapErrorToHttp } from '@/interface-adapters/http/map-error-to-http';

/** Gunakan sesudah membaca sesi pada setiap handler yang mengubah data. */
export function auditorWriteDenial(session: Parameters<typeof isAuditor>[0]) {
  if (!isAuditor(session)) return undefined;
  return mapErrorToHttp(new AuthorizationError('AUDITOR hanya memiliki akses baca'));
}
