/**
 * Modul: Composition: auth.ts
 * Tanggung jawab: Wiring dependency autentikasi credentials (composition root).
 *   Prisma singleton di-inject ke use case core lewat port UserAuthReader.
 */

import { prisma } from '@/infrastructure/database/prisma/client';
import type { Prisma } from '@/infrastructure/database/prisma/generated-client';
import { authenticateCredentials } from '@/core/use-cases/auth/AuthenticateCredentials';
import { GetAuthProfileUseCase } from '@/core/use-cases/auth/GetAuthProfile';
import type { UserAuthReader, UserAuthRecord, UserProfileReader, AuthProfileRecord } from '@/core/ports/database';

/**
 * Adapter tipis prisma → port core. Payload relation pegawai tidak tercakup
 * oleh payload dasar delegate (T di-instantiate ke constraint), jadi args
 * di-cast di boundary composition ini — satu-satunya tempat tipe Prisma
 * disentuh untuk jalur autentikasi.
 */
function userAuthReader(): UserAuthReader {
  return {
    user: {
      findUnique: (args: unknown) =>
        prisma.user.findUnique(args as Prisma.UserFindUniqueArgs) as Promise<UserAuthRecord | null>,
    },
  };
}

/** Resolver use case authenticateCredentials dengan prisma singleton ter-inject. */
export function resolveAuthenticateCredentials() {
  return (input: unknown) => authenticateCredentials(input, userAuthReader());
}

/** Adapter tipis prisma → port core untuk query profil auth/me. */
function userProfileReader(): UserProfileReader {
  return {
    user: {
      findFirst: (args: unknown) =>
        prisma.user.findFirst(args as Prisma.UserFindFirstArgs) as Promise<AuthProfileRecord | null>,
    },
  };
}

/** Resolver use case GetAuthProfile dengan prisma singleton ter-inject. */
export function resolveGetAuthProfileUseCase(): GetAuthProfileUseCase {
  return new GetAuthProfileUseCase(userProfileReader());
}
