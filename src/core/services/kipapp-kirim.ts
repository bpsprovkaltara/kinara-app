/**
 * Modul: Aturan domain pengiriman Pelaksanaan ke KIPAPP (Spec #143, ADR 0008).
 * Tanggung jawab: Kelayakan aktivitas, fallback tanggal 1 hari, pemotongan batas
 * kalender triwulan tanpa menyimpan identitas triwulan KIPAPP, resolusi bukti dukung
 * APPROVED, payloadHash deterministik, dan derivasi status pengiriman.
 */

export type KipappPayloadSha256Fn = (canonicalPayload: string) => string;

export type KipappDeliveryStatus = 'belum_dikirim' | 'terkirim' | 'perlu_kirim_ulang';

export interface KipappDateRange {
  start: string;
  end: string;
}

export interface KipappDateSegment {
  segmentStart: string;
  segmentEnd: string;
}

export interface KipappResolvedEvidence {
  url: string | null;
  hasLocalOnlyEvidence: boolean;
  source: 'external' | 'local_file' | 'activity_page' | 'none';
}

export interface KipappSegmentReceiptSnapshot {
  segmentStart: string | Date;
  segmentEnd: string | Date;
  externalId: string | null;
  payloadHash: string;
  sentAt: Date | string | null;
  lastError: string | null;
}

export type KipappSegmentAction = 'create' | 'update' | 'skip';

export interface KipappExpectedSegment extends KipappDateSegment {
  payloadHash: string;
}

export interface KipappPlannedSegment extends KipappExpectedSegment {
  action: KipappSegmentAction;
  externalId: string | null;
}

export interface KipappDeliverySummary {
  eligible: boolean;
  ineligibilityReason: string | null;
  status: KipappDeliveryStatus | null;
  hasLocalOnlyEvidence: boolean;
  totalSegments: number;
  sentSegments: number;
}

export interface KipappEligibilityAktivitasInput {
  id: string;
  status: string;
  deletedAt?: Date | null;
  pegawaiId?: string | null;
  startDate?: Date | string | null;
  dueDate?: Date | string | null;
  completedAt?: Date | string | null;
  rkAnggota?: {
    deletedAt?: Date | null;
    anggota: Array<{
      pegawaiId: string;
      kipappRkId?: string | null;
      deletedAt?: Date | null;
    }>;
  } | null;
}

export type KipappEligibilityResult =
  | {
      eligible: true;
      kipappRkId: string;
      dateRange: KipappDateRange;
      reason: null;
    }
  | {
      eligible: false;
      kipappRkId: null;
      dateRange: null;
      reason: string;
    };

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

function getQuarterEndDate(year: number, month: number): string {
  if (month <= 3) return `${year}-03-31`;
  if (month <= 6) return `${year}-06-30`;
  if (month <= 9) return `${year}-09-30`;
  return `${year}-12-31`;
}

function addOneDayUtc(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const next = new Date(Date.UTC(y, m - 1, d + 1));
  return next.toISOString().slice(0, 10);
}

/**
 * Memecah rentang `[start, end]` di batas kalender triwulan (31 Mar, 30 Jun, 30 Sep, 31 Des)
 * menjadi 1..N segmen berurutan tanpa memutasi Aktivitas di Kinara.
 */
export function splitRangeByCalendarQuarter(start: string, end: string): KipappDateSegment[] {
  if (!ISO_DATE_ONLY.test(start) || !ISO_DATE_ONLY.test(end) || start > end) {
    return [];
  }

  const segments: KipappDateSegment[] = [];
  let cursor = start;

  while (cursor <= end) {
    const [year, month] = cursor.split('-').map(Number);
    const quarterEnd = getQuarterEndDate(year, month);
    const segmentEnd = quarterEnd < end ? quarterEnd : end;
    segments.push({ segmentStart: cursor, segmentEnd });
    if (segmentEnd >= end) break;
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
 * Resolusi bukti dukung dari lampiran `APPROVED` aktif:
 * mengutamakan URL eksternal; fallback ke URL berkas atau halaman aktivitas Kinara
 * dengan penanda `hasLocalOnlyEvidence: true`.
 */
export function resolveApprovedEvidence(
  lampiran: readonly KipappLampiranCandidate[],
  options: { aktivitasId: string; appBaseUrl: string },
): KipappResolvedEvidence {
  const baseUrl = options.appBaseUrl.replace(/\/+$/, '');
  const approved = lampiran.filter((item) => !item.deletedAt && item.status === 'APPROVED');

  if (approved.length === 0) {
    return { url: null, hasLocalOnlyEvidence: false, source: 'none' };
  }

  for (const item of approved) {
    const externalUrl = isHttpUrl(item.url);
    if (externalUrl) {
      return { url: externalUrl, hasLocalOnlyEvidence: false, source: 'external' };
    }
  }

  for (const item of approved) {
    const rawPath = item.filePath?.trim();
    if (rawPath) {
      const url = rawPath.startsWith('/api/v1/uploads/')
        ? `${baseUrl}${rawPath}`
        : `${baseUrl}/api/v1/uploads/${rawPath.replace(/^\/+/, '')}`;
      return { url, hasLocalOnlyEvidence: true, source: 'local_file' };
    }
  }

  return {
    url: `${baseUrl}/task?aktivitasId=${encodeURIComponent(options.aktivitasId)}`,
    hasLocalOnlyEvidence: true,
    source: 'activity_page',
  };
}

/** Hitung hash SHA-256 deterministik atas konten relevan satu segmen pelaksanaan. */
export function computeKipappSegmentPayloadHash(
  input: {
    title: string;
    description: string | null;
    segmentStart: string;
    segmentEnd: string;
    kipappRkId: string;
    buktiDukungUrl: string | null;
  },
  sha256: KipappPayloadSha256Fn,
): string {
  const canonical = JSON.stringify({
    title: input.title.trim(),
    description: input.description?.trim() || null,
    segmentStart: input.segmentStart,
    segmentEnd: input.segmentEnd,
    kipappRkId: input.kipappRkId.trim(),
    buktiDukungUrl: input.buktiDukungUrl?.trim() || null,
  });
  return sha256(canonical);
}

function segmentKey(start: string | Date, end: string | Date): string {
  return `${formatDateOnlyUtc(start) ?? ''}::${formatDateOnlyUtc(end) ?? ''}`;
}

/** Rencanakan aksi per segmen (`create`, `update`, atau `skip`) berdasarkan resi aktif. */
export function planKipappSegments(
  expectedSegments: readonly KipappExpectedSegment[],
  receipts: readonly KipappSegmentReceiptSnapshot[],
): KipappPlannedSegment[] {
  const receiptMap = new Map<string, KipappSegmentReceiptSnapshot>();
  for (const receipt of receipts) {
    receiptMap.set(segmentKey(receipt.segmentStart, receipt.segmentEnd), receipt);
  }

  return expectedSegments.map((expected) => {
    const receipt = receiptMap.get(segmentKey(expected.segmentStart, expected.segmentEnd));
    if (
      receipt &&
      receipt.sentAt != null &&
      receipt.externalId &&
      receipt.payloadHash === expected.payloadHash
    ) {
      return {
        ...expected,
        action: 'skip',
        externalId: receipt.externalId,
      };
    }

    if (receipt?.externalId) {
      return {
        ...expected,
        action: 'update',
        externalId: receipt.externalId,
      };
    }

    return {
      ...expected,
      action: 'create',
      externalId: null,
    };
  });
}

/**
 * Derivasi status pengiriman KIPAPP pada aktivitas layak:
 * - `belum_dikirim`: belum ada resi berhasil (`sentAt != null`).
 * - `terkirim`: semua segmen saat ini sudah terkirim dengan `externalId` & `payloadHash` cocok.
 * - `perlu_kirim_ulang`: terkirim parsial, rentang berubah, atau konten berubah setelah terkirim.
 */
export function deriveKipappDeliveryStatus(
  expectedSegments: readonly KipappExpectedSegment[],
  receipts: readonly KipappSegmentReceiptSnapshot[],
): KipappDeliveryStatus {
  const hasAnySent = receipts.some((receipt) => receipt.sentAt != null);
  if (!hasAnySent) {
    return 'belum_dikirim';
  }

  if (expectedSegments.length === 0) {
    return 'perlu_kirim_ulang';
  }

  const planned = planKipappSegments(expectedSegments, receipts);
  const allMatchedAndSent = planned.every((segment) => segment.action === 'skip');
  return allMatchedAndSent ? 'terkirim' : 'perlu_kirim_ulang';
}

/** Cek apakah pegawai pemanggil adalah pemilik aktivitas yang berhak mengirim ke KIPAPP. */
export function isOwnedByPegawaiForKipapp(
  aktivitas: KipappEligibilityAktivitasInput,
  callerPegawaiId: string,
): boolean {
  if (aktivitas.pegawaiId) {
    return aktivitas.pegawaiId === callerPegawaiId;
  }
  const activeMembers = (aktivitas.rkAnggota?.anggota ?? []).filter((a) => !a.deletedAt);
  return activeMembers.some((member) => member.pegawaiId === callerPegawaiId);
}

/** Evaluasi kelayakan penuh sebuah aktivitas untuk di-Kirim sebagai Pelaksanaan ke KIPAPP. */
export function evaluateKipappKirimEligibility(
  aktivitas: KipappEligibilityAktivitasInput,
  callerPegawaiId: string,
): KipappEligibilityResult {
  if (aktivitas.deletedAt) {
    return { eligible: false, kipappRkId: null, dateRange: null, reason: 'Aktivitas sudah dihapus.' };
  }

  if (!isOwnedByPegawaiForKipapp(aktivitas, callerPegawaiId)) {
    return {
      eligible: false,
      kipappRkId: null,
      dateRange: null,
      reason: 'Hanya pemilik aktivitas yang dapat mengirim pelaksanaan ke KIPAPP.',
    };
  }

  if (aktivitas.status !== 'DONE') {
    return {
      eligible: false,
      kipappRkId: null,
      dateRange: null,
      reason: 'Hanya aktivitas berstatus Selesai (DONE) yang dapat dikirim ke KIPAPP.',
    };
  }

  if (!aktivitas.rkAnggota || aktivitas.rkAnggota.deletedAt) {
    return {
      eligible: false,
      kipappRkId: null,
      dateRange: null,
      reason: 'Aktivitas belum tertaut ke RK aktif.',
    };
  }

  const memberRow = aktivitas.rkAnggota.anggota.find(
    (anggota) => !anggota.deletedAt && anggota.pegawaiId === callerPegawaiId,
  );
  const kipappRkId = memberRow?.kipappRkId?.trim() || null;
  if (!kipappRkId) {
    return {
      eligible: false,
      kipappRkId: null,
      dateRange: null,
      reason: 'RK tertaut tidak memiliki identitas KIPAPP (kipappRkId).',
    };
  }

  const dateRange = resolveAktivitasDateRange({
    startDate: aktivitas.startDate,
    dueDate: aktivitas.dueDate,
    completedAt: aktivitas.completedAt,
  });
  if (!dateRange) {
    return {
      eligible: false,
      kipappRkId: null,
      dateRange: null,
      reason: 'Aktivitas tidak memiliki tanggal pelaksanaan yang valid.',
    };
  }

  return {
    eligible: true,
    kipappRkId,
    dateRange,
    reason: null,
  };
}
