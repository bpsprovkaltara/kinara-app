export interface IKIJPTProps {
  id: string;
  rkJptId: string;
  timId?: string;
  organizationId: string;
  periodeId: string;
  code: string;
  name: string;
  description?: string;
  target: number;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
}

export class IKIJPT {
  private props: IKIJPTProps;

  constructor(props: IKIJPTProps) {
    this.props = props;
    this.validate();
  }

  private validate(): void {
    if (!this.props.code || this.props.code.trim().length === 0) {
      throw new Error('IKI-JPT code is required');
    }
    if (!this.props.name || this.props.name.trim().length === 0) {
      throw new Error('IKI-JPT name is required');
    }
    if (this.props.target < 0 || this.props.target > 100) {
      throw new Error('IKI-JPT target must be between 0 and 100');
    }
  }

  get id(): string { return this.props.id; }
  get rkJptId(): string { return this.props.rkJptId; }
  get timId(): string | undefined { return this.props.timId; }
  get organizationId(): string { return this.props.organizationId; }
  get periodeId(): string { return this.props.periodeId; }
  get code(): string { return this.props.code; }
  get name(): string { return this.props.name; }
  get description(): string | undefined { return this.props.description; }
  get target(): number { return this.props.target; }
  get sortOrder(): number { return this.props.sortOrder; }
  get createdAt(): Date { return this.props.createdAt; }
  get updatedAt(): Date { return this.props.updatedAt; }
  get deletedAt(): Date | undefined { return this.props.deletedAt; }
  get isDeleted(): boolean { return this.props.deletedAt !== undefined; }

  update(updates: Partial<Omit<IKIJPTProps, 'id' | 'createdAt'>>): IKIJPT {
    return new IKIJPT({ ...this.props, ...updates, updatedAt: new Date() });
  }

  softDelete(): IKIJPT {
    if (this.props.deletedAt) throw new Error('IKI-JPT is already deleted');
    return new IKIJPT({ ...this.props, deletedAt: new Date(), updatedAt: new Date() });
  }

  restore(): IKIJPT {
    if (!this.props.deletedAt) throw new Error('IKI-JPT is not deleted');
    return new IKIJPT({ ...this.props, deletedAt: undefined, updatedAt: new Date() });
  }

  toJSON(): IKIJPTProps { return { ...this.props }; }
}
