/**
 * Modul: Entity: KegiatanRKAnggota
 * Tanggung jawab: Model domain Kegiatan RKAnggota — logika bisnis dan invariant.
 */

export interface KegiatanRKAnggotaProps {
  id: string;
  kegiatanId: string;
  rkAnggotaId: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date | null;
}

export class KegiatanRKAnggota {
  private props: KegiatanRKAnggotaProps;

  constructor(props: KegiatanRKAnggotaProps) {
    this.props = props;
  }

  get id() {
    return this.props.id;
  }
  get kegiatanId() {
    return this.props.kegiatanId;
  }
  get rkAnggotaId() {
    return this.props.rkAnggotaId;
  }
  get isDeleted() {
    return !!this.props.deletedAt;
  }

  toJSON() {
    return { ...this.props };
  }
}
