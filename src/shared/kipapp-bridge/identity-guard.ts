/**
 * Modul: Helper pencocokan Identity Guard KIPAPP.
 * Tanggung jawab: Mencocokkan profil sesi KIPAPP aktif secara deterministik terhadap
 * identitas pegawai yang sedang login di Kinara memakai `kipappPegawaiId`, `nip` 18 digit,
 * atau `nipBps`, tanpa pernah mencocokkan nilai kosong atau null.
 */

import type { KipappActiveProfile } from './protocol';

export interface KinaraPegawaiIdentity {
  id?: string;
  kipappPegawaiId?: string | null;
  nip?: string | null;
  nipBps?: string | null;
  namaLengkap?: string | null;
}

export type IdentityMatchBy = 'kipappPegawaiId' | 'nip' | 'nipBps';

export type IdentityMatchFailureReason =
  | 'MISSING_KINARA_IDENTITY'
  | 'MISSING_KIPAPP_PROFILE'
  | 'MISMATCH';

export type IdentityMatchResult =
  | { matched: true; matchedBy: IdentityMatchBy }
  | { matched: false; reason: IdentityMatchFailureReason };

function normalizeIdentifier(value: string | null | undefined, stripSpaces = false): string | null {
  if (typeof value !== 'string') return null;
  const normalized = stripSpaces ? value.replace(/\s+/g, '') : value.trim();
  return normalized.length > 0 ? normalized : null;
}

/**
 * Cocokkan identitas pegawai login Kinara dengan profil sesi aktif KIPAPP.
 * Urutan prioritas: `kipappPegawaiId` → `nip` (18 digit) → `nipBps`.
 */
export function matchKipappIdentity(
  kinaraPegawai: KinaraPegawaiIdentity | null | undefined,
  kipappProfile: KipappActiveProfile | null | undefined,
): IdentityMatchResult {
  const kinaraKipappId = normalizeIdentifier(kinaraPegawai?.kipappPegawaiId);
  const kinaraNip = normalizeIdentifier(kinaraPegawai?.nip, true);
  const kinaraNipBps = normalizeIdentifier(kinaraPegawai?.nipBps, true);

  if (!kinaraKipappId && !kinaraNip && !kinaraNipBps) {
    return { matched: false, reason: 'MISSING_KINARA_IDENTITY' };
  }

  const kipappId = normalizeIdentifier(kipappProfile?.kipappPegawaiId);
  const kipappNip = normalizeIdentifier(kipappProfile?.nip, true);
  const kipappNipBps = normalizeIdentifier(kipappProfile?.nipBps, true);

  if (!kipappId && !kipappNip && !kipappNipBps) {
    return { matched: false, reason: 'MISSING_KIPAPP_PROFILE' };
  }

  if (kinaraKipappId && kipappId && kinaraKipappId === kipappId) {
    return { matched: true, matchedBy: 'kipappPegawaiId' };
  }

  if (kinaraNip && kipappNip && kinaraNip === kipappNip) {
    return { matched: true, matchedBy: 'nip' };
  }

  if (kinaraNipBps && kipappNipBps && kinaraNipBps === kipappNipBps) {
    return { matched: true, matchedBy: 'nipBps' };
  }

  return { matched: false, reason: 'MISMATCH' };
}

/** Format nama dan NIP akun KIPAPP aktif untuk ditampilkan pada pesan peringatan/badge UI. */
export function formatKipappProfileLabel(profile: KipappActiveProfile): string {
  const nama = normalizeIdentifier(profile.nama) ?? 'Akun KIPAPP tidak dikenal';
  const nip = normalizeIdentifier(profile.nip, true);
  if (nip) return `${nama} (NIP ${nip})`;
  const nipBps = normalizeIdentifier(profile.nipBps, true);
  if (nipBps) return `${nama} (NIP BPS ${nipBps})`;
  const kipappId = normalizeIdentifier(profile.kipappPegawaiId);
  if (kipappId) return `${nama} (ID KIPAPP ${kipappId})`;
  return nama;
}
