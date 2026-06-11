/**
 * Domain Entity: UnitKerja
 *
 * Core business entity representing a work unit (departemen/bagian).
 * Mendukung hierarki eksplisit melalui indukId (BPS Prov → Kab/Kota).
 */

export interface UnitKerjaProps {
  id: string;
  name: string;
  code: string;
  kepalaId?: string;
  sortOrder: number;
  // Contact fields (absorbed from Organization)
  slug?: string;
  logo?: string;
  address?: string;
  phone?: string;
  email?: string;
  timezone?: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
  createdById?: string;
  jenisSatker?: string;
  // Hierarki lintas satker
  indukId?: string;
}

export class UnitKerja {
  private props: UnitKerjaProps;

  constructor(props: UnitKerjaProps) {
    this.props = props;
    this.validate();
  }

  private validate(): void {
    if (!this.props.name || this.props.name.trim().length === 0) {
      throw new Error("Unit Kerja name is required");
    }
    if (!this.props.code || this.props.code.trim().length === 0) {
      throw new Error("Unit Kerja code is required");
    }
  }

  get id(): string {
    return this.props.id;
  }
  get name(): string {
    return this.props.name;
  }
  get code(): string {
    return this.props.code;
  }
  get kepalaId(): string | undefined {
    return this.props.kepalaId;
  }
  get sortOrder(): number {
    return this.props.sortOrder;
  }
  get slug(): string | undefined {
    return this.props.slug;
  }
  get logo(): string | undefined {
    return this.props.logo;
  }
  get address(): string | undefined {
    return this.props.address;
  }
  get phone(): string | undefined {
    return this.props.phone;
  }
  get email(): string | undefined {
    return this.props.email;
  }
  get timezone(): string | undefined {
    return this.props.timezone;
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
  get createdById(): string | undefined {
    return this.props.createdById;
  }
  get jenisSatker(): string | undefined {
    return this.props.jenisSatker;
  }
  /** Satker pembina (induk) — BPS Prov untuk Kab/Kota */
  get indukId(): string | undefined {
    return this.props.indukId;
  }

  get isDeleted(): boolean {
    return this.props.deletedAt !== undefined && this.props.deletedAt !== null;
  }

  /** Apakah unit ini adalah satker provinsi (memiliki turunan atau bertipe PROVINSI) */
  isProvinsi(): boolean {
    return this.props.jenisSatker === 'PROVINSI';
  }

  update(
    updates: Partial<Omit<UnitKerjaProps, "id" | "createdAt">>,
  ): UnitKerja {
    return new UnitKerja({ ...this.props, ...updates, updatedAt: new Date() });
  }

  softDelete(): UnitKerja {
    if (this.props.deletedAt) throw new Error("Unit Kerja is already deleted");
    return new UnitKerja({
      ...this.props,
      deletedAt: new Date(),
      updatedAt: new Date(),
    });
  }

  restore(): UnitKerja {
    if (!this.props.deletedAt) throw new Error("Unit Kerja is not deleted");
    return new UnitKerja({
      ...this.props,
      deletedAt: undefined,
      updatedAt: new Date(),
    });
  }

  toJSON(): UnitKerjaProps {
    return { ...this.props };
  }
}
