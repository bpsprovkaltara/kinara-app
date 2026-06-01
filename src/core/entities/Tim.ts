/**
 * Modul: Entity: Tim
 * Tanggung jawab: Model domain Tim — logika bisnis dan invariant.
 */

export interface TimProps {
  id: string;
  name: string;
  description?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
  anggota?: any[];
  iku?: { id: string; code: string; name: string }[];
}

export class Tim {
  private props: TimProps;

  constructor(props: TimProps) {
    this.props = props;
    this.validate();
  }

  private validate(): void {
    if (!this.props.name || this.props.name.trim().length === 0) {
      throw new Error("Tim name is required");
    }
  }

  get id(): string {
    return this.props.id;
  }
  get name(): string {
    return this.props.name;
  }
  get description(): string | undefined {
    return this.props.description;
  }
  get isActive(): boolean {
    return this.props.isActive;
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

  update(updates: Partial<Omit<TimProps, "id" | "createdAt">>): Tim {
    return new Tim({ ...this.props, ...updates, updatedAt: new Date() });
  }

  softDelete(): Tim {
    if (this.props.deletedAt) throw new Error("Tim is already deleted");
    return new Tim({
      ...this.props,
      deletedAt: new Date(),
      updatedAt: new Date(),
    });
  }

  restore(): Tim {
    if (!this.props.deletedAt) throw new Error("Tim is not deleted");
    return new Tim({
      ...this.props,
      deletedAt: undefined,
      updatedAt: new Date(),
    });
  }

  toJSON(): TimProps {
    return { ...this.props };
  }
}
