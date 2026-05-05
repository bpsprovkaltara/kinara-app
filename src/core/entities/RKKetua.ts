/**
 * Domain Entity: RKKetua (Rencana Kinerja Ketua Tim)
 *
 * Core business entity representing a Team Leader's Performance Plan.
 * This is framework-agnostic and contains only business logic.
 */

export interface RKKetuaProps {
  id: string;
  ikuId: string;
  timId: string;
  code: string;
  name: string;
  description?: string;
  status: string;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
  iku?: { id: string; code: string; name: string };
  tim?: { id: string; name: string };
  _count?: { proyek?: number };
}

export class RKKetua {
  private props: RKKetuaProps;

  constructor(props: RKKetuaProps) {
    this.props = props;
    this.validate();
  }

  private validate(): void {
    if (!this.props.code || this.props.code.trim().length === 0) {
      throw new Error("RKKetua code is required");
    }
    if (!this.props.name || this.props.name.trim().length === 0) {
      throw new Error("RKKetua name is required");
    }
  }

  // Getters
  get id(): string {
    return this.props.id;
  }

  get ikuId(): string {
    return this.props.ikuId;
  }

  get timId(): string {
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

  get isDeleted(): boolean {
    return this.props.deletedAt !== undefined && this.props.deletedAt !== null;
  }

  // Business methods
  update(updates: Partial<Omit<RKKetuaProps, "id" | "createdAt">>): RKKetua {
    return new RKKetua({
      ...this.props,
      ...updates,
      updatedAt: new Date(),
    });
  }

  softDelete(): RKKetua {
    if (this.props.deletedAt) {
      throw new Error("RKKetua is already deleted");
    }
    return new RKKetua({
      ...this.props,
      deletedAt: new Date(),
      updatedAt: new Date(),
    });
  }

  restore(): RKKetua {
    if (!this.props.deletedAt) {
      throw new Error("RKKetua is not deleted");
    }
    return new RKKetua({
      ...this.props,
      deletedAt: undefined,
      updatedAt: new Date(),
    });
  }

  toJSON(): RKKetuaProps & { 
    iku?: { id: string; code: string; name: string }; 
    tim?: { id: string; name: string }; 
    _count?: { proyek?: number } 
  } {
    return { ...this.props };
  }
}
