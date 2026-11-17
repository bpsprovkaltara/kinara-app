/**
 * Modul: Adapter navigasi untuk komponen registry BPS
 * Tanggung jawab: komponen registry DS (ADR 0003 repo design-system) tidak
 * punya dependency ke Next.js — navigasi diserahkan ke aplikasi lewat
 * asChild/renderLink (lihat design-system docs/api.md "Boundary client dan
 * navigasi"). Modul ini satu-satunya titik yang mengikat renderLink/asChild
 * registry ke `next/link`, meniru `src/presentation/lib/ds-link.tsx` di
 * Menara dan Suaraku — jangan menduplikasi `<Link>` mentah di komponen lain
 * yang memakai komponen registry.
 *
 * Belum ada komponen registry navigasi (SectionTabs, FilterChips,
 * TablePagination, RowDetailLink, dst.) yang ditarik ke Kinara pada issue
 * #62 ini — baru pondasinya. Tambahkan re-export/wrapper di sini saat
 * komponen itu benar-benar ditarik, pola yang sama seperti
 * `renderNavLink`/`AppLinkButton`/`AppTablePagination` di Menara.
 */

import Link from 'next/link';
import type { ReactNode } from 'react';

/** Util: renderLink generik untuk komponen registry yang menerima prop `renderLink(item, children)`. */
export function renderNavLink(item: { href?: string }, children: ReactNode) {
  return <Link href={item.href ?? '#'}>{children}</Link>;
}
