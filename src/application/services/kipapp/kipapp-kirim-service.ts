/**
 * Modul: Application service pengiriman Pelaksanaan ke KIPAPP (Spec #143).
 * Tanggung jawab: Menyiapkan rencana segmen lintas triwulan (`prepare`),
 * mencatat resi per segmen secara atomik (`recordReceipt`), dan menyusun
 * ringkasan status pengiriman untuk daftar/detail aktivitas.
 */

import { createHash } from 'node:crypto';
import type { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import type { AppError } from '@/application/errors/AppError';
import { AuthorizationError } from '@/application/errors/AuthorizationError';
import { NotFoundError } from '@/application/errors/NotFoundError';
import { ValidationError } from '@/application/errors/ValidationError';
import { err, ok, type Result } from '@/shared-kernel/result';
import {
  computeKipappSegmentPayloadHash,
  deriveKipappDeliveryStatus,
  evaluateKipappKirimEligibility,
  formatDateOnlyUtc,
  isOwnedByPegawaiForKipapp,
  planKipappSegments,
  resolveApprovedEvidence,
  splitRangeByCalendarQuarter,
  type KipappDeliveryStatus,
  type KipappDeliverySummary,
  type KipappSegmentAction,
} from '@/core/services/kipapp-kirim';

export interface KipappPreparedSegmentDto {
  segmentStart: string;
  segmentEnd: string;
  action: KipappSegmentAction;
  externalId: string | null;
  payloadHash: string;
  kipappRkId: string;
  title: string;
  description: string | null;
  buktiDukungUrl: string | null;
}

export interface KipappKirimPrepareResult {
  aktivitasId: string;
  kipappRkId: string;
  status: KipappDeliveryStatus;
  hasLocalOnlyEvidence: boolean;
  buktiDukungUrl: string | null;
  segments: KipappPreparedSegmentDto[];
}

export interface KipappKirimReceiptResult {
  receipt: {
    id: string;
    aktivitasId: string;
    segmentStart: string;
    segmentEnd: string;
    externalId: string | null;
    payloadHash: string;
    sentAt: string | null;
    lastError: string | null;
  };
  summary: KipappDeliverySummary;
}

export interface KipappKirimService {
  prepare(input: {
    aktivitasId: string;
    pegawaiId: string;
  }): Promise<Result<KipappKirimPrepareResult, AppError>>;
  recordReceipt(input: {
    aktivitasId: string;
    pegawaiId: string;
    segmentStart: string;
    segmentEnd: string;
    payloadHash: string;
    success: boolean;
    externalId?: string | null;
    errorMessage?: string | null;
  }): Promise<Result<KipappKirimReceiptResult, AppError>>;
  summarizeForAktivitasList(
    aktivitasIds: readonly string[],
    pegawaiId: string,
  ): Promise<Map<string, KipappDeliverySummary>>;
}

export interface KipappKirimServiceDeps {
  prisma: PrismaClient;
  appBaseUrl?: string;
}

function sha256Hex(canonicalPayload: string): string {
  return createHash('sha256').update(canonicalPayload).digest('hex');
}

function toUtcDateOnly(isoDate: string): Date {
  return new Date(`${isoDate}T00:00:00.000Z`);
}

function buildAktivitasKipappInclude() {
  return {
    rkAnggota: {
      select: {
        deletedAt: true,
        anggota: {
          where: { deletedAt: null },
          select: {
            pegawaiId: true,
            kipappRkId: true,
            deletedAt: true,
          },
        },
      },
    },
    lampiran: {
      where: { deletedAt: null, status: 'APPROVED' as const },
      select: {
        status: true,
        deletedAt: true,
        url: true,
        filePath: true,
      },
      orderBy: { createdAt: 'asc' as const },
    },
    kipappReceipts: {
      where: { deletedAt: null },
      select: {
        id: true,
        segmentStart: true,
        segmentEnd: true,
        externalId: true,
        payloadHash: true,
        sentAt: true,
        lastError: true,
      },
    },
  };
}

function computeSummaryForRecord(
  record: {
    id: string;
    name: string;
    description: string | null;
    status: string;
    deletedAt: Date | null;
    pegawaiId: string | null;
    startDate: Date | null;
    dueDate: Date | null;
    completedAt: Date | null;
    rkAnggota: {
      deletedAt: Date | null;
      anggota: Array<{ pegawaiId: string; kipappRkId: string | null; deletedAt: Date | null }>;
    } | null;
    lampiran: Array<{
      status: string;
      deletedAt: Date | null;
      url: string | null;
      filePath: string | null;
    }>;
    kipappReceipts: Array<{
      segmentStart: Date;
      segmentEnd: Date;
      externalId: string | null;
      payloadHash: string;
      sentAt: Date | null;
      lastError: string | null;
    }>;
  },
  pegawaiId: string,
  appBaseUrl: string,
): {
  summary: KipappDeliverySummary;
  evidenceUrl: string | null;
  kipappRkId: string | null;
  plannedSegments: KipappPreparedSegmentDto[];
} {
  const eligibility = evaluateKipappKirimEligibility(record, pegawaiId);
  const evidence = resolveApprovedEvidence(record.lampiran, {
    aktivitasId: record.id,
    appBaseUrl,
  });

  if (!eligibility.eligible) {
    return {
      summary: {
        eligible: false,
        ineligibilityReason: eligibility.reason,
        status: null,
        hasLocalOnlyEvidence: evidence.hasLocalOnlyEvidence,
        totalSegments: 0,
        sentSegments: 0,
      },
      evidenceUrl: evidence.url,
      kipappRkId: null,
      plannedSegments: [],
    };
  }

  const rawSegments = splitRangeByCalendarQuarter(
    eligibility.dateRange.start,
    eligibility.dateRange.end,
  );
  const expectedSegments = rawSegments.map((seg) => ({
    ...seg,
    payloadHash: computeKipappSegmentPayloadHash(
      {
        title: record.name,
        description: record.description,
        segmentStart: seg.segmentStart,
        segmentEnd: seg.segmentEnd,
        kipappRkId: eligibility.kipappRkId,
        buktiDukungUrl: evidence.url,
      },
      sha256Hex,
    ),
  }));

  const planned = planKipappSegments(expectedSegments, record.kipappReceipts);
  const status = deriveKipappDeliveryStatus(expectedSegments, record.kipappReceipts);
  const sentSegments = planned.filter((seg) => seg.action === 'skip').length;

  const plannedSegments: KipappPreparedSegmentDto[] = planned.map((seg) => ({
    segmentStart: seg.segmentStart,
    segmentEnd: seg.segmentEnd,
    action: seg.action,
    externalId: seg.externalId,
    payloadHash: seg.payloadHash,
    kipappRkId: eligibility.kipappRkId,
    title: record.name,
    description: record.description,
    buktiDukungUrl: evidence.url,
  }));

  return {
    summary: {
      eligible: true,
      ineligibilityReason: null,
      status,
      hasLocalOnlyEvidence: evidence.hasLocalOnlyEvidence,
      totalSegments: plannedSegments.length,
      sentSegments,
    },
    evidenceUrl: evidence.url,
    kipappRkId: eligibility.kipappRkId,
    plannedSegments,
  };
}

export function createKipappKirimService(deps: KipappKirimServiceDeps): KipappKirimService {
  const { prisma } = deps;
  const appBaseUrl = (
    deps.appBaseUrl ??
    process.env.NEXT_PUBLIC_APP_URL ??
    'http://localhost:3000'
  ).replace(/\/+$/, '');

  return {
    async prepare({ aktivitasId, pegawaiId }) {
      const record = await prisma.aktivitas.findFirst({
        where: { id: aktivitasId, deletedAt: null },
        include: buildAktivitasKipappInclude(),
      });

      if (!record) {
        return err(new NotFoundError('Aktivitas tidak ditemukan'));
      }

      if (!isOwnedByPegawaiForKipapp(record, pegawaiId)) {
        return err(
          new AuthorizationError('Hanya pemilik aktivitas yang dapat mengirim ke KIPAPP'),
        );
      }

      const computed = computeSummaryForRecord(record, pegawaiId, appBaseUrl);
      if (!computed.summary.eligible || !computed.kipappRkId || !computed.summary.status) {
        return err(
          new ValidationError(
            computed.summary.ineligibilityReason ?? 'Aktivitas tidak layak dikirim ke KIPAPP',
          ),
        );
      }

      return ok({
        aktivitasId: record.id,
        kipappRkId: computed.kipappRkId,
        status: computed.summary.status,
        hasLocalOnlyEvidence: computed.summary.hasLocalOnlyEvidence,
        buktiDukungUrl: computed.evidenceUrl,
        segments: computed.plannedSegments,
      });
    },

    async recordReceipt(input) {
      const {
        aktivitasId,
        pegawaiId,
        segmentStart,
        segmentEnd,
        payloadHash,
        success,
        externalId,
        errorMessage,
      } = input;

      const record = await prisma.aktivitas.findFirst({
        where: { id: aktivitasId, deletedAt: null },
        include: buildAktivitasKipappInclude(),
      });

      if (!record) {
        return err(new NotFoundError('Aktivitas tidak ditemukan'));
      }

      if (!isOwnedByPegawaiForKipapp(record, pegawaiId)) {
        return err(
          new AuthorizationError('Hanya pemilik aktivitas yang dapat mencatat resi KIPAPP'),
        );
      }

      const startDate = toUtcDateOnly(segmentStart);
      const endDate = toUtcDateOnly(segmentEnd);

      const saved = await prisma.$transaction(async (tx) => {
        const existing = await tx.kipappPelaksanaanReceipt.findFirst({
          where: {
            aktivitasId,
            segmentStart: startDate,
            segmentEnd: endDate,
            deletedAt: null,
          },
        });

        if (success) {
          const now = new Date();
          if (existing) {
            return tx.kipappPelaksanaanReceipt.update({
              where: { id: existing.id },
              data: {
                externalId: externalId!,
                payloadHash,
                sentAt: now,
                lastError: null,
              },
            });
          }
          return tx.kipappPelaksanaanReceipt.create({
            data: {
              aktivitasId,
              segmentStart: startDate,
              segmentEnd: endDate,
              externalId: externalId!,
              payloadHash,
              sentAt: now,
              lastError: null,
            },
          });
        }

        const errMsg = errorMessage?.trim() || 'Gagal mengirim segmen pelaksanaan ke KIPAPP.';
        if (existing) {
          // Pertahankan externalId & sentAt lama agar retry PUT tidak kehilangan identitas baris KIPAPP.
          return tx.kipappPelaksanaanReceipt.update({
            where: { id: existing.id },
            data: {
              lastError: errMsg,
            },
          });
        }

        return tx.kipappPelaksanaanReceipt.create({
          data: {
            aktivitasId,
            segmentStart: startDate,
            segmentEnd: endDate,
            externalId: null,
            payloadHash,
            sentAt: null,
            lastError: errMsg,
          },
        });
      });

      const refreshedReceipts = await prisma.kipappPelaksanaanReceipt.findMany({
        where: { aktivitasId, deletedAt: null },
        select: {
          id: true,
          segmentStart: true,
          segmentEnd: true,
          externalId: true,
          payloadHash: true,
          sentAt: true,
          lastError: true,
        },
      });

      const recomputed = computeSummaryForRecord(
        { ...record, kipappReceipts: refreshedReceipts },
        pegawaiId,
        appBaseUrl,
      );

      return ok({
        receipt: {
          id: saved.id,
          aktivitasId: saved.aktivitasId,
          segmentStart: formatDateOnlyUtc(saved.segmentStart) ?? segmentStart,
          segmentEnd: formatDateOnlyUtc(saved.segmentEnd) ?? segmentEnd,
          externalId: saved.externalId,
          payloadHash: saved.payloadHash,
          sentAt: saved.sentAt ? saved.sentAt.toISOString() : null,
          lastError: saved.lastError,
        },
        summary: recomputed.summary,
      });
    },

    async summarizeForAktivitasList(aktivitasIds, pegawaiId) {
      const result = new Map<string, KipappDeliverySummary>();
      if (aktivitasIds.length === 0 || !pegawaiId) return result;
      if (typeof prisma?.aktivitas?.findMany !== 'function') return result;

      const records = await prisma.aktivitas.findMany({
        where: { id: { in: [...aktivitasIds] }, deletedAt: null },
        include: buildAktivitasKipappInclude(),
      });

      for (const record of records) {
        const computed = computeSummaryForRecord(record, pegawaiId, appBaseUrl);
        result.set(record.id, computed.summary);
      }

      return result;
    },
  };
}
