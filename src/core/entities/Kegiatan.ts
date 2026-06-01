/**
 * Modul: Entity: Kegiatan
 * Tanggung jawab: Model domain Kegiatan — logika bisnis dan invariant.
 */

export interface KegiatanProps {
  id: string;
  proyekId: string;
  code: string;
  name: string;
  description?: string | null;
  lokasi?: string | null;
  output?: string | null;
  metode?: string | null;
  catatan?: string | null;
  startDate?: Date | null;
  endDate?: Date | null;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date | null;
  proyek?: { id: string; code: string; name: string };
  rkAnggotaCount?: number;
}

export class Kegiatan {
  private props: KegiatanProps;

  constructor(props: KegiatanProps) {
    this.props = props;
    this.validate();
  }

  private validate(): void {
    if (!this.props.code || this.props.code.trim().length === 0) {
      throw new Error('Kegiatan code is required');
    }
    if (!this.props.name || this.props.name.trim().length === 0) {
      throw new Error('Kegiatan name is required');
    }
  }

  get id() {
    return this.props.id;
  }
  get proyekId() {
    return this.props.proyekId;
  }
  get code() {
    return this.props.code;
  }
  get name() {
    return this.props.name;
  }
  get description() {
    return this.props.description ?? undefined;
  }
  get lokasi() { return this.props.lokasi ?? undefined; }
  get output() { return this.props.output ?? undefined; }
  get metode() { return this.props.metode ?? undefined; }
  get catatan() { return this.props.catatan ?? undefined; }
  get startDate() {
    return this.props.startDate ?? undefined;
  }
  get endDate() {
    return this.props.endDate ?? undefined;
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
    return this.props.deletedAt ?? undefined;
  }
  get isDeleted() {
    return !!this.props.deletedAt;
  }

  toJSON() {
    return { ...this.props };
  }
}
