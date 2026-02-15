/**
 * Domain Entity: Organization
 *
 * Core business entity representing an organizational unit (Instansi/Dinas).
 * This is framework-agnostic and contains only business logic.
 */

export interface OrganizationProps {
  id: string;
  name: string;
  slug: string;
  logo?: string;
  address?: string;
  phone?: string;
  email?: string;
  timezone: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
  createdById?: string;
}

export class Organization {
  private props: OrganizationProps;

  constructor(props: OrganizationProps) {
    this.props = props;
    this.validate();
  }

  private validate(): void {
    if (!this.props.name || this.props.name.trim().length === 0) {
      throw new Error('Organization name is required');
    }

    if (!this.props.slug || this.props.slug.trim().length === 0) {
      throw new Error('Organization slug is required');
    }

    if (this.props.email && !this.isValidEmail(this.props.email)) {
      throw new Error('Invalid email format');
    }
  }

  private isValidEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  // Getters
  get id(): string {
    return this.props.id;
  }

  get name(): string {
    return this.props.name;
  }

  get slug(): string {
    return this.props.slug;
  }

  get logo(): string | undefined {
    return this.props.logo;
  }

  get address(): string | undefined {
    return this.props.address;
  }

  get phone(): string | undefined {
    return this.props.phone;
  }

  get email(): string | undefined {
    return this.props.email;
  }

  get timezone(): string {
    return this.props.timezone;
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
  update(updates: Partial<Omit<OrganizationProps, 'id' | 'createdAt'>>): Organization {
    return new Organization({
      ...this.props,
      ...updates,
      updatedAt: new Date(),
    });
  }

  softDelete(): Organization {
    if (this.props.deletedAt) {
      throw new Error('Organization is already deleted');
    }

    return new Organization({
      ...this.props,
      deletedAt: new Date(),
      updatedAt: new Date(),
    });
  }

  restore(): Organization {
    if (!this.props.deletedAt) {
      throw new Error('Organization is not deleted');
    }

    return new Organization({
      ...this.props,
      deletedAt: undefined,
      updatedAt: new Date(),
    });
  }

  // Convert to plain object
  toJSON(): OrganizationProps {
    return { ...this.props };
  }
}
