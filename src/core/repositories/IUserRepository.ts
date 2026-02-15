/**
 * Repository Interface: User
 *
 * Defines the contract for user data access.
 */

import { User } from '../entities/User';

export interface CreateUserDTO {
  email: string;
  password: string; // Should be hashed before calling this
  name: string;
  image?: string;
}

export interface UpdateUserDTO {
  email?: string;
  name?: string;
  image?: string;
  isActive?: boolean;
}

export interface UserFilters {
  email?: string;
  name?: string;
  isActive?: boolean;
  includeDeleted?: boolean;
}

export interface IUserRepository {
  /**
   * Create a new user
   */
  create(data: CreateUserDTO): Promise<User>;

  /**
   * Find user by ID
   */
  findById(id: string): Promise<User | null>;

  /**
   * Find user by email
   */
  findByEmail(email: string): Promise<User | null>;

  /**
   * Find all users with optional filters
   */
  findAll(filters?: UserFilters): Promise<User[]>;

  /**
   * Update user
   */
  update(id: string, data: UpdateUserDTO): Promise<User>;

  /**
   * Update user password
   */
  updatePassword(id: string, hashedPassword: string): Promise<User>;

  /**
   * Verify user email
   */
  verifyEmail(id: string): Promise<User>;

  /**
   * Activate user
   */
  activate(id: string): Promise<User>;

  /**
   * Deactivate user
   */
  deactivate(id: string): Promise<User>;

  /**
   * Soft delete user
   */
  softDelete(id: string): Promise<void>;

  /**
   * Check if email exists
   */
  emailExists(email: string, excludeId?: string): Promise<boolean>;

  /**
   * Count total users
   */
  count(filters?: UserFilters): Promise<number>;
}
