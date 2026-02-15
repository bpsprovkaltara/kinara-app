export interface IKIAnggotaProps {
  id: string;
  rkAnggotaId: string;
  code: string;
  name: string;
  description?: string;
  bobot: number;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
}

export class IKIAnggota {
  private props: IKIAnggotaProps;

  constructor(props: IKIAnggotaProps) {
    this.props = props;
    this.validate();
  }

  private validate(): void {
    if (!this.props.code || this.props.code.trim().length === 0) {
      throw new Error('IKIAnggota code is required');
    }
    if (!this.props.name || this.props.name.trim().length === 0) {
      throw new Error('IKIAnggota name is required');
    }
    if (this.props.bobot < 0 || this.props.bobot > 100) {
      throw new Error('IKIAnggota bobot must be between 0 and 100');
    }
  }

  get id(): string { return this.props.id; }
  get rkAnggotaId(): string { return this.props.rkAnggotaId; }
  get code(): string { return this.props.code; }
  get name(): string { return this.props.name; }
  get description(): string | undefined { return this.props.description; }
  get bobot(): number { return this.props.bobot; }
  get sortOrder(): number { return this.props.sortOrder; }
  get createdAt(): Date { return this.props.createdAt; }
  get updatedAt(): Date { return this.props.updatedAt; }
  get deletedAt(): Date | undefined { return this.props.deletedAt; }

  get isDeleted(): boolean { return this.props.deletedAt !== undefined; }

  update(updates: Partial<Omit<IKIAnggotaProps, 'id' | 'createdAt'>>): IKIAnggota {
    return new IKIAnggota({ ...this.props, ...updates, updatedAt: new Date() });
  }

  softDelete(): IKIAnggota {
    if (this.props.deletedAt) throw new Error('IKIAnggota is already deleted');
    return new IKIAnggota({ ...this.props, deletedAt: new Date(), updatedAt: new Date() });
  }

  restore(): IKIAnggota {
    if (!this.props.deletedAt) throw new Error('IKIAnggota is not deleted');
    return new IKIAnggota({ ...this.props, deletedAt: undefined, updatedAt: new Date() });
  }

  toJSON(): IKIAnggotaProps { return { ...this.props }; }
}
