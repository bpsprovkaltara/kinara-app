/**
 * Utility: Password Hashing
 *
 * Utilities for hashing and verifying passwords with Bun.password (bcrypt),
 * so hashes made by bcryptjs before the Bun migration stay valid.
 */

const SALT_ROUNDS = 10;
// bcrypt reads only the first 72 bytes; Bun pre-hashes longer input, so cut it
// to 72 bytes to match bcryptjs.
const BCRYPT_MAX_BYTES = 72;

function bcryptInput(password: string): Uint8Array {
  return new TextEncoder().encode(password).subarray(0, BCRYPT_MAX_BYTES);
}

/** Util: hashPassword. */
export async function hashPassword(password: string, cost = SALT_ROUNDS): Promise<string> {
  return Bun.password.hash(bcryptInput(password), { algorithm: 'bcrypt', cost });
}

/** Util: verifyPassword. */
export async function verifyPassword(password: string, hashedPassword: string): Promise<boolean> {
  return Bun.password.verify(bcryptInput(password), hashedPassword);
}

/** Util: validatePasswordStrength. */
export function validatePasswordStrength(password: string): {
  isValid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  if (password.length < 8) {
    errors.push('Password must be at least 8 characters long');
  }

  if (!/[A-Z]/.test(password)) {
    errors.push('Password must contain at least one uppercase letter');
  }

  if (!/[a-z]/.test(password)) {
    errors.push('Password must contain at least one lowercase letter');
  }

  if (!/[0-9]/.test(password)) {
    errors.push('Password must contain at least one number');
  }

  if (!/[^A-Za-z0-9]/.test(password)) {
    errors.push('Password must contain at least one special character');
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}
