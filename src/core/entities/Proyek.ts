/**
 * Modul: Entity: Proyek
 * Tanggung jawab: Model domain Proyek — logika bisnis dan invariant.
 */

export interface ProyekProps {
  id: string;
  rkKetuaId: string;
  picId: string;
  code: string;
  name: string;
  description?: string;
  status: string;
  startDate?: Date;
  endDate?: Date;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
}

export class Proyek {
  private props: ProyekProps;

  constructor(props: ProyekProps) {
    this.props = props;
    this.validate();
  }

  private validate(): void {
    if (!this.props.code || this.props.code.trim().length === 0) {
      throw new Error("Proyek code is required");
    }
    if (!this.props.name || this.props.name.trim().length === 0) {
      throw new Error("Proyek name is required");
    }
  }

  get id(): string {
    return this.props.id;
  }
  get rkKetuaId(): string {
    return this.props.rkKetuaId;
  }
  get picId(): string {
    return this.props.picId;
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
  get startDate(): Date | undefined {
    return this.props.startDate;
  }
  get endDate(): Date | undefined {
    return this.props.endDate;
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

  get isDeleted(): boolean {
    return this.props.deletedAt !== undefined && this.props.deletedAt !== null;
  }

  update(updates: Partial<Omit<ProyekProps, "id" | "createdAt">>): Proyek {
    return new Proyek({ ...this.props, ...updates, updatedAt: new Date() });
  }

  softDelete(): Proyek {
    if (this.props.deletedAt) throw new Error("Proyek is already deleted");
    return new Proyek({
      ...this.props,
      deletedAt: new Date(),
      updatedAt: new Date(),
    });
  }

  restore(): Proyek {
    if (!this.props.deletedAt) throw new Error("Proyek is not deleted");
    return new Proyek({
      ...this.props,
      deletedAt: undefined,
      updatedAt: new Date(),
    });
  }

  toJSON(): ProyekProps & { rkKetua?: any; pic?: any; _count?: any } {
    return {
      ...this.props,
      rkKetua: (this as any).rkKetua,
      pic: (this as any).pic,
      _count: (this as any)._count,
    };
  }
}
