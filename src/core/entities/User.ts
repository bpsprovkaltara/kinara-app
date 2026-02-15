/**
 * Domain Entity: User
 *
 * Core business entity representing a system user.
 * Handles authentication and basic user information.
 */

export interface UserProps {
  id: string;
  email: string;
  password: string; // Always hashed
  name: string;
  emailVerified?: Date;
  image?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
}

export class User {
  private props: UserProps;

  constructor(props: UserProps) {
    this.props = props;
    this.validate();
  }

  private validate(): void {
    if (!this.props.email || !this.isValidEmail(this.props.email)) {
      throw new Error('Valid email is required');
    }

    if (!this.props.name || this.props.name.trim().length === 0) {
      throw new Error('Name is required');
    }

    if (!this.props.password) {
      throw new Error('Password is required');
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

  get email(): string {
    return this.props.email;
  }

  get password(): string {
    return this.props.password;
  }

  get name(): string {
    return this.props.name;
  }

  get emailVerified(): Date | undefined {
    return this.props.emailVerified;
  }

  get image(): string | undefined {
    return this.props.image;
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
  update(updates: Partial<Omit<UserProps, 'id' | 'password' | 'createdAt'>>): User {
    return new User({
      ...this.props,
      ...updates,
      updatedAt: new Date(),
    });
  }

  updatePassword(newHashedPassword: string): User {
    return new User({
      ...this.props,
      password: newHashedPassword,
      updatedAt: new Date(),
    });
  }

  verifyEmail(): User {
    if (this.props.emailVerified) {
      throw new Error('Email is already verified');
    }

    return new User({
      ...this.props,
      emailVerified: new Date(),
      updatedAt: new Date(),
    });
  }

  activate(): User {
    return new User({
      ...this.props,
      isActive: true,
      updatedAt: new Date(),
    });
  }

  deactivate(): User {
    return new User({
      ...this.props,
      isActive: false,
      updatedAt: new Date(),
    });
  }

  softDelete(): User {
    if (this.props.deletedAt) {
      throw new Error('User is already deleted');
    }

    return new User({
      ...this.props,
      deletedAt: new Date(),
      isActive: false,
      updatedAt: new Date(),
    });
  }

  // Convert to plain object (without password)
  toJSON(): Omit<UserProps, 'password'> {
    const { password, ...rest } = this.props;
    return rest;
  }

  // Convert to plain object with password (for persistence)
  toPersistence(): UserProps {
    return { ...this.props };
  }
}
