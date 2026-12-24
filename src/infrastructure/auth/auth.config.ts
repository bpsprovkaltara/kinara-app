/**
 * NextAuth Configuration
 *
 * Authentication configuration using next-auth v5.
 */

import type { NextAuthConfig } from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import Google from 'next-auth/providers/google';
import type { Provider } from 'next-auth/providers';
import { authenticateCredentials } from '@/core/use-cases/auth/AuthenticateCredentials';
import { BunPasswordHasher } from '@/infrastructure/auth/BunPasswordHasher';
import { isSecureAuthCookie } from '@/infrastructure/auth/session-cookies';
import { prisma } from '@/infrastructure/database/prisma/client';
import {
  getGoogleSignInConfig,
  isGoogleSignInAllowed,
  loadSessionPegawai,
} from '@/infrastructure/auth/google-sign-in';

const passwordHasher = new BunPasswordHasher();
const googleSignIn = getGoogleSignInConfig();

/** Google hanya didaftarkan bila AUTH_GOOGLE_ID dan AUTH_GOOGLE_SECRET terisi. */
function googleProviders(): Provider[] {
  if (!googleSignIn) return [];
  return [
    Google({
      clientId: googleSignIn.clientId,
      clientSecret: googleSignIn.clientSecret,
      // Aman karena callback signIn mewajibkan email_verified dan user Kinara yang layak;
      // tanpa ini akun Menara yang sudah ada tidak bisa tertaut pada login Google pertama.
      allowDangerousEmailAccountLinking: true,
      authorization: {
        params: {
          scope: 'openid email profile',
          prompt: 'select_account',
          ...(googleSignIn.allowedDomain ? { hd: googleSignIn.allowedDomain } : {}),
        },
      },
    }),
  ];
}

export const authConfig: NextAuthConfig = {
  providers: [
    Credentials({
      async authorize(credentials) {
        // NextAuth ikut mengirim csrfToken/callbackUrl; loginSchema bersifat .strict(),
        // jadi hanya field login yang diteruskan.
        return authenticateCredentials({ email: credentials?.email, password: credentials?.password }, passwordHasher);
      },
    }),
    ...googleProviders(),
  ],
  pages: {
    signIn: '/login',
    signOut: '/login',
    error: '/login',
  },
  callbacks: {
    async signIn({ account, profile }) {
      if (account?.provider !== 'google') return true;
      if (!googleSignIn || !profile) return false;
      // false -> Auth.js mengarahkan ke /login?error=AccessDenied tanpa membuat atau menautkan akun.
      return isGoogleSignInAllowed(
        prisma,
        {
          providerAccountId: account.providerAccountId,
          email: profile.email,
          emailVerified: profile.email_verified,
          hostedDomain: typeof profile.hd === 'string' ? profile.hd : null,
        },
        googleSignIn.allowedDomain,
      );
    },
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        // Login Google memberi baris User dari adapter tanpa pegawai; muat dengan shape yang sama.
        token.pegawai = user.pegawai ?? (user.id ? (await loadSessionPegawai(prisma, user.id)) ?? undefined : undefined);
      }
      return token;
    },
    async session({ session, token }) {
      if (token && session.user) {
        session.user.id = token.id as string;
        session.user.pegawai = token.pegawai;
      }
      return session;
    },
  },
  session: {
    strategy: 'jwt',
    maxAge: 30 * 24 * 60 * 60, // 30 days
  },
  // Sama dengan secureCookie yang dipakai getToken di proxy dan safe-session.
  useSecureCookies: isSecureAuthCookie(),
  secret: process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET,
};
