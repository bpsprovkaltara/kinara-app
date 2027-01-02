/**
 * Modul: Entity: Aktivitas
 * Tanggung jawab: Model domain Aktivitas — logika bisnis dan invariant.
 */

import { resolveStatusTautan, type StatusTautan } from '../services/aktivitas-status-tautan';

export interface AktivitasProps {
  id: string;
  /** null = aktivitas belum tertaut ke RK (M2). */
  rkAnggotaId: string | null;
  /** Pemilik aktivitas belum tertaut; opsional untuk aktivitas tertaut (tidak dipakai otorisasi). */
  pegawaiId?: string | null;
  kegiatanId?: string | null;
  siklusId?: string | null;
  kategoriPekerjaanId?: string | null;
  code: string;
  name: string;
  description?: string;
  status: string;
  origin?: string;
  approvalStatus?: string | null;
  approvedById?: string | null;
  approvedAt?: Date | null;
  rejectionReason?: string | null;
  tipePeriode?: string;
  carryOverFromId?: string | null;
  carryOverCount?: number;
  originalDueDate?: Date | null;
  output?: string;
  jumlahTarget?: number;
  satuanTarget?: string;
  buktiUrl?: string;
  buktiFilePath?: string;
  startDate?: Date;
  dueDate?: Date;
  completedAt?: Date;
  rentangNilai?: string | null;
  dinilaiById?: string | null;
  dinilaiAt?: Date | null;
  submittedForReviewAt?: Date | null;
  reviewedByKetuaAt?: Date | null;
  autoAssessedAt?: Date | null;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
  rkAnggota?: {
    id: string;
    code: string;
    name: string;
    proyekId?: string;
    /** Terisi bila RK diarsipkan (soft delete) → keadaan PERLU_TAUTAN_ULANG. */
    deletedAt?: Date | null;
    anggota: Array<{
      /** pegawaiId dibutuhkan oleh DTO list untuk filter dan mapping tim. */
      pegawaiId: string;
      pegawai: { id: string; namaLengkap: string; nip: string };
    }>;
    /** Relasi menuju tim: RKAnggota → Proyek → RKKetua → Tim (opsional — tidak selalu di-load). */
    proyek?: {
      id: string;
      rkKetua?: { timId: string; tim?: { id: string; name: string } | null } | null;
    } | null;
  };
  kegiatan?: {
    id: string;
    code: string;
    name: string;
    proyekId: string;
  };
  /** Tautan aktif ke RK di SKP pemilik, paling banyak satu per triwulan (spec #223). */
  tautanRkSkp?: Array<{
    tahun: number;
    triwulan: number;
    rkSkp: { id: string; nama: string; jenis: 'UTAMA' | 'TAMBAHAN'; rkAnggotaId: string | null };
  }>;
}

export class Aktivitas {
  private props: AktivitasProps;

  constructor(props: AktivitasProps) {
    this.props = props;
    this.validate();
  }

  private validate(): void {
    if (!this.props.code || this.props.code.trim().length === 0) {
      throw new Error('Aktivitas code is required');
    }
    if (!this.props.name || this.props.name.trim().length === 0) {
      throw new Error('Aktivitas name is required');
    }
  }

  get id() {
    return this.props.id;
  }
  get rkAnggotaId() {
    return this.props.rkAnggotaId;
  }
  get pegawaiId(): string | null {
    return this.props.pegawaiId ?? null;
  }

  /**
   * Keadaan tautan turunan. Repository selalu memuat `rkAnggota.deletedAt`
   * agar RK diarsipkan terdeteksi sebagai PERLU_TAUTAN_ULANG.
   */
  get statusTautan(): StatusTautan {
    return resolveStatusTautan({
      rkAnggotaId: this.props.rkAnggotaId,
      rkAnggotaDeletedAt: this.props.rkAnggota?.deletedAt,
      tertautRkSkp: this.tautanRkSkp.length > 0,
    });
  }
  get kegiatanId() {
    return this.props.kegiatanId;
  }
  get siklusId() {
    return this.props.siklusId;
  }
  get origin() {
    return this.props.origin ?? 'TOP_DOWN';
  }
  get approvalStatus() {
    return this.props.approvalStatus;
  }
  get tipePeriode() {
    return this.props.tipePeriode ?? 'PERIODIK';
  }
  get carryOverCount() {
    return this.props.carryOverCount ?? 0;
  }
  get kategoriPekerjaanId() {
    return this.props.kategoriPekerjaanId;
  }

  isActiveTask(): boolean {
    if (this.props.origin === 'BOTTOM_UP') {
      return this.props.approvalStatus === 'DISETUJUI';
    }
    return true;
  }

  canSubmitForReview(): boolean {
    return ['IN_PROGRESS', 'REVISI'].includes(this.props.status) && this.isActiveTask();
  }

  canMarkReviewed(): boolean {
    return this.props.status === 'REVIEW';
  }
  get code() {
    return this.props.code;
  }
  get name() {
    return this.props.name;
  }
  get description() {
    return this.props.description;
  }
  get status() {
    return this.props.status;
  }
  get output() {
    return this.props.output;
  }
  get jumlahTarget() {
    return this.props.jumlahTarget;
  }
  get satuanTarget() {
    return this.props.satuanTarget;
  }
  get buktiUrl() {
    return this.props.buktiUrl;
  }
  get buktiFilePath() {
    return this.props.buktiFilePath;
  }
  get startDate() {
    return this.props.startDate;
  }
  get dueDate() {
    return this.props.dueDate;
  }
  get completedAt() {
    return this.props.completedAt;
  }
  get rentangNilai() {
    return this.props.rentangNilai;
  }
  get dinilaiById() {
    return this.props.dinilaiById;
  }
  get dinilaiAt() {
    return this.props.dinilaiAt;
  }
  get submittedForReviewAt() {
    return this.props.submittedForReviewAt;
  }
  get reviewedByKetuaAt() {
    return this.props.reviewedByKetuaAt;
  }
  get autoAssessedAt() {
    return this.props.autoAssessedAt;
  }
  get sortOrder() {
    return this.props.sortOrder;
  }
  get createdAt() {
    return this.props.createdAt;
  }
  get updatedAt() {
    return this.props.updatedAt;
  }
  get deletedAt() {
    return this.props.deletedAt;
  }
  get isDeleted() {
    return this.props.deletedAt !== undefined && this.props.deletedAt !== null;
  }
  get rkAnggota() {
    return this.props.rkAnggota;
  }
  get kegiatan() {
    return this.props.kegiatan;
  }
  get tautanRkSkp() {
    return this.props.tautanRkSkp ?? [];
  }

  update(updates: Partial<Omit<AktivitasProps, 'id' | 'createdAt'>>): Aktivitas {
    return new Aktivitas({ ...this.props, ...updates, updatedAt: new Date() });
  }

  softDelete(): Aktivitas {
    if (this.props.deletedAt) throw new Error('Aktivitas is already deleted');
    return new Aktivitas({ ...this.props, deletedAt: new Date(), updatedAt: new Date() });
  }

  restore(): Aktivitas {
    if (!this.props.deletedAt) throw new Error('Aktivitas is not deleted');
    return new Aktivitas({ ...this.props, deletedAt: undefined, updatedAt: new Date() });
  }

  toJSON(): AktivitasProps {
    return JSON.parse(JSON.stringify(this.props));
  }
}
