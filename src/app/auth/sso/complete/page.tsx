/**
 * Modul: Halaman penyelesaian masuk SSO di tab baru (`/auth/sso/complete`).
 * Tanggung jawab: Memastikan sesi benar-benar ada di server sebelum mengabarkan
 *   keberhasilan ke tab `/login`, lalu merender klien jabat tangan antar-tab.
 */

import Link from "next/link";
import { redirect } from "next/navigation";
import { getSafeSession } from "@/infrastructure/auth/safe-session";
import { KinaraMark } from "@/presentation/components/shared/kinara-mark";
import { parseSsoError, sanitizeRequestId } from "@/shared/config/accounts-sso";
import { sanitizeInternalPath } from "@/shared/validations/internal-path.validation";
import { SsoCompleteClient } from "./sso-complete-client";

export default async function SsoCompletePage({
  searchParams,
}: {
  searchParams: Promise<{ rid?: string; next?: string; error?: string }>;
}) {
  const { rid, next, error } = await searchParams;
  const requestId = sanitizeRequestId(rid);
  const safeNext = sanitizeInternalPath(next);
  const errorCode = error ? (parseSsoError(error) ?? "sso_denied") : null;
  const target = errorCode
    ? `/login?${new URLSearchParams({ sso_error: errorCode, ...(safeNext && { next: safeNext }) })}`
    : (safeNext ?? "/");
  // Tanpa sesi, alamat ini dibuka langsung atau oleh situs lain: jangan kabarkan keberhasilan ke tab lain.
  if (!requestId || (!errorCode && !(await getSafeSession()))) redirect(target);

  return (
    <div className="landing flex min-h-dvh flex-col px-5 sm:px-10">
      <header className="flex h-20 items-center">
        <Link
          href="/"
          className="flex items-center gap-2.5 text-2xl font-semibold tracking-[-0.03em] text-navy no-underline"
        >
          <KinaraMark className="h-8 w-8" />
          Kinara
        </Link>
      </header>

      <main className="mx-auto flex w-full max-w-[26rem] flex-1 flex-col justify-center py-10">
        <SsoCompleteClient requestId={requestId} target={target} error={errorCode} />
      </main>
    </div>
  );
}
