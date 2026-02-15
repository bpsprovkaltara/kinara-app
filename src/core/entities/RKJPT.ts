export interface RKJPTProps {
  id: string;
  pegawaiId: string;
  organizationId: string;
  periodeId: string;
  unitKerjaId: string;
  code: string;
  name: string;
  description?: string;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
}

export class RKJPT {
  private props: RKJPTProps;

  constructor(props: RKJPTProps) {
    this.props = props;
    this.validate();
  }

  private validate(): void {
    if (!this.props.code || this.props.code.trim().length === 0) {
      throw new Error('RKJPT code is required');
    }
    if (!this.props.name || this.props.name.trim().length === 0) {
      throw new Error('RKJPT name is required');
    }
  }

  get id(): string { return this.props.id; }
  get pegawaiId(): string { return this.props.pegawaiId; }
  get organizationId(): string { return this.props.organizationId; }
  get periodeId(): string { return this.props.periodeId; }
  get unitKerjaId(): string { return this.props.unitKerjaId; }
  get code(): string { return this.props.code; }
  get name(): string { return this.props.name; }
  get description(): string | undefined { return this.props.description; }
  get sortOrder(): number { return this.props.sortOrder; }
  get createdAt(): Date { return this.props.createdAt; }
  get updatedAt(): Date { return this.props.updatedAt; }
  get deletedAt(): Date | undefined { return this.props.deletedAt; }
  get isDeleted(): boolean { return this.props.deletedAt !== undefined; }

  update(updates: Partial<Omit<RKJPTProps, 'id' | 'createdAt'>>): RKJPT {
    return new RKJPT({ ...this.props, ...updates, updatedAt: new Date() });
  }

  softDelete(): RKJPT {
    if (this.props.deletedAt) throw new Error('RKJPT is already deleted');
    return new RKJPT({ ...this.props, deletedAt: new Date(), updatedAt: new Date() });
  }

  restore(): RKJPT {
    if (!this.props.deletedAt) throw new Error('RKJPT is not deleted');
    return new RKJPT({ ...this.props, deletedAt: undefined, updatedAt: new Date() });
  }

  toJSON(): RKJPTProps { return { ...this.props }; }
}
