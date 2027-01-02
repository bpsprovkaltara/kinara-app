/**
 * Modul: Aturan domain Kirim Pelaksanaan ke KIPAPP (spec #223, ADR 0016).
 * Tanggung jawab: Kepemilikan dan kesiapan aktivitas, rentang tanggal, pemotongan per triwulan,
 * pilihan bukti dukung, payloadHash, rencana per triwulan, dan status pengiriman.
 */

export type KipappPayloadSha256Fn = (canonicalPayload: string) => string;

export type KipappDeliveryStatus = 'belum_dikirim' | 'terkirim' | 'perlu_kirim_ulang' | 'perlu_dicek';

export const KIPAPP_STATUS_LABEL: Record<KipappDeliveryStatus, string> = {
  belum_dikirim: 'Belum dikirim',
  terkirim: 'Terkirim',
  perlu_kirim_ulang: 'Perlu kirim ulang',
  perlu_dicek: 'Perlu dicek',
};

export interface KipappDateRange {
  start: string;
  end: string;
}

export interface KipappTriwulan {
  tahun: number;
  triwulan: number;
}

export interface KipappDateSegment extends KipappTriwulan {
  segmentStart: string;
  segmentEnd: string;
}

export interface KipappResolvedEvidence {
  url: string | null;
  /** Bukti hanya berupa berkas di Kinara, jadi penilai KIPAPP perlu akses Kinara. */
  hasLocalOnlyEvidence: boolean;
  /** Ada bukti yang akan dikirim tetapi belum diperiksa ketua. */
  hasUncheckedEvidence: boolean;
}

export interface KipappReceiptSnapshot extends KipappTriwulan {
  externalId: string | null;
  payloadHash: string;
  sentAt: Date | string | null;
  perluDicek: boolean;
  dikirimDinilai: boolean;
}

/** `check`: hasil kiriman sebelumnya belum pasti, jadi pegawai harus memeriksa daftar KIPAPP dulu. */
export type KipappSegmentAction = 'create' | 'update' | 'skip' | 'check';

export interface KipappIsianKirim {
  /** `null` berarti mengikuti judul aktivitas. */
  capaian: string | null;
  progres: number;
  masukCapaianSkp: boolean;
}

export const ISIAN_KIRIM_BAWAAN: KipappIsianKirim = {
  capaian: null,
  progres: 100,
  masukCapaianSkp: false,
};

export interface KipappDeliverySummary {
  /** Bisa dikirim sekarang untuk minimal satu triwulan. */
  eligible: boolean;
  ineligibilityReason: string | null;
  /** Diturunkan dari resi, jadi tetap ada walaupun aktivitas tidak lagi layak dikirim. */
  status: KipappDeliveryStatus | null;
  siapKirim: boolean;
  /** Pemanggil pemilik aktivitas ini dan boleh menandainya siap kirim. */
  bisaDitandai: boolean;
  isian: KipappIsianKirim;
  hasLocalOnlyEvidence: boolean;
  hasUncheckedEvidence: boolean;
  /** Semua yang terkirim sudah ikut "Kirim untuk dinilai" di KIPAPP. */
  dikirimDinilai: boolean;
  triwulan: Array<
    KipappTriwulan & { rkSkp: { id: string; nama: string } | null; terkirim: boolean }
  >;
}

export interface KipappAktivitasInput {
  status: string;
  approvalStatus?: string | null;
  autoAssessedAt?: Date | null;
  deletedAt?: Date | null;
  rkAnggotaId: string | null;
  pegawaiId?: string | null;
  startDate?: Date | string | null;
  dueDate?: Date | string | null;
  completedAt?: Date | string | null;
  rkAnggota?: {
    deletedAt?: Date | null;
    anggota: Array<{ pegawaiId: string; deletedAt?: Date | null }>;
  } | null;
}

export type KipappKesiapan =
  | { ready: true; dateRange: KipappDateRange; reason: null }
  | { ready: false; dateRange: KipappDateRange | null; reason: string };

export interface KipappLampiranCandidate {
  status: string;
  deletedAt?: Date | null;
  url?: string | null;
  filePath?: string | null;
}

const ISO_DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/** Format Date atau string tanggal ke bentuk kanonik `YYYY-MM-DD` (UTC). */
export function formatDateOnlyUtc(value: Date | string | null | undefined): string | null {
  if (!value) return null;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (ISO_DATE_ONLY.test(trimmed)) return trimmed;
    const parsed = new Date(trimmed);
    if (Number.isNaN(parsed.getTime())) return null;
    return parsed.toISOString().slice(0, 10);
  }
  if (Number.isNaN(value.getTime())) return null;
  return value.toISOString().slice(0, 10);
}

/**
 * Resolusi rentang tanggal pelaksanaan:
 * - `[startDate, dueDate]` bila keduanya tersedia dan `startDate <= dueDate`.
 * - Satu hari `[d, d]` dari `dueDate` lalu `completedAt` bila `startDate` kosong.
 * - Satu hari `[startDate, startDate]` bila hanya `startDate` yang terisi.
 */
export function resolveAktivitasDateRange(input: {
  startDate?: Date | string | null;
  dueDate?: Date | string | null;
  completedAt?: Date | string | null;
}): KipappDateRange | null {
  const start = formatDateOnlyUtc(input.startDate);
  const due = formatDateOnlyUtc(input.dueDate);
  const completed = formatDateOnlyUtc(input.completedAt);

  if (start && due) {
    if (start > due) return null;
    return { start, end: due };
  }

  if (!start) {
    const singleDay = due ?? completed;
    if (!singleDay) return null;
    return { start: singleDay, end: singleDay };
  }

  return { start, end: start };
}

const QUARTER_END = ['03-31', '06-30', '09-30', '12-31'];

export function toTriwulan(isoDate: string): KipappTriwulan {
  const [tahun, month] = isoDate.split('-').map(Number);
  return { tahun, triwulan: Math.ceil(month / 3) };
}

export function triwulanCatatan(dueDate?: string, startDate?: string): KipappTriwulan | null {
  const range = resolveAktivitasDateRange({ startDate, dueDate });
  if (!range) return null;
  const awal = toTriwulan(range.start);
  return triwulanKey(awal) === triwulanKey(toTriwulan(range.end)) ? awal : null;
}

export function triwulanKey({ tahun, triwulan }: KipappTriwulan): string {
  return `${tahun}-${triwulan}`;
}

const ROMAWI = ['I', 'II', 'III', 'IV'];

export function labelTriwulan({ tahun, triwulan }: KipappTriwulan): string {
  return `triwulan ${ROMAWI[triwulan - 1]} ${tahun}`;
}

function addOneDayUtc(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const next = new Date(Date.UTC(y, m - 1, d + 1));
  return next.toISOString().slice(0, 10);
}

/** Memecah rentang `[start, end]` di batas kalender triwulan menjadi 1..N segmen berurutan. */
export function splitRangeByCalendarQuarter(start: string, end: string): KipappDateSegment[] {
  if (!ISO_DATE_ONLY.test(start) || !ISO_DATE_ONLY.test(end) || start > end) return [];

  const segments: KipappDateSegment[] = [];
  let cursor = start;
  while (cursor <= end) {
    const quarter = toTriwulan(cursor);
    const quarterEnd = `${cursor.slice(0, 4)}-${QUARTER_END[quarter.triwulan - 1]}`;
    const segmentEnd = quarterEnd < end ? quarterEnd : end;
    segments.push({ ...quarter, segmentStart: cursor, segmentEnd });
    cursor = addOneDayUtc(segmentEnd);
  }
  return segments;
}

function isHttpUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return null;
}

/**
 * Pilih satu bukti dukung: tautan yang disetujui, tautan yang belum diperiksa, lalu berkas
 * di Kinara. Bukti yang ditolak ketua tidak pernah dipakai.
 */
export function resolveEvidence(
  lampiran: readonly KipappLampiranCandidate[],
  options: { appBaseUrl: string },
): KipappResolvedEvidence {
  const baseUrl = options.appBaseUrl.replace(/\/+$/, '');
  const active = lampiran.filter((item) => !item.deletedAt);
  const ordered = [
    ...active.filter((item) => item.status === 'APPROVED'),
    ...active.filter((item) => item.status === 'PENDING'),
  ];

  const link = ordered.find((item) => isHttpUrl(item.url));
  const chosen = link ?? ordered.find((item) => item.filePath?.trim());
  if (!chosen) return { url: null, hasLocalOnlyEvidence: false, hasUncheckedEvidence: false };

  const filePath = chosen.filePath?.trim() ?? '';
  const uploadPath = filePath.startsWith('/api/v1/uploads/')
    ? filePath
    : `/api/v1/uploads/${filePath.replace(/^\/+/, '')}`;
  return {
    url: link ? isHttpUrl(link.url) : `${baseUrl}${uploadPath}`,
    hasLocalOnlyEvidence: !link,
    hasUncheckedEvidence: chosen.status !== 'APPROVED',
  };
}

/** Hash SHA-256 atas semua isi yang benar-benar dikirim. Deskripsi tidak dikirim, jadi tidak ikut. */
export function computeKipappSegmentPayloadHash(
  input: {
    title: string;
    segmentStart: string;
    segmentEnd: string;
    kipappRkId: string;
    buktiDukungUrl: string | null;
    capaian: string;
    progres: number;
    masukCapaianSkp: boolean;
  },
  sha256: KipappPayloadSha256Fn,
): string {
  return sha256(
    JSON.stringify([
      input.title.trim(),
      input.segmentStart,
      input.segmentEnd,
      input.kipappRkId,
      input.buktiDukungUrl,
      input.capaian.trim(),
      input.progres,
      input.masukCapaianSkp,
    ]),
  );
}

/** Aksi untuk satu triwulan. `payloadHash` null berarti RK SKP tujuannya belum dipilih. */
export function planKipappSegment(
  payloadHash: string | null,
  receipt: KipappReceiptSnapshot | undefined,
): KipappSegmentAction {
  if (receipt?.perluDicek) return 'check';
  if (!receipt?.externalId) return 'create';
  // Yang sudah dikirim untuk dinilai tidak pernah diubah dari Kinara.
  if (receipt.dikirimDinilai) return 'skip';
  return receipt.sentAt && receipt.payloadHash === payloadHash ? 'skip' : 'update';
}

/** Status dari resi. Triwulan yang tidak terpakai lagi atau belum terkirim membuatnya perlu dikirim ulang. */
export function deriveKipappDeliveryStatus(
  expected: ReadonlyArray<KipappTriwulan & { payloadHash: string | null }>,
  receipts: readonly KipappReceiptSnapshot[],
): KipappDeliveryStatus {
  if (receipts.some((receipt) => receipt.perluDicek)) return 'perlu_dicek';
  const sent = receipts.filter((receipt) => receipt.externalId);
  if (sent.length === 0) return 'belum_dikirim';

  const byQuarter = new Map(receipts.map((receipt) => [triwulanKey(receipt), receipt]));
  const expectedKeys = new Set(expected.map(triwulanKey));
  const complete =
    expected.every((item) => planKipappSegment(item.payloadHash, byQuarter.get(triwulanKey(item))) === 'skip') &&
    sent.every((receipt) => receipt.dikirimDinilai || expectedKeys.has(triwulanKey(receipt)));
  return complete ? 'terkirim' : 'perlu_kirim_ulang';
}

/**
 * Pemilik untuk keperluan Kirim. Pada RK tim, pemilik adalah setiap anggota aktif RK itu; kolom
 * `pegawaiId` tidak dipakai karena catatan yang ditautkan belakangan masih menyimpan pencatatnya.
 */
export function isOwnedByPegawaiForKipapp(aktivitas: KipappAktivitasInput, pegawaiId: string): boolean {
  if (!aktivitas.rkAnggotaId || aktivitas.rkAnggota?.deletedAt) return aktivitas.pegawaiId === pegawaiId;
  return (aktivitas.rkAnggota?.anggota ?? []).some(
    (member) => !member.deletedAt && member.pegawaiId === pegawaiId,
  );
}

/** Alasan aktivitas tidak boleh ditandai siap kirim oleh pemiliknya, atau `null` bila boleh. */
export function alasanTidakBisaDitandai(aktivitas: KipappAktivitasInput): string | null {
  if (aktivitas.approvalStatus === 'DITOLAK') return 'Usulan aktivitas ini ditolak ketua.';
  if (aktivitas.rkAnggota?.deletedAt) return 'RK tim aktivitas ini sudah diarsipkan. Tautkan ulang dulu.';
  return null;
}

/** Kesiapan kirim: milik pemanggil, ditandai siap kirim atau `DONE` dari ketua, dan punya tanggal. */
export function evaluateKesiapanKirim(
  aktivitas: KipappAktivitasInput,
  pegawaiId: string,
  siapKirim: boolean,
): KipappKesiapan {
  const dateRange = resolveAktivitasDateRange(aktivitas);
  const notReady = (reason: string): KipappKesiapan => ({ ready: false, dateRange, reason });

  if (aktivitas.deletedAt) return notReady('Aktivitas sudah dihapus.');
  if (!isOwnedByPegawaiForKipapp(aktivitas, pegawaiId)) {
    return notReady('Hanya pemilik aktivitas yang bisa mengirimnya ke KIPAPP.');
  }
  const blocked = alasanTidakBisaDitandai(aktivitas);
  if (blocked) return notReady(blocked);
  // DONE dari sistem saat siklus ditutup bukan keputusan ketua, jadi pemilik tetap harus menandainya.
  const doneByKetua = aktivitas.status === 'DONE' && !aktivitas.autoAssessedAt;
  if (!siapKirim && !doneByKetua) return notReady('Tandai siap kirim dulu.');
  if (!dateRange) return notReady('Isi tanggal aktivitas dulu.');
  return { ready: true, dateRange, reason: null };
}
