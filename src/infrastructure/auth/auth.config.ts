/**
 * NextAuth Configuration
 *
 * Authentication configuration using next-auth v5.
 */

import type { NextAuthConfig } from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import { authenticateCredentials } from '@/core/use-cases/auth/AuthenticateCredentials';
import { BunPasswordHasher } from '@/infrastructure/auth/BunPasswordHasher';
import { isSecureAuthCookie } from '@/infrastructure/auth/session-cookies';

const passwordHasher = new BunPasswordHasher();

export const authConfig: NextAuthConfig = {
  providers: [
    Credentials({
      async authorize(credentials) {
        // NextAuth ikut mengirim csrfToken/callbackUrl; loginSchema bersifat .strict(),
        // jadi hanya field login yang diteruskan.
        return authenticateCredentials({ email: credentials?.email, password: credentials?.password }, passwordHasher);
      },
    }),
  ],
  pages: {
    signIn: '/login',
    signOut: '/login',
    error: '/login',
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.pegawai = user.pegawai;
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
