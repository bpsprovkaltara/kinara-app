/**
 * Modul: Entity: AnggotaTim
 * Tanggung jawab: Model domain Anggota Tim — logika bisnis dan invariant.
 */

export interface AnggotaTimProps {
  id: string;
  timId: string;
  pegawaiId: string;
  isKetua: boolean;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
}

export class AnggotaTim {
  private props: AnggotaTimProps;

  constructor(props: AnggotaTimProps) {
    this.props = props;
    this.validate();
  }

  private validate(): void {
    if (!this.props.timId || this.props.timId.trim().length === 0) {
      throw new Error("AnggotaTim timId is required");
    }
    if (!this.props.pegawaiId || this.props.pegawaiId.trim().length === 0) {
      throw new Error("AnggotaTim pegawaiId is required");
    }
  }

  get id(): string {
    return this.props.id;
  }
  get timId(): string {
    return this.props.timId;
  }
  get pegawaiId(): string {
    return this.props.pegawaiId;
  }
  get isKetua(): boolean {
    return this.props.isKetua;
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

  get isDeleted(): boolean {
    return this.props.deletedAt !== undefined && this.props.deletedAt !== null;
  }

  update(
    updates: Partial<Omit<AnggotaTimProps, "id" | "createdAt">>,
  ): AnggotaTim {
    return new AnggotaTim({ ...this.props, ...updates, updatedAt: new Date() });
  }

  softDelete(): AnggotaTim {
    if (this.props.deletedAt) throw new Error("AnggotaTim is already deleted");
    return new AnggotaTim({
      ...this.props,
      deletedAt: new Date(),
      updatedAt: new Date(),
    });
  }

  restore(): AnggotaTim {
    if (!this.props.deletedAt) throw new Error("AnggotaTim is not deleted");
    return new AnggotaTim({
      ...this.props,
      deletedAt: undefined,
      updatedAt: new Date(),
    });
  }

  toJSON(): AnggotaTimProps {
    return { ...this.props };
  }
}
