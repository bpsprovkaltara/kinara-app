import { describe, expect, it, vi } from 'bun:test';
import { loginSchema } from '@/shared/validations/auth.validation';

// Use case diganti stub yang menegakkan kontrak aslinya: loginSchema .strict().
const authenticateCredentials = vi.fn(async (input: unknown) => (loginSchema.safeParse(input).success ? { id: 'user-1' } : null));
vi.mock('@/core/use-cases/auth/AuthenticateCredentials', () => ({ authenticateCredentials }));

const { authConfig } = await import('@/infrastructure/auth/auth.config');

type CredentialsProvider = { options: { authorize: (credentials: Record<string, unknown>, request: Request) => Promise<unknown> } };
const authorize = (credentials: Record<string, unknown>) =>
  (authConfig.providers[0] as unknown as CredentialsProvider).options.authorize(credentials, new Request('http://localhost/api/auth/callback/credentials'));

describe('authConfig Credentials authorize', () => {
  it('meneruskan hanya email dan password walau NextAuth menyertakan csrfToken/callbackUrl', async () => {
    const result = await authorize({ email: 'pegawai@example.test', password: 'Password123!', csrfToken: 'csrf', callbackUrl: 'http://localhost:3000/login' });

    expect(authenticateCredentials).toHaveBeenLastCalledWith({ email: 'pegawai@example.test', password: 'Password123!' }, expect.anything());
    expect(result).toEqual({ id: 'user-1' });
  });

  it('tetap menolak credentials yang tidak lengkap', async () => {
    expect(await authorize({ email: 'pegawai@example.test', csrfToken: 'csrf' })).toBeNull();
  });
});
