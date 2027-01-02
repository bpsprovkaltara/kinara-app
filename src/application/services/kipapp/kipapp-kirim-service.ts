/**
 * Modul: Application service Kirim Pelaksanaan ke KIPAPP (spec #223, ADR 0016).
 * Tanggung jawab: Tanda siap kirim dan isian kirim, pilihan RK SKP per triwulan, pasangan RK tim,
 * rencana kirim, resi, dan status pengiriman. Semua data milik pegawai yang sedang login.
 *
 * Penulisan ke KIPAPP dilakukan ekstensi di peramban. Service ini tidak pernah memanggil KIPAPP.
 */

import { createHash } from 'node:crypto';
import { Prisma, type PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import type { AppError } from '@/application/errors/AppError';
import { AuthorizationError } from '@/application/errors/AuthorizationError';
import { ConflictError } from '@/application/errors/ConflictError';
import { NotFoundError } from '@/application/errors/NotFoundError';
import { ValidationError } from '@/application/errors/ValidationError';
import { err, ok, type Result } from '@/shared-kernel/result';
import {
  ISIAN_KIRIM_BAWAAN,
  alasanTidakBisaDitandai,
  computeKipappSegmentPayloadHash,
  deriveKipappDeliveryStatus,
  evaluateKesiapanKirim,
  isOwnedByPegawaiForKipapp,
  labelTriwulan,
  planKipappSegment,
  resolveEvidence,
  splitRangeByCalendarQuarter,
  toTriwulan,
  triwulanKey,
  type KipappDeliverySummary,
  type KipappSegmentAction,
  type KipappTriwulan,
} from '@/core/services/kipapp-kirim';
import { normalizeNama } from '@/shared/kipapp-bridge/protocol';
import type { IsianKirimInput, KipappKirimReceiptInput } from '@/shared/validations/kipapp-kirim.validation';

export interface KipappRencanaSegmen extends KipappTriwulan {
  segmentStart: string;
  segmentEnd: string;
  action: KipappSegmentAction;
  externalId: string | null;
  payloadHash: string;
  rkSkpId: string;
  rkNama: string;
  kipappSkpId: string;
  kipappRkId: string;
  kegiatan: string;
  capaian: string;
  progres: number;
  masukCapaianSkp: boolean;
  dataDukung: string | null;
}

export interface KipappResi extends KipappTriwulan {
  id: string;
  kipappSkpId: string;
  externalId: string;
  /** Aktivitas tidak lagi punya tanggal di triwulan ini, jadi Pelaksanaan lamanya perlu dihapus. */
  tidakTerpakai: boolean;
  dikirimDinilai: boolean;
}

export interface KipappRencanaAktivitas {
  aktivitasId: string;
  nama: string;
  /** Kenapa tidak ada yang bisa dikirim; `null` bila ada. */
  alasan: string | null;
  hasLocalOnlyEvidence: boolean;
  hasUncheckedEvidence: boolean;
  segmen: KipappRencanaSegmen[];
  triwulanTanpaRk: KipappTriwulan[];
  /** Ada kiriman yang mungkin tersimpan di KIPAPP tanpa diketahui ID-nya, di triwulan mana pun. */
  adaBelumPasti: boolean;
  resi: KipappResi[];
}

export interface KipappRencanaKirim {
  aktivitas: KipappRencanaAktivitas[];
  /** ID Pelaksanaan milik pemanggil yang berasal dari Kinara; dipakai untuk mengenali yang serupa. */
  externalIdKinara: string[];
}

export interface PilihanRkSkp {
  /** `PASANGAN`: aktivitas pada RK tim, jadi pilihan berlaku untuk semua aktivitas pada RK itu. */
  jenis: 'TAUTAN' | 'PASANGAN';
  triwulan: Array<
    KipappTriwulan & {
      dipilihId: string | null;
      pilihan: Array<{ id: string; nama: string; jenis: 'UTAMA' | 'TAMBAHAN'; namaTim: string | null; disarankan: boolean }>;
    }
  >;
}

export interface KipappKirimService {
  /** Saklar `KIPAPP_KIRIM` terbuka untuk pegawai ini. */
  isOpenFor(pegawaiId: string): Promise<boolean>;
  prepare(input: { aktivitasIds: string[]; pegawaiId: string }): Promise<Result<KipappRencanaKirim, AppError>>;
  recordReceipt(
    input: KipappKirimReceiptInput & { pegawaiId: string },
  ): Promise<Result<KipappDeliverySummary, AppError>>;
  /** Tutup resi sesudah Pelaksanaannya dipastikan hilang dari KIPAPP. */
  closeReceipt(input: { receiptId: string; pegawaiId: string }): Promise<Result<null, AppError>>;
  saveIsian(
    input: IsianKirimInput & { aktivitasId: string; pegawaiId: string },
  ): Promise<Result<KipappDeliverySummary, AppError>>;
  listRkSkp(input: { aktivitasId: string; pegawaiId: string }): Promise<Result<PilihanRkSkp, AppError>>;
  pilihRkSkp(
    input: KipappTriwulan & { aktivitasId: string; pegawaiId: string; rkSkpId: string | null },
  ): Promise<Result<KipappDeliverySummary, AppError>>;
  setPasangan(input: {
    pegawaiId: string;
    rkSkpId: string;
    rkAnggotaId: string | null;
  }): Promise<Result<null, AppError>>;
  /** Pegawai yang Pelaksanaan terkirimnya kini berbeda dari isi aktivitas. */
  findPegawaiPerluKirimUlang(aktivitasId: string): Promise<string[]>;
  summarizeForAktivitasList(
    aktivitasIds: readonly string[],
    pegawaiId: string,
  ): Promise<Map<string, KipappDeliverySummary>>;
}

const rkSkpSelect = {
  id: true,
  nama: true,
  jenis: true,
  kipappRkId: true,
  rkAnggotaId: true,
  deletedAt: true,
  skpPegawai: {
    select: { pegawaiId: true, kipappSkpId: true, tahun: true, triwulan: true, deletedAt: true },
  },
} satisfies Prisma.RkSkpSelect;

const aktivitasInclude = (pegawaiId: string) =>
  ({
    rkAnggota: {
      select: {
        deletedAt: true,
        anggota: { where: { deletedAt: null, pegawaiId }, select: { pegawaiId: true } },
      },
    },
    lampiran: {
      where: { deletedAt: null, status: { not: 'REJECTED' } },
      select: { status: true, url: true, filePath: true },
      orderBy: { createdAt: 'asc' },
    },
    isianKirim: { where: { pegawaiId } },
    tautanRkSkp: { where: { deletedAt: null }, select: { rkSkp: { select: rkSkpSelect } } },
    kipappReceipts: {
      where: { deletedAt: null, pegawaiId },
      include: { rkSkp: { select: { skpPegawai: { select: { kipappSkpId: true } } } } },
    },
  }) satisfies Prisma.AktivitasInclude;

type AktivitasRecord = Prisma.AktivitasGetPayload<{ include: ReturnType<typeof aktivitasInclude> }>;
type RkSkpRecord = Prisma.RkSkpGetPayload<{ select: typeof rkSkpSelect }>;

const sha256Hex = (payload: string) => createHash('sha256').update(payload).digest('hex');
const toDate = (isoDate: string) => new Date(`${isoDate}T00:00:00.000Z`);
const PESAN_BUKAN_PEMILIK = 'Aktivitas tidak ditemukan atau bukan milik Anda.';

export function createKipappKirimService({
  prisma,
  isEnabled,
  appBaseUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000',
}: {
  prisma: PrismaClient;
  isEnabled: (nip: string) => boolean;
  appBaseUrl?: string;
}): KipappKirimService {
  async function isOpenFor(pegawaiId: string): Promise<boolean> {
    const pegawai = await prisma.pegawai.findFirst({
      where: { id: pegawaiId, deletedAt: null },
      select: { nip: true },
    });
    return Boolean(pegawai && isEnabled(pegawai.nip));
  }

  async function requireOpen(pegawaiId: string): Promise<Result<null, AppError>> {
    return (await isOpenFor(pegawaiId))
      ? ok(null)
      : err(new AuthorizationError('Kirim ke KIPAPP belum dibuka untuk akun ini.'));
  }

  /** Muat aktivitas beserta pasangan RK tim milik pemanggil, tanpa kueri per baris. */
  async function load(aktivitasIds: readonly string[], pegawaiId: string) {
    const records: AktivitasRecord[] = await prisma.aktivitas.findMany({
      where: { id: { in: [...aktivitasIds] }, deletedAt: null },
      include: aktivitasInclude(pegawaiId),
    });
    const rkAnggotaIds = [...new Set(records.flatMap((record) => record.rkAnggotaId ?? []))];
    const pasangan: RkSkpRecord[] =
      rkAnggotaIds.length === 0
        ? []
        : await prisma.rkSkp.findMany({
            where: {
              rkAnggotaId: { in: rkAnggotaIds },
              deletedAt: null,
              skpPegawai: { pegawaiId, deletedAt: null },
            },
            select: rkSkpSelect,
          });
    return { records, pasangan };
  }

  function compute(record: AktivitasRecord, pasangan: RkSkpRecord[], pegawaiId: string) {
    const isian = record.isianKirim.at(0);
    const isOwned = isOwnedByPegawaiForKipapp(record, pegawaiId);
    const kesiapan = evaluateKesiapanKirim(record, pegawaiId, Boolean(isian?.siapKirimAt));
    const evidence = resolveEvidence(record.lampiran, { appBaseUrl });
    // Ketua tidak bisa membuka catatan pada RK SKP, jadi "belum diperiksa" hanya berarti pada RK tim.
    const hasUncheckedEvidence = Boolean(record.rkAnggotaId) && evidence.hasUncheckedEvidence;

    const kandidat = record.rkAnggotaId
      ? pasangan.filter((rk) => rk.rkAnggotaId === record.rkAnggotaId)
      : record.tautanRkSkp.map((tautan) => tautan.rkSkp);
    const rkPerTriwulan = new Map(
      kandidat
        .filter((rk) => !rk.deletedAt && !rk.skpPegawai.deletedAt && rk.skpPegawai.pegawaiId === pegawaiId)
        .map((rk) => [triwulanKey(rk.skpPegawai), rk]),
    );
    const receipts = record.kipappReceipts.flatMap((receipt) =>
      receipt.tahun && receipt.triwulan
        ? [{ ...receipt, tahun: receipt.tahun, triwulan: receipt.triwulan }]
        : [],
    );
    const receiptPerTriwulan = new Map(receipts.map((receipt) => [triwulanKey(receipt), receipt]));

    const isi = {
      kegiatan: record.name.trim(),
      capaian: isian?.capaian?.trim() || record.name.trim(),
      progres: isian?.progres ?? ISIAN_KIRIM_BAWAAN.progres,
      masukCapaianSkp: isian?.masukCapaianSkp ?? ISIAN_KIRIM_BAWAAN.masukCapaianSkp,
      dataDukung: evidence.url,
    };
    const range = isOwned ? kesiapan.dateRange : null;
    const segmen = (range ? splitRangeByCalendarQuarter(range.start, range.end) : []).map((segment) => {
      const rk = rkPerTriwulan.get(triwulanKey(segment)) ?? null;
      const receipt = receiptPerTriwulan.get(triwulanKey(segment));
      const payloadHash = rk
        ? computeKipappSegmentPayloadHash(
            {
              title: isi.kegiatan,
              segmentStart: segment.segmentStart,
              segmentEnd: segment.segmentEnd,
              kipappRkId: rk.kipappRkId,
              buktiDukungUrl: isi.dataDukung,
              capaian: isi.capaian,
              progres: isi.progres,
              masukCapaianSkp: isi.masukCapaianSkp,
            },
            sha256Hex,
          )
        : null;
      return { segment, rk, receipt, payloadHash, action: planKipappSegment(payloadHash, receipt) };
    });

    const tanpaRk = segmen.filter((item) => !item.rk && item.action !== 'skip');
    const terpakai = new Set(segmen.map((item) => triwulanKey(item.segment)));
    let alasan = kesiapan.reason;
    if (!alasan && segmen.every((item) => !item.rk || item.action === 'skip')) {
      alasan = tanpaRk.length > 0
        ? `Pilih RK di SKP ${tanpaRk.map((item) => labelTriwulan(item.segment)).join(' dan ')} dulu.`
        : null;
    }

    const sent = receipts.filter((receipt) => receipt.externalId);
    const summary: KipappDeliverySummary = {
      eligible: kesiapan.ready && !alasan,
      ineligibilityReason: alasan,
      status:
        receipts.length > 0 || kesiapan.ready
          ? deriveKipappDeliveryStatus(
              segmen.map((item) => ({ ...item.segment, payloadHash: item.payloadHash })),
              receipts,
            )
          : null,
      siapKirim: Boolean(isian?.siapKirimAt),
      bisaDitandai: isOwned && alasanTidakBisaDitandai(record) === null,
      isian: isian
        ? { capaian: isian.capaian, progres: isian.progres, masukCapaianSkp: isian.masukCapaianSkp }
        : ISIAN_KIRIM_BAWAAN,
      hasLocalOnlyEvidence: isOwned && evidence.hasLocalOnlyEvidence,
      hasUncheckedEvidence: isOwned && hasUncheckedEvidence,
      dikirimDinilai: sent.length > 0 && sent.every((receipt) => receipt.dikirimDinilai),
      triwulan: segmen.map(({ segment, rk, action }) => ({
        tahun: segment.tahun,
        triwulan: segment.triwulan,
        rkSkp: rk ? { id: rk.id, nama: rk.nama } : null,
        terkirim: action === 'skip',
      })),
    };

    const rencana: KipappRencanaAktivitas = {
      aktivitasId: record.id,
      nama: record.name,
      alasan,
      hasLocalOnlyEvidence: evidence.hasLocalOnlyEvidence,
      hasUncheckedEvidence,
      segmen: kesiapan.ready
        ? segmen.flatMap(({ segment, rk, receipt, payloadHash, action }) =>
            rk && payloadHash
              ? [
                  {
                    ...segment,
                    ...isi,
                    action,
                    payloadHash,
                    externalId: receipt?.externalId ?? null,
                    rkSkpId: rk.id,
                    rkNama: rk.nama,
                    kipappSkpId: rk.skpPegawai.kipappSkpId,
                    kipappRkId: rk.kipappRkId,
                  },
                ]
              : [],
          )
        : [],
      triwulanTanpaRk: tanpaRk.map(({ segment: { tahun, triwulan } }) => ({ tahun, triwulan })),
      adaBelumPasti: receipts.some((receipt) => receipt.perluDicek),
      resi: receipts.flatMap((receipt) =>
        receipt.externalId && receipt.rkSkp
          ? [
              {
                id: receipt.id,
                tahun: receipt.tahun,
                triwulan: receipt.triwulan,
                kipappSkpId: receipt.rkSkp.skpPegawai.kipappSkpId,
                externalId: receipt.externalId,
                // Tanpa tanggal tidak diketahui triwulan mana yang dipakai, jadi tidak ada yang dianggap lama.
                tidakTerpakai: range !== null && !terpakai.has(triwulanKey(receipt)),
                dikirimDinilai: receipt.dikirimDinilai,
              },
            ]
          : [],
      ),
    };
    return { isOwned, summary, rencana };
  }

  async function summarizeOne(aktivitasId: string, pegawaiId: string): Promise<KipappDeliverySummary> {
    const { records, pasangan } = await load([aktivitasId], pegawaiId);
    return compute(records[0], pasangan, pegawaiId).summary;
  }

  /** Aktivitas milik pemanggil. Yang bukan miliknya dijawab sama dengan yang tidak ada. */
  async function loadOwned(aktivitasId: string, pegawaiId: string) {
    const open = await requireOpen(pegawaiId);
    if (!open.ok) return open;
    const { records, pasangan } = await load([aktivitasId], pegawaiId);
    const record = records.at(0);
    if (!record || !isOwnedByPegawaiForKipapp(record, pegawaiId)) {
      return err(new NotFoundError(PESAN_BUKAN_PEMILIK));
    }
    return ok({ record, pasangan });
  }

  async function pasangkan(
    tx: Prisma.TransactionClient,
    skpPegawaiId: string,
    rkAnggotaId: string,
    rkSkpId: string | null,
  ) {
    await tx.rkSkp.updateMany({ where: { skpPegawaiId, rkAnggotaId }, data: { rkAnggotaId: null } });
    if (rkSkpId) await tx.rkSkp.update({ where: { id: rkSkpId }, data: { rkAnggotaId } });
  }

  return {
    isOpenFor,

    async prepare({ aktivitasIds, pegawaiId }) {
      const open = await requireOpen(pegawaiId);
      if (!open.ok) return open;
      const { records, pasangan } = await load(aktivitasIds, pegawaiId);
      const byId = new Map(records.map((record) => [record.id, record]));

      const aktivitas = aktivitasIds.map((aktivitasId): KipappRencanaAktivitas => {
        const record = byId.get(aktivitasId);
        const computed = record && compute(record, pasangan, pegawaiId);
        if (computed && (computed.isOwned || computed.rencana.resi.length > 0 || computed.rencana.adaBelumPasti)) {
          return computed.rencana;
        }
        return {
          aktivitasId, nama: '', alasan: PESAN_BUKAN_PEMILIK, hasLocalOnlyEvidence: false,
          hasUncheckedEvidence: false, segmen: [], triwulanTanpaRk: [], adaBelumPasti: false, resi: [],
        };
      });
      const kinara = await prisma.kipappPelaksanaanReceipt.findMany({
        where: { pegawaiId, deletedAt: null, externalId: { not: null }, aktivitas: { deletedAt: null } },
        select: { externalId: true },
      });
      return ok({ aktivitas, externalIdKinara: kinara.flatMap((row) => row.externalId ?? []) });
    },

    async recordReceipt({ aktivitasId, pegawaiId, rkSkpId, segmentStart, segmentEnd, payloadHash, hasil, ...rest }) {
      const owned = await loadOwned(aktivitasId, pegawaiId);
      if (!owned.ok) return owned;
      const { tahun, triwulan } = toTriwulan(segmentStart);
      if (segmentStart > segmentEnd || triwulanKey(toTriwulan(segmentEnd)) !== triwulanKey({ tahun, triwulan })) {
        return err(new ValidationError('Tanggal Pelaksanaan harus berada di satu triwulan.'));
      }
      const rkSkp = await prisma.rkSkp.findFirst({
        where: { id: rkSkpId, skpPegawai: { pegawaiId, tahun, triwulan } },
        select: { id: true },
      });
      if (!rkSkp) return err(new NotFoundError('RK SKP untuk triwulan itu tidak ditemukan.'));

      const externalId = hasil === 'terkirim' ? (rest.externalId ?? null) : null;
      const pesan = rest.pesan || 'Pelaksanaan gagal dikirim ke KIPAPP.';
      const saved = await prisma.$transaction(async (tx) => {
        // Dua tab yang mengirim aktivitas yang sama tidak boleh membuat dua resi.
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`kirim-kipapp:${pegawaiId}`}, 0))`;
        const where = { pegawaiId, deletedAt: null };
        const existing = await tx.kipappPelaksanaanReceipt.findFirst({
          where: { ...where, aktivitasId, tahun, triwulan },
          select: { id: true, externalId: true },
        });
        if (externalId) {
          const taken = await tx.kipappPelaksanaanReceipt.findFirst({
            where: { ...where, externalId, aktivitas: { deletedAt: null }, NOT: { id: existing?.id ?? '' } },
            select: { id: true },
          });
          if (taken) return false;
        }

        const data = externalId
          ? {
              rkSkpId, externalId, payloadHash,
              segmentStart: toDate(segmentStart), segmentEnd: toDate(segmentEnd),
              sentAt: new Date(), lastError: null, perluDicek: false, dikirimDinilai: false,
            }
          : {
              lastError: pesan,
              // Mengulang perubahan pada ID yang sudah dikenal aman, jadi hanya pembuatan yang perlu dicek. ID lama
              // dilepas karena sudah hilang dari KIPAPP. Gagal biasa tidak menghapus tanda dari kiriman sebelumnya.
              ...(hasil === 'perlu_dicek' && (!existing?.externalId || rest.externalId !== existing.externalId)
                ? { perluDicek: true, externalId: null }
                : {}),
            };
        if (existing) {
          await tx.kipappPelaksanaanReceipt.update({ where: { id: existing.id }, data });
        } else {
          await tx.kipappPelaksanaanReceipt.create({
            data: {
              aktivitasId, pegawaiId, tahun, triwulan, rkSkpId, payloadHash,
              segmentStart: toDate(segmentStart), segmentEnd: toDate(segmentEnd), ...data,
            },
          });
        }
        return true;
      });
      if (!saved) return err(new ConflictError('Pelaksanaan itu sudah dipakai aktivitas lain di Kinara.'));
      return ok(await summarizeOne(aktivitasId, pegawaiId));
    },

    async closeReceipt({ receiptId, pegawaiId }) {
      const open = await requireOpen(pegawaiId);
      if (!open.ok) return open;
      const { count } = await prisma.kipappPelaksanaanReceipt.updateMany({
        where: { id: receiptId, pegawaiId, deletedAt: null },
        data: { deletedAt: new Date() },
      });
      return count === 1 ? ok(null) : err(new NotFoundError('Resi tidak ditemukan.'));
    },

    async saveIsian({ aktivitasId, pegawaiId, siapKirim, capaian, progres, masukCapaianSkp }) {
      const owned = await loadOwned(aktivitasId, pegawaiId);
      if (!owned.ok) return owned;
      const { record } = owned.value;
      if (siapKirim) {
        const blocked = alasanTidakBisaDitandai(record);
        if (blocked) return err(new ValidationError(blocked));
      }
      if (siapKirim === false && record.kipappReceipts.some((receipt) => receipt.externalId || receipt.perluDicek)) {
        return err(new ConflictError('Tanda siap kirim tidak bisa dibatalkan karena aktivitas sudah pernah dikirim.'));
      }

      const data = {
        ...(capaian !== undefined ? { capaian: capaian || null } : {}),
        ...(progres !== undefined ? { progres } : {}),
        ...(masukCapaianSkp !== undefined ? { masukCapaianSkp } : {}),
        ...(siapKirim !== undefined
          ? { siapKirimAt: siapKirim ? (record.isianKirim.at(0)?.siapKirimAt ?? new Date()) : null }
          : {}),
      };
      await prisma.aktivitasIsianKirim.upsert({
        where: { aktivitasId_pegawaiId: { aktivitasId, pegawaiId } },
        create: { aktivitasId, pegawaiId, ...data },
        update: data,
      });
      return ok(await summarizeOne(aktivitasId, pegawaiId));
    },

    async listRkSkp({ aktivitasId, pegawaiId }) {
      const owned = await loadOwned(aktivitasId, pegawaiId);
      if (!owned.ok) return owned;
      const { record, pasangan } = owned.value;
      const { dateRange } = evaluateKesiapanKirim(record, pegawaiId, true);
      if (!dateRange) return err(new ValidationError('Isi tanggal aktivitas dulu.'));
      const triwulan = splitRangeByCalendarQuarter(dateRange.start, dateRange.end);

      const [rkSkp, rkTim] = await Promise.all([
        prisma.rkSkp.findMany({
          where: {
            deletedAt: null,
            ...(record.rkAnggotaId ? { jenis: 'UTAMA' as const } : {}),
            skpPegawai: {
              pegawaiId,
              deletedAt: null,
              OR: triwulan.map(({ tahun, triwulan: nomor }) => ({ tahun, triwulan: nomor })),
            },
          },
          orderBy: [{ jenis: 'asc' }, { nama: 'asc' }],
          select: { ...rkSkpSelect, namaTim: true, kipappTimId: true },
        }),
        record.rkAnggotaId
          ? prisma.rKAnggota.findUnique({
              where: { id: record.rkAnggotaId },
              select: { name: true, proyek: { select: { rkKetua: { select: { tim: { select: { kipappTimId: true } } } } } } },
            })
          : null,
      ]);
      const timId = rkTim?.proyek.rkKetua?.tim.kipappTimId;
      const dipilih = new Set(
        record.rkAnggotaId ? pasangan.map((rk) => rk.id) : record.tautanRkSkp.map(({ rkSkp: rk }) => rk.id),
      );
      return ok({
        jenis: record.rkAnggotaId ? 'PASANGAN' : 'TAUTAN',
        triwulan: triwulan.map(({ tahun, triwulan: nomor }) => {
          const pilihan = rkSkp.filter((rk) => rk.skpPegawai.tahun === tahun && rk.skpPegawai.triwulan === nomor);
          return {
            tahun,
            triwulan: nomor,
            dipilihId: pilihan.find((rk) => dipilih.has(rk.id))?.id ?? null,
            pilihan: pilihan.map(({ id, nama, jenis, namaTim, kipappTimId }) => ({
              id, nama, jenis, namaTim,
              disarankan: Boolean(
                rkTim && timId && timId === kipappTimId && normalizeNama(nama) === normalizeNama(rkTim.name),
              ),
            })),
          };
        }),
      });
    },

    async pilihRkSkp({ aktivitasId, pegawaiId, tahun, triwulan, rkSkpId }) {
      const owned = await loadOwned(aktivitasId, pegawaiId);
      if (!owned.ok) return owned;
      const { rkAnggotaId } = owned.value.record;
      const rk = rkSkpId
        ? await prisma.rkSkp.findFirst({
            where: { id: rkSkpId, deletedAt: null, skpPegawai: { pegawaiId, tahun, triwulan, deletedAt: null } },
            select: { id: true, jenis: true, skpPegawaiId: true, rkAnggotaId: true },
          })
        : null;
      if (rkSkpId && !rk) return err(new NotFoundError('RK itu tidak ada di SKP Anda untuk triwulan tersebut.'));
      if (rkAnggotaId && rk?.jenis === 'TAMBAHAN') {
        return err(new ValidationError('RK Tambahan tidak bisa dipasangkan dengan RK tim.'));
      }
      if (rkAnggotaId && rk?.rkAnggotaId && rk.rkAnggotaId !== rkAnggotaId) {
        return err(new ConflictError('RK itu sudah berpasangan dengan RK tim lain. Ubah dulu di halaman SKP Saya.'));
      }

      const changed = await prisma.$transaction(async (tx) => {
        // Kunci baris aktivitas: penautan ke RK tim yang bersamaan tidak boleh menghasilkan dua jenis tautan.
        const [current] = await tx.$queryRaw<Array<{ rk_anggota_id: string | null }>>`
          SELECT rk_anggota_id FROM aktivitas WHERE id = ${aktivitasId} FOR UPDATE`;
        if (current?.rk_anggota_id !== rkAnggotaId) return false;
        if (rkAnggotaId) {
          const skp = await tx.skpPegawai.findMany({ where: { pegawaiId, tahun, triwulan }, select: { id: true } });
          for (const { id } of skp) {
            await pasangkan(tx, id, rkAnggotaId, rk?.skpPegawaiId === id ? rk.id : null);
          }
          return true;
        }
        await tx.aktivitasRkSkp.updateMany({
          where: { aktivitasId, tahun, triwulan, deletedAt: null },
          data: { deletedAt: new Date() },
        });
        if (rk) await tx.aktivitasRkSkp.create({ data: { aktivitasId, rkSkpId: rk.id, tahun, triwulan } });
        return true;
      });
      if (!changed) return err(new ConflictError('Tautan aktivitas baru saja berubah. Muat ulang lalu coba lagi.'));
      return ok(await summarizeOne(aktivitasId, pegawaiId));
    },

    async setPasangan({ pegawaiId, rkSkpId, rkAnggotaId }) {
      const open = await requireOpen(pegawaiId);
      if (!open.ok) return open;
      const rk = await prisma.rkSkp.findFirst({
        where: { id: rkSkpId, deletedAt: null, jenis: 'UTAMA', skpPegawai: { pegawaiId, deletedAt: null } },
        select: { skpPegawaiId: true },
      });
      if (!rk) return err(new NotFoundError('RK Utama itu tidak ada di SKP Anda.'));
      if (!rkAnggotaId) {
        await prisma.rkSkp.update({ where: { id: rkSkpId }, data: { rkAnggotaId: null } });
        return ok(null);
      }
      const member = await prisma.anggotaRKAnggota.findFirst({
        where: { rkAnggotaId, pegawaiId, deletedAt: null, rkAnggota: { deletedAt: null } },
        select: { id: true },
      });
      if (!member) return err(new NotFoundError('RK tim itu tidak mencantumkan Anda.'));
      await prisma.$transaction((tx) => pasangkan(tx, rk.skpPegawaiId, rkAnggotaId, rkSkpId));
      return ok(null);
    },

    async findPegawaiPerluKirimUlang(aktivitasId) {
      const receipts = await prisma.kipappPelaksanaanReceipt.findMany({
        where: { aktivitasId, deletedAt: null, externalId: { not: null } },
        distinct: ['pegawaiId'],
        select: { pegawaiId: true },
      });
      const perlu: string[] = [];
      for (const { pegawaiId } of receipts) {
        if (!pegawaiId || !(await isOpenFor(pegawaiId))) continue;
        if ((await summarizeOne(aktivitasId, pegawaiId)).status === 'perlu_kirim_ulang') perlu.push(pegawaiId);
      }
      return perlu;
    },

    async summarizeForAktivitasList(aktivitasIds, pegawaiId) {
      if (aktivitasIds.length === 0 || !(await isOpenFor(pegawaiId))) return new Map();
      const { records, pasangan } = await load(aktivitasIds, pegawaiId);
      return new Map(records.map((record) => [record.id, compute(record, pasangan, pegawaiId).summary]));
    },
  };
}
