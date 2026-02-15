/**
 * NextAuth Configuration
 *
 * Authentication configuration using next-auth v5.
 */

import type { NextAuthConfig } from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import { LoginSchema } from '@/shared/validations/auth.validation';
import { verifyPassword } from '@/shared/utils/password';
import { prisma } from '@/infrastructure/database/prisma/client';

export const authConfig: NextAuthConfig = {
  providers: [
    Credentials({
      async authorize(credentials) {
        const validatedFields = LoginSchema.safeParse(credentials);

        if (!validatedFields.success) {
          return null;
        }

        const { email, password } = validatedFields.data;

        // Find user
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
            organizationMembers: {
              where: {
                isActive: true,
                deletedAt: null,
              },
              include: {
                organization: true,
              },
            },
          },
        });

        if (!user || user.deletedAt) {
          return null;
        }

        // Check if user is active
        if (!user.isActive) {
          return null;
        }

        // Verify password
        const passwordsMatch = await verifyPassword(password, user.password);

        if (!passwordsMatch) {
          return null;
        }

        // Return user object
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
                unitKerja: user.pegawai.unitKerja,
              }
            : undefined,
          organizations: user.organizationMembers.map((om) => ({
            id: om.organizationId,
            name: om.organization.name,
            role: om.role,
          })),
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
        token.organizations = user.organizations;
      }
      return token;
    },
    async session({ session, token }) {
      if (token && session.user) {
        session.user.id = token.id as string;
        session.user.pegawai = token.pegawai as any;
        session.user.organizations = token.organizations as any[];
      }
      return session;
    },
  },
  session: {
    strategy: 'jwt',
    maxAge: 30 * 24 * 60 * 60, // 30 days
  },
  secret: process.env.NEXTAUTH_SECRET,
};
