/**
 * Modul: page.tsx
 * Tanggung jawab: Halaman depan untuk tamu; pengguna yang sudah masuk diarahkan
 * ke halaman pertama sesuai perannya.
 */

import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getSafeSession } from '@/infrastructure/auth/safe-session';
import { LandingPage } from '@/presentation/components/landing/landing-page';
import { landingPathForRole } from '@/shared/utils/landing-path';

export const metadata: Metadata = {
  title: 'Kinara, BPS Provinsi Kalimantan Utara',
  description: 'Kinara, Kinerja Terencana Kaltara: pengelolaan kinerja pegawai BPS Provinsi Kalimantan Utara.',
};

export default async function HomePage() {
  const session = await getSafeSession();
  if (session) {
    redirect(landingPathForRole(session.user?.pegawai?.role));
  }
  return (
    <div className="landing">
      <LandingPage />
    </div>
  );
}
