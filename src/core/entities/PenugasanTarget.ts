/**
 * Domain Entity: PenugasanTarget
 *
 * Merepresentasikan koordinasi target antara Ketua Tim Provinsi
 * dan Ketua Tim Kabupaten/Kota. Workflow status mengikuti StatusPenurunan.
 *
 * Pola: immutable, state transition dengan guard, sama seperti IKU.
 */

import { ConflictError, ValidationError } from '../errors/domain-error';
import type { StatusPenurunan } from './IKU';

export type { StatusPenurunan };

export interface PenugasanTargetProps {
  id: string;
  sumberTimId: string;
  targetTimId: string;
  ikuId?: string;
  rkKetuaSumberId?: string;
  judul: string;
  deskripsi?: string;
  targetNilai?: number;
  satuan?: string;
  dueDate?: Date;
  status: StatusPenurunan;
  targetUsulan?: number;
  assignedById: string;
  approvedById?: string;
  approvedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
}

export class PenugasanTarget {
  private props: PenugasanTargetProps;

  constructor(props: PenugasanTargetProps) {
    this.props = props;
    this.validate();
  }

  private validate(): void {
    if (!this.props.judul || this.props.judul.trim().length === 0) {
      throw new ValidationError('PenugasanTarget judul is required');
    }
    if (!this.props.sumberTimId) {
      throw new ValidationError('sumberTimId is required');
    }
    if (!this.props.targetTimId) {
      throw new ValidationError('targetTimId is required');
    }
  }

  get id(): string { return this.props.id; }
  get sumberTimId(): string { return this.props.sumberTimId; }
  get targetTimId(): string { return this.props.targetTimId; }
  get ikuId(): string | undefined { return this.props.ikuId; }
  get rkKetuaSumberId(): string | undefined { return this.props.rkKetuaSumberId; }
  get judul(): string { return this.props.judul; }
  get deskripsi(): string | undefined { return this.props.deskripsi; }
  get targetNilai(): number | undefined { return this.props.targetNilai; }
  get satuan(): string | undefined { return this.props.satuan; }
  get dueDate(): Date | undefined { return this.props.dueDate; }
  get status(): StatusPenurunan { return this.props.status; }
  get targetUsulan(): number | undefined { return this.props.targetUsulan; }
  get assignedById(): string { return this.props.assignedById; }
  get approvedById(): string | undefined { return this.props.approvedById; }
  get approvedAt(): Date | undefined { return this.props.approvedAt; }
  get createdAt(): Date { return this.props.createdAt; }
  get updatedAt(): Date { return this.props.updatedAt; }
  get deletedAt(): Date | undefined { return this.props.deletedAt; }

  get isDeleted(): boolean {
    return this.props.deletedAt !== undefined && this.props.deletedAt !== null;
  }

  /**
   * Ketua Tim Kab/Kota menerima penugasan apa adanya.
   * Guard: hanya dari DITUGASKAN atau DITOLAK.
   */
  terima(): PenugasanTarget {
    const boleh: StatusPenurunan[] = ['DITUGASKAN', 'DITOLAK'];
    if (!boleh.includes(this.props.status)) {
      throw new ConflictError(`Tidak dapat terima dari status ${this.props.status}`);
    }
    return new PenugasanTarget({
      ...this.props,
      status: 'DITERIMA',
      updatedAt: new Date(),
    });
  }

  /**
   * Ketua Tim Kab/Kota mengajukan revisi target nilai.
   * Guard: hanya dari DITUGASKAN, DITERIMA, atau DITOLAK.
   */
  ajukanRevisi(targetUsulan: number): PenugasanTarget {
    const boleh: StatusPenurunan[] = ['DITUGASKAN', 'DITERIMA', 'DITOLAK'];
    if (!boleh.includes(this.props.status)) {
      throw new ConflictError(`Tidak dapat ajukan revisi dari status ${this.props.status}`);
    }
    return new PenugasanTarget({
      ...this.props,
      status: 'USULAN_REVISI',
      targetUsulan,
      updatedAt: new Date(),
    });
  }

  /**
   * Ketua Tim Prov menyetujui revisi target.
   * Guard: hanya dari USULAN_REVISI.
   * Efek: targetNilai := targetUsulan, targetUsulan dibersihkan.
   */
  setujuiRevisi(approverId: string): PenugasanTarget {
    if (this.props.status !== 'USULAN_REVISI') {
      throw new ConflictError('Hanya usulan revisi yang dapat disetujui');
    }
    if (this.props.targetUsulan === undefined) {
      throw new ConflictError('targetUsulan tidak ada');
    }
    return new PenugasanTarget({
      ...this.props,
      targetNilai: this.props.targetUsulan,
      targetUsulan: undefined,
      status: 'DISETUJUI',
      approvedById: approverId,
      approvedAt: new Date(),
      updatedAt: new Date(),
    });
  }

  /**
   * Ketua Tim Prov menolak revisi target.
   * Guard: hanya dari USULAN_REVISI.
   * Efek: targetNilai tetap, targetUsulan dibersihkan.
   */
  tolakRevisi(): PenugasanTarget {
    if (this.props.status !== 'USULAN_REVISI') {
      throw new ConflictError('Hanya usulan revisi yang dapat ditolak');
    }
    return new PenugasanTarget({
      ...this.props,
      targetUsulan: undefined,
      status: 'DITOLAK',
      updatedAt: new Date(),
    });
  }

  update(updates: Partial<Omit<PenugasanTargetProps, 'id' | 'createdAt'>>): PenugasanTarget {
    return new PenugasanTarget({ ...this.props, ...updates, updatedAt: new Date() });
  }

  softDelete(): PenugasanTarget {
    if (this.props.deletedAt) throw new Error('PenugasanTarget is already deleted');
    return new PenugasanTarget({
      ...this.props,
      deletedAt: new Date(),
      updatedAt: new Date(),
    });
  }

  toJSON(): PenugasanTargetProps {
    return { ...this.props };
  }
}
