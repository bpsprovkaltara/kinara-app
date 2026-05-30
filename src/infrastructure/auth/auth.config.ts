/**
 * NextAuth Configuration
 *
 * Authentication configuration using next-auth v5.
 */

import { CredentialsSignin, type NextAuthConfig } from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import { loginSchema } from '@/shared/validations/auth.validation';
import { verifyPassword } from '@/shared/utils/password';
import { prisma } from '@/infrastructure/database/prisma/client';

class InactiveAccountError extends CredentialsSignin {
  code = "inactive_account";
}

export const authConfig: NextAuthConfig = {
  providers: [
    Credentials({
      async authorize(credentials) {
        const validatedFields = loginSchema.safeParse(credentials);

        if (!validatedFields.success) {
          return null;
        }

        const { email, password } = validatedFields.data;

        // Find user with pegawai relation (includes role)
        const user = await prisma.user.findUnique({
          where: { email },
          include: {
            pegawai: {
              include: {
                unitKerja: {
                  select: { id: true, code: true, name: true },
                },
              },
            },
          },
        });

        if (!user || user.deletedAt) {
          return null;
        }

        if (!user.isActive) {
          throw new InactiveAccountError();
        }

        const passwordsMatch = await verifyPassword(password, user.password);

        if (!passwordsMatch) {
          return null;
        }

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          image: user.image,
          pegawai: user.pegawai
            ? {
                id: user.pegawai.id,
                nip: user.pegawai.nip,
                namaLengkap: user.pegawai.namaLengkap,
                jabatan: user.pegawai.jabatan,
                role: user.pegawai.role,
                unitKerja: user.pegawai.unitKerja,
              }
            : undefined,
        };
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
        session.user.pegawai = token.pegawai as any;
      }
      return session;
    },
  },
  session: {
    strategy: 'jwt',
    maxAge: 30 * 24 * 60 * 60, // 30 days
  },
  secret: process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET,
};
