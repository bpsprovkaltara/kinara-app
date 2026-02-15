/**
 * Domain Entity: IKU (Indikator Kinerja Utama)
 *
 * Core business entity representing a Key Performance Indicator.
 * This is framework-agnostic and contains only business logic.
 */

export interface IKUProps {
  id: string;
  organizationId: string;
  periodeId: string;
  timId?: string;
  code: string;
  name: string;
  description?: string;
  target: number;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
}

export class IKU {
  private props: IKUProps;

  constructor(props: IKUProps) {
    this.props = props;
    this.validate();
  }

  private validate(): void {
    if (!this.props.code || this.props.code.trim().length === 0) {
      throw new Error('IKU code is required');
    }
    if (!this.props.name || this.props.name.trim().length === 0) {
      throw new Error('IKU name is required');
    }
    if (this.props.target < 0 || this.props.target > 100) {
      throw new Error('IKU target must be between 0 and 100');
    }
  }

  // Getters
  get id(): string {
    return this.props.id;
  }

  get organizationId(): string {
    return this.props.organizationId;
  }

  get periodeId(): string {
    return this.props.periodeId;
  }

  get timId(): string | undefined {
    return this.props.timId;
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

  get target(): number {
    return this.props.target;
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

  // Business methods
  update(updates: Partial<Omit<IKUProps, 'id' | 'createdAt'>>): IKU {
    return new IKU({
      ...this.props,
      ...updates,
      updatedAt: new Date(),
    });
  }

  softDelete(): IKU {
    if (this.props.deletedAt) {
      throw new Error('IKU is already deleted');
    }
    return new IKU({
      ...this.props,
      deletedAt: new Date(),
      updatedAt: new Date(),
    });
  }

  restore(): IKU {
    if (!this.props.deletedAt) {
      throw new Error('IKU is not deleted');
    }
    return new IKU({
      ...this.props,
      deletedAt: undefined,
      updatedAt: new Date(),
    });
  }

  toJSON(): IKUProps {
    return { ...this.props };
  }
}
