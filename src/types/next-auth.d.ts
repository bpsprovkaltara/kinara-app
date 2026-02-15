/**
 * NextAuth Type Extensions
 *
 * Extends NextAuth types to include custom fields.
 */

import 'next-auth';
import { OrganizationRole } from '@prisma/client';

declare module 'next-auth' {
  interface User {
    id: string;
    pegawai?: {
      id: string;
      nip: string;
      namaLengkap: string;
      jabatan: string;
      unitKerja?: {
        id: string;
        code: string;
        name: string;
      };
    };
    organizations?: {
      id: string;
      name: string;
      role: OrganizationRole;
    }[];
  }

  interface Session {
    user: {
      id: string;
      email: string;
      name: string;
      image?: string;
      pegawai?: {
        id: string;
        nip: string;
        namaLengkap: string;
        jabatan: string;
        unitKerja?: {
          id: string;
          code: string;
          name: string;
        };
      };
      organizations?: {
        id: string;
        name: string;
        role: OrganizationRole;
      }[];
    };
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    id: string;
    pegawai?: any;
    organizations?: any[];
  }
}
