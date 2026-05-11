export interface AktivitasProps {
  id: string;
  kegiatanRKAnggotaId: string;
  code: string;
  name: string;
  description?: string;
  status: string;
  jenisAktivitas?: string;
  jumlahTarget?: number;
  satuanTarget?: string;
  buktiUrl?: string;
  buktiFilePath?: string;
  startDate?: Date;
  dueDate?: Date;
  completedAt?: Date;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
  kegiatanRKAnggota?: {
    id: string;
    rkAnggota: {
      id: string;
      code: string;
      name: string;
      anggota: Array<{
        pegawai: { id: string; namaLengkap: string; nip: string };
      }>;
    };
  };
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
  get kegiatanRKAnggotaId() {
    return this.props.kegiatanRKAnggotaId;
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
  get jenisAktivitas() {
    return this.props.jenisAktivitas;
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
  get kegiatanRKAnggota() {
    return this.props.kegiatanRKAnggota;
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
