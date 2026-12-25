/**
 * Domain Entity: IKU (Indikator Kinerja Utama)
 *
 * Core business entity representing a Key Performance Indicator.
 * This is framework-agnostic and contains only business logic.
 *
 * Versi V2: mendukung hierarki induk–anak lintas satker (cascade).
 * IKU induk (Prov) memiliki indukIkuId = null.
 * IKU anak (Kab/Kota) memiliki indukIkuId yang menunjuk ke IKU induk.
 *
 * Guard status penurunan melempar ConflictError (bukan Error biasa) agar
 * use case dapat meneruskannya sebagai 409, bukan 500.
 */

import { ConflictError } from '@/core/errors/domain-error';

export type StatusPenurunan =
  | 'DITUGASKAN'
  | 'DITERIMA'
  | 'USULAN_REVISI'
  | 'DISETUJUI'
  | 'DITOLAK';

export interface IKUProps {
  id: string;
  periodeId: string;
  timId?: string;
  unitKerjaId?: string;
  code: string;
  name: string;
  description?: string;
  target: number;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
  // Relasi cascade lintas satker
  indukIkuId?: string;
  statusPenurunan?: StatusPenurunan;
  targetUsulan?: number;
  assignedById?: string;
  assignedAt?: Date;
  approvedById?: string;
  approvedAt?: Date;
  // Include data
  tim?: { id: string; name: string };
  _count?: { rkKetua?: number };
}

export class IKU {
  private props: IKUProps;

  constructor(props: IKUProps) {
    this.props = props;
    this.validate();
  }

  private validate(): void {
    if (!this.props.code || this.props.code.trim().length === 0) {
      throw new Error('IKU code is required');
    }
    if (!this.props.name || this.props.name.trim().length === 0) {
      throw new Error('IKU name is required');
    }
    if (this.props.target < 0 || this.props.target > 100) {
      throw new Error('IKU target must be between 0 and 100');
    }
  }

  // Getters
  get id(): string { return this.props.id; }
  get periodeId(): string { return this.props.periodeId; }
  get timId(): string | undefined { return this.props.timId; }
  get unitKerjaId(): string | undefined { return this.props.unitKerjaId; }
  get code(): string { return this.props.code; }
  get name(): string { return this.props.name; }
  get description(): string | undefined { return this.props.description; }
  get target(): number { return this.props.target; }
  get sortOrder(): number { return this.props.sortOrder; }
  get createdAt(): Date { return this.props.createdAt; }
  get updatedAt(): Date { return this.props.updatedAt; }
  get deletedAt(): Date | undefined { return this.props.deletedAt; }

  // Getters cascade
  get indukIkuId(): string | undefined { return this.props.indukIkuId; }
  get statusPenurunan(): StatusPenurunan | undefined { return this.props.statusPenurunan; }
  get targetUsulan(): number | undefined { return this.props.targetUsulan; }
  get assignedById(): string | undefined { return this.props.assignedById; }
  get assignedAt(): Date | undefined { return this.props.assignedAt; }
  get approvedById(): string | undefined { return this.props.approvedById; }
  get approvedAt(): Date | undefined { return this.props.approvedAt; }

  get isDeleted(): boolean {
    return this.props.deletedAt !== undefined && this.props.deletedAt !== null;
  }

  /** Apakah IKU ini adalah IKU induk (tidak memiliki parent) — milik Provinsi */
  isInduk(): boolean {
    return !this.props.indukIkuId;
  }

  /** Apakah IKU ini adalah IKU anak yang baru diturunkan (status DITUGASKAN) */
  isDitugaskan(): boolean {
    return this.props.statusPenurunan === 'DITUGASKAN';
  }

  /**
   * Menandai IKU anak sebagai DITERIMA.
   * Guard: hanya bisa dari status DITUGASKAN atau DITOLAK.
   */
  terima(): IKU {
    if (!this.props.statusPenurunan) {
      throw new Error('IKU induk tidak dapat diterima — hanya IKU anak');
    }
    if (this.props.statusPenurunan !== 'DITUGASKAN' && this.props.statusPenurunan !== 'DITOLAK') {
      throw new ConflictError(`Tidak dapat terima dari status ${this.props.statusPenurunan}`);
    }
    return new IKU({
      ...this.props,
      statusPenurunan: 'DITERIMA',
      updatedAt: new Date(),
    });
  }

  /**
   * KEPALA Kab/Kota mengajukan revisi target.
   * Guard: hanya bisa dari DITUGASKAN, DITERIMA, atau DITOLAK.
   */
  ajukanRevisi(targetUsulan: number): IKU {
    if (!this.props.statusPenurunan) {
      throw new Error('IKU induk tidak dapat mengajukan revisi');
    }
    const boleh: StatusPenurunan[] = ['DITUGASKAN', 'DITERIMA', 'DITOLAK'];
    if (!boleh.includes(this.props.statusPenurunan)) {
      throw new ConflictError(`Tidak dapat ajukan revisi dari status ${this.props.statusPenurunan}`);
    }
    if (targetUsulan < 0 || targetUsulan > 100) {
      throw new Error('Target usulan harus antara 0 dan 100');
    }
    return new IKU({
      ...this.props,
      statusPenurunan: 'USULAN_REVISI',
      targetUsulan,
      updatedAt: new Date(),
    });
  }

  /**
   * KEPALA Prov menyetujui revisi target.
   * Guard: hanya bisa dari USULAN_REVISI.
   * Efek: target := targetUsulan, targetUsulan dibersihkan, status DISETUJUI.
   */
  setujuiRevisi(approverId: string): IKU {
    if (this.props.statusPenurunan !== 'USULAN_REVISI') {
      throw new ConflictError('Hanya usulan revisi yang dapat disetujui');
    }
    if (this.props.targetUsulan === undefined) {
      throw new Error('targetUsulan tidak ada');
    }
    return new IKU({
      ...this.props,
      target: this.props.targetUsulan,
      targetUsulan: undefined,
      statusPenurunan: 'DISETUJUI',
      approvedById: approverId,
      approvedAt: new Date(),
      updatedAt: new Date(),
    });
  }

  /**
   * KEPALA Prov menolak revisi target.
   * Guard: hanya bisa dari USULAN_REVISI.
   * Efek: target tetap, targetUsulan dibersihkan, status DITOLAK.
   */
  tolakRevisi(): IKU {
    if (this.props.statusPenurunan !== 'USULAN_REVISI') {
      throw new ConflictError('Hanya usulan revisi yang dapat ditolak');
    }
    return new IKU({
      ...this.props,
      targetUsulan: undefined,
      statusPenurunan: 'DITOLAK',
      updatedAt: new Date(),
    });
  }

  // Business methods
  update(updates: Partial<Omit<IKUProps, 'id' | 'createdAt'>>): IKU {
    return new IKU({
      ...this.props,
      ...updates,
      updatedAt: new Date(),
    });
  }

  softDelete(): IKU {
    if (this.props.deletedAt) {
      throw new Error('IKU is already deleted');
    }
    return new IKU({
      ...this.props,
      deletedAt: new Date(),
      updatedAt: new Date(),
    });
  }

  restore(): IKU {
    if (!this.props.deletedAt) {
      throw new Error('IKU is not deleted');
    }
    return new IKU({
      ...this.props,
      deletedAt: undefined,
      updatedAt: new Date(),
    });
  }

  toJSON(): IKUProps & { tim?: { id: string; name: string }; _count?: { rkKetua?: number } } {
    return { ...this.props };
  }
}
