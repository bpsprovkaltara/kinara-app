/**
 * Validation Schemas: Organization
 *
 * Zod schemas for organization data validation.
 */

import { z } from 'zod';

export const CreateOrganizationSchema = z.object({
  name: z.string().min(1, 'Organization name is required').max(255, 'Name is too long'),
  slug: z
    .string()
    .min(1, 'Slug is required')
    .max(100, 'Slug is too long')
    .regex(/^[a-z0-9-]+$/, 'Slug must contain only lowercase letters, numbers, and hyphens'),
  logo: z.string().url('Invalid logo URL').optional(),
  address: z.string().max(1000, 'Address is too long').optional(),
  phone: z.string().max(20, 'Phone is too long').optional(),
  email: z.string().email('Invalid email format').optional(),
  timezone: z.string().optional().default('Asia/Jakarta'),
});

export const UpdateOrganizationSchema = CreateOrganizationSchema.partial();

export const OrganizationIdSchema = z.object({
  id: z.string().uuid('Invalid organization ID'),
});

export const OrganizationSlugSchema = z.object({
  slug: z.string().min(1, 'Slug is required'),
});

export type CreateOrganizationInput = z.infer<typeof CreateOrganizationSchema>;
export type UpdateOrganizationInput = z.infer<typeof UpdateOrganizationSchema>;
