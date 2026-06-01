/**
 * Modul: Entity: AnggotaRKAnggota
 * Tanggung jawab: Model domain Anggota RKAnggota — logika bisnis dan invariant.
 */

export interface AnggotaRKAnggotaProps {
  id: string;
  rkAnggotaId: string;
  pegawaiId: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date | null;
  pegawai?: {
    id: string;
    namaLengkap: string;
    nip: string;
  };
}

export class AnggotaRKAnggota {
  private props: AnggotaRKAnggotaProps;

  constructor(props: AnggotaRKAnggotaProps) {
    this.props = props;
  }

  get id(): string {
    return this.props.id;
  }
  get rkAnggotaId(): string {
    return this.props.rkAnggotaId;
  }
  get pegawaiId(): string {
    return this.props.pegawaiId;
  }
  get pegawai() {
    return this.props.pegawai;
  }
  get isDeleted(): boolean {
    return !!this.props.deletedAt;
  }

  toJSON() {
    return { ...this.props };
  }
}
