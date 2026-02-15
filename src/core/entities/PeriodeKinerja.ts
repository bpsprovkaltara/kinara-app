/**
 * Domain Entity: PeriodeKinerja
 *
 * Represents a performance evaluation period (typically annual).
 */

export enum JenisPeriode {
  TAHUNAN = 'TAHUNAN',
  BULANAN = 'BULANAN',
}

export enum PeriodeStatus {
  DRAFT = 'DRAFT',
  AKTIF = 'AKTIF',
  PENILAIAN = 'PENILAIAN',
  SELESAI = 'SELESAI',
  LOCKED = 'LOCKED',
}

export interface PeriodeKinerjaProps {
  id: string;
  organizationId: string;
  name: string;
  year: number;
  jenis: JenisPeriode;
  startDate: Date;
  endDate: Date;
  status: PeriodeStatus;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
  createdById?: string;
}

export class PeriodeKinerja {
  private props: PeriodeKinerjaProps;

  constructor(props: PeriodeKinerjaProps) {
    this.props = props;
    this.validate();
  }

  private validate(): void {
    if (!this.props.name || this.props.name.trim().length === 0) {
      throw new Error('Period name is required');
    }

    if (!this.props.organizationId) {
      throw new Error('Organization ID is required');
    }

    if (this.props.year < 2000 || this.props.year > 2100) {
      throw new Error('Invalid year');
    }

    const validJenis = Object.values(JenisPeriode);
    if (!validJenis.includes(this.props.jenis)) {
      throw new Error(`Invalid jenis periode: must be one of ${validJenis.join(', ')}`);
    }

    if (this.props.startDate >= this.props.endDate) {
      throw new Error('Start date must be before end date');
    }
  }

  // Getters
  get id(): string {
    return this.props.id;
  }

  get organizationId(): string {
    return this.props.organizationId;
  }

  get name(): string {
    return this.props.name;
  }

  get year(): number {
    return this.props.year;
  }

  get jenis(): JenisPeriode {
    return this.props.jenis;
  }

  get startDate(): Date {
    return this.props.startDate;
  }

  get endDate(): Date {
    return this.props.endDate;
  }

  get status(): PeriodeStatus {
    return this.props.status;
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
    return this.props.deletedAt !== undefined;
  }

  // Business methods
  update(updates: Partial<Omit<PeriodeKinerjaProps, 'id' | 'organizationId' | 'createdAt'>>): PeriodeKinerja {
    if (this.props.status === PeriodeStatus.LOCKED) {
      throw new Error('Cannot update a locked period');
    }

    return new PeriodeKinerja({
      ...this.props,
      ...updates,
      updatedAt: new Date(),
    });
  }

  activate(): PeriodeKinerja {
    if (this.props.status === PeriodeStatus.LOCKED) {
      throw new Error('Cannot activate a locked period');
    }

    return new PeriodeKinerja({
      ...this.props,
      status: PeriodeStatus.AKTIF,
      isActive: true,
      updatedAt: new Date(),
    });
  }

  deactivate(): PeriodeKinerja {
    return new PeriodeKinerja({
      ...this.props,
      isActive: false,
      updatedAt: new Date(),
    });
  }

  startAssessment(): PeriodeKinerja {
    if (this.props.status !== PeriodeStatus.AKTIF) {
      throw new Error('Can only start assessment for active periods');
    }

    return new PeriodeKinerja({
      ...this.props,
      status: PeriodeStatus.PENILAIAN,
      updatedAt: new Date(),
    });
  }

  complete(): PeriodeKinerja {
    if (this.props.status !== PeriodeStatus.PENILAIAN) {
      throw new Error('Can only complete periods in assessment phase');
    }

    return new PeriodeKinerja({
      ...this.props,
      status: PeriodeStatus.SELESAI,
      isActive: false,
      updatedAt: new Date(),
    });
  }

  lock(): PeriodeKinerja {
    if (this.props.status !== PeriodeStatus.SELESAI) {
      throw new Error('Can only lock completed periods');
    }

    return new PeriodeKinerja({
      ...this.props,
      status: PeriodeStatus.LOCKED,
      updatedAt: new Date(),
    });
  }

  isInPeriod(date: Date): boolean {
    return date >= this.props.startDate && date <= this.props.endDate;
  }

  canBeModified(): boolean {
    return this.props.status !== PeriodeStatus.LOCKED && !this.props.deletedAt;
  }

  softDelete(): PeriodeKinerja {
    if (this.props.deletedAt) {
      throw new Error('Period is already deleted');
    }

    if (this.props.status === PeriodeStatus.LOCKED) {
      throw new Error('Cannot delete a locked period');
    }

    return new PeriodeKinerja({
      ...this.props,
      deletedAt: new Date(),
      isActive: false,
      updatedAt: new Date(),
    });
  }

  toJSON(): PeriodeKinerjaProps {
    return { ...this.props };
  }
}
