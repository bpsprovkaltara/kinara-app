/**
 * Modul: Halaman auth: login
 * Tanggung jawab: Halaman publik (login) dengan tampilan seirama halaman depan.
 *   Memvalidasi `next` di server, lalu memilih tampilan SSO-first atau formulir lokal.
 */

import Link from "next/link";
import { step } from "@/presentation/components/landing/enter";
import { googleSignInErrorMessage } from "@/presentation/components/auth/google-sign-in-message";
import { KinaraWordmark } from "@/presentation/components/shared/kinara-wordmark";
import {
  isAccountsSsoEnabled,
  parseSsoError,
  SSO_ERROR_MESSAGES,
} from "@/shared/config/accounts-sso";
import { sanitizeInternalPath } from "@/shared/validations/internal-path.validation";
import { LoginCloth } from "./login-cloth";
import { LoginForm } from "./login-form";
import { LoginSso } from "./login-sso";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ sso_error?: string; next?: string; local?: string; error?: string }>;
}) {
  const { sso_error: ssoError, next, local, error } = await searchParams;
  const safeNext = sanitizeInternalPath(next);
  const ssoEnabled = isAccountsSsoEnabled();
  const parsedSsoError = parseSsoError(ssoError);
  const notice = ssoEnabled
    ? (parsedSsoError ? SSO_ERROR_MESSAGES[parsedSsoError] : undefined)
    : (googleSignInErrorMessage(error ?? null) || undefined);
  const showLocalForm = !ssoEnabled || local === "1";

  return (
    <div className="landing grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
      {/* Tepi kiri sama dengan wadah 86rem di halaman depan, jadi logo tidak bergeser saat pindah halaman. */}
      <div className="flex flex-col px-5 sm:px-10 lg:pl-[max(2.5rem,calc((100vw-86rem)/2+2.5rem))]">
        <header className="enter-fade flex h-20 items-center">
          <Link
            href="/"
            className="text-navy no-underline"
          >
            <KinaraWordmark className="h-7" />
          </Link>
        </header>

        <main className="mx-auto flex w-full max-w-[26rem] flex-1 flex-col justify-center py-10 lg:mx-0">
          {showLocalForm ? (
            <LoginForm next={safeNext} notice={notice} ssoEnabled={ssoEnabled} />
          ) : (
            <LoginSso next={safeNext} notice={notice} />
          )}

          <p className="enter-fade mt-8 mb-0 text-sm leading-relaxed text-steel">
            Dengan masuk, Anda menyetujui{" "}
            <a
              href="/kebijakan-privasi"
              className="underline underline-offset-4 hover:text-navy"
            >
              Kebijakan Privasi
            </a>
            .
          </p>
        </main>
      </div>

      <aside className="on-navy flex flex-col bg-navy-deep text-white">
        <div className="relative min-h-40 flex-1 overflow-clip">
          {/* Di bawah lg wadah adegan lebih tinggi dari pitanya supaya kain tetap memenuhi lebar. */}
          <div className="absolute inset-x-0 top-1/2 h-[max(100%,60vw)] -translate-y-1/2 lg:h-full">
            <LoginCloth />
          </div>
        </div>
        <div className="enter px-5 py-10 sm:px-10 lg:py-12" style={step(2)}>
          <p className="m-0 hidden max-w-[18ch] text-[clamp(2rem,3.4vw,3.25rem)] leading-[1.05] font-medium tracking-[-0.045em] lg:block">
            Kelola kinerja lebih terukur dan transparan.
          </p>
          <p className="m-0 text-sm text-mist lg:mt-8">
            Kinerja Terencana Kaltara
            <span className="mt-1 block">&copy; 2026 Badan Pusat Statistik</span>
          </p>
        </div>
      </aside>
    </div>
  );
}
