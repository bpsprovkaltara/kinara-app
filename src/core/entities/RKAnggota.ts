/**
 * Modul: Entity: RKAnggota
 * Tanggung jawab: Model domain RKAnggota — logika bisnis dan invariant.
 */

export interface AnggotaRKAnggotaSummary {
  id: string;
  pegawaiId: string;
  pegawai?: {
    id: string;
    namaLengkap: string;
    nip: string;
    /** Jabatan pegawai — dibutuhkan DTO list FE. */
    jabatan: string;
  };
}

export interface RKAnggotaProps {
  id: string;
  proyekId: string;
  code: string;
  name: string;
  description?: string;
  status: string;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
  anggota?: AnggotaRKAnggotaSummary[];
}

export class RKAnggota {
  private props: RKAnggotaProps;

  constructor(props: RKAnggotaProps) {
    this.props = props;
    this.validate();
  }

  private validate(): void {
    if (!this.props.code || this.props.code.trim().length === 0) {
      throw new Error("RKAnggota code is required");
    }
    if (!this.props.name || this.props.name.trim().length === 0) {
      throw new Error("RKAnggota name is required");
    }
  }

  get id(): string {
    return this.props.id;
  }
  get proyekId(): string {
    return this.props.proyekId;
  }
  get code(): string {
    return this.props.code;
  }
  get name(): string {
    return this.props.name;
  }
  get description(): string | undefined {
    return this.props.description;
  }
  get status(): string {
    return this.props.status;
  }
  get sortOrder(): number {
    return this.props.sortOrder;
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }
  get updatedAt(): Date {
    return this.props.updatedAt;
  }
  get deletedAt(): Date | undefined {
    return this.props.deletedAt;
  }
  get anggota(): AnggotaRKAnggotaSummary[] {
    return this.props.anggota ?? [];
  }

  get isDeleted(): boolean {
    return this.props.deletedAt !== undefined && this.props.deletedAt !== null;
  }

  update(
    updates: Partial<Omit<RKAnggotaProps, "id" | "createdAt">>,
  ): RKAnggota {
    return new RKAnggota({ ...this.props, ...updates, updatedAt: new Date() });
  }

  softDelete(): RKAnggota {
    if (this.props.deletedAt) throw new Error("RKAnggota is already deleted");
    return new RKAnggota({
      ...this.props,
      deletedAt: new Date(),
      updatedAt: new Date(),
    });
  }

  restore(): RKAnggota {
    if (!this.props.deletedAt) throw new Error("RKAnggota is not deleted");
    return new RKAnggota({
      ...this.props,
      deletedAt: undefined,
      updatedAt: new Date(),
    });
  }

  toJSON(): RKAnggotaProps {
    return { ...this.props };
  }
}
