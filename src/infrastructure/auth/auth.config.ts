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
import { accountsProvider, findEligibleUserByMenaraId, verifiedMenaraId } from '@/infrastructure/auth/accounts-sso';
import {
  isAccountsSsoEnabled,
  isPasswordEmergencyOnly,
  isWebSessionRejected,
  SSO_SESSION_SECONDS,
} from '@/shared/config/accounts-sso';

const passwordHasher = new BunPasswordHasher();
const ssoEnabled = isAccountsSsoEnabled();
// SSO Accounts menggantikan login Google langsung, yang mencocokkan akun lewat email.
const googleSignIn = ssoEnabled ? null : getGoogleSignInConfig();

/** Google hanya didaftarkan bila SSO Accounts mati serta AUTH_GOOGLE_ID dan AUTH_GOOGLE_SECRET terisi. */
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
        const emergencyOnly = isAccountsSsoEnabled() && isPasswordEmergencyOnly();
        const input = { email: credentials?.email, password: credentials?.password };
        return emergencyOnly
          ? authenticateCredentials(input, passwordHasher, prisma, { emergencyOnly: true })
          : authenticateCredentials(input, passwordHasher);
      },
    }),
    ...googleProviders(),
    ...(ssoEnabled ? [accountsProvider()] : []),
  ],
  events: {
    // Sesudah sesi terbit, jadi percobaan masuk yang gagal di tengah jalan tidak tercatat.
    async signIn({ user, account }) {
      if (account?.provider === 'credentials' && isAccountsSsoEnabled() && user.id) {
        await prisma.activityLog.create({
          data: {
            entityType: 'user',
            entityId: user.id,
            actorId: user.id,
            verb: 'emergency_local_login',
            epoch: Date.now(),
          },
        });
      }
    },
  },
  pages: {
    signIn: '/login',
    signOut: '/login',
    error: '/login',
  },
  callbacks: {
    async signIn({ user, account, profile }) {
      if (account?.provider === 'accounts') {
        const menaraId = await verifiedMenaraId(account.id_token ?? '');
        const found = menaraId && (await findEligibleUserByMenaraId(prisma, menaraId));
        // Tidak pernah membuat akun saat masuk.
        if (!found) return '/login?sso_error=no_access';
        // Auth.js meneruskan objek `user` yang sama ke callback `jwt`.
        Object.assign(user, found);
        return true;
      }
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
    async jwt({ token, user, account }) {
      // `null` menghapus cookie sesi. Saat masuk, `token` belum bertanda.
      if (!user && isWebSessionRejected(token)) return null;
      if (user) {
        token.id = user.id;
        // Login Google memberi baris User dari adapter tanpa pegawai; muat dengan shape yang sama.
        token.pegawai = user.pegawai ?? (user.id ? (await loadSessionPegawai(prisma, user.id)) ?? undefined : undefined);
        if (isAccountsSsoEnabled()) token.authMethod = account?.provider === 'accounts' ? 'sso' : 'password';
        if (account?.provider === 'accounts') {
          token.ssoExpiresAt = Date.now() + SSO_SESSION_SECONDS * 1000;
          // Petunjuk keluar untuk Accounts. Jangan pernah disalin ke objek session.
          token.idToken = account.id_token;
        }
      } else if (token.authMethod === 'sso' && !(await loadSessionPegawai(prisma, token.id))) {
        // Cookie dihapus supaya sesi yang gugur tidak hidup lagi saat pegawai diaktifkan kembali.
        return null;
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
    maxAge: ssoEnabled ? SSO_SESSION_SECONDS : 30 * 24 * 60 * 60, // 12 jam atau 30 hari
  },
  // Sama dengan secureCookie yang dipakai getToken di proxy dan safe-session.
  useSecureCookies: isSecureAuthCookie(),
  secret: process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET,
};
