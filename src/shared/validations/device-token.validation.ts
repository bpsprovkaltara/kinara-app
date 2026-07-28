/** Modul: Validasi payload API device token. */

import { z } from 'zod';

const tokenSchema = z.string().min(1).max(2048);

/** Payload registrasi token native Android. */
export const RegisterDeviceTokenSchema = z.object({
  token: tokenSchema,
  platform: z.literal('ANDROID'),
}).strict();

/** Payload pencabutan token native Android. */
export const DeleteDeviceTokenSchema = z.object({
  token: tokenSchema,
}).strict();
