export interface AnggotaProyekProps {
  id: string;
  proyekId: string;
  pegawaiId: string;
  role: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
}

export class AnggotaProyek {
  private props: AnggotaProyekProps;

  constructor(props: AnggotaProyekProps) {
    this.props = props;
    this.validate();
  }

  private validate(): void {
    if (!this.props.proyekId || this.props.proyekId.trim().length === 0) {
      throw new Error("AnggotaProyek proyekId is required");
    }
    if (!this.props.pegawaiId || this.props.pegawaiId.trim().length === 0) {
      throw new Error("AnggotaProyek pegawaiId is required");
    }
  }

  get id(): string {
    return this.props.id;
  }
  get proyekId(): string {
    return this.props.proyekId;
  }
  get pegawaiId(): string {
    return this.props.pegawaiId;
  }
  get role(): string {
    return this.props.role;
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
    updates: Partial<Omit<AnggotaProyekProps, "id" | "createdAt">>,
  ): AnggotaProyek {
    return new AnggotaProyek({
      ...this.props,
      ...updates,
      updatedAt: new Date(),
    });
  }

  softDelete(): AnggotaProyek {
    if (this.props.deletedAt)
      throw new Error("AnggotaProyek is already deleted");
    return new AnggotaProyek({
      ...this.props,
      deletedAt: new Date(),
      updatedAt: new Date(),
    });
  }

  restore(): AnggotaProyek {
    if (!this.props.deletedAt)
      throw new Error("AnggotaProyek is not deleted");
    return new AnggotaProyek({
      ...this.props,
      deletedAt: undefined,
      updatedAt: new Date(),
    });
  }

  toJSON(): AnggotaProyekProps {
    return { ...this.props };
  }
}
