"use client";

/**
 * Modul: Halaman auth: login
 * Tanggung jawab: Halaman publik (login) dengan tampilan yang seirama dengan
 * halaman depan: warna `landing.css`, logo di sudut yang sama, dan kain tenunnya.
 */

import { useEffect, useState } from "react";
import Link from "next/link";
import { getProviders, signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { AlertCircle, Eye, EyeOff, Loader2 } from "lucide-react";
import { Button } from "@/presentation/components/registry-ui/button";
import { Input } from "@/presentation/components/registry-ui/input";
import { Label } from "@/presentation/components/registry-ui/label";
import { Cloth } from "@/presentation/components/landing/cloth";
import { step } from "@/presentation/components/landing/enter";
import { useWebGL } from "@/presentation/components/landing/use-webgl";
import { KinaraMark } from "@/presentation/components/shared/kinara-mark";
import { cn } from "@/shared/utils/cn";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  loginSchema,
  type LoginFormValues,
} from "@/shared/validations/auth.validation";
import { FormError } from "@/presentation/components/ui/form-error";
import { googleSignInErrorMessage } from "@/presentation/components/auth/google-sign-in-message";

const field =
  "h-12 rounded-md border-steel/60 bg-paper px-4 text-base text-navy placeholder:text-steel hover:border-navy";

export default function LoginPage() {
  const webgl = useWebGL();
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [googleEnabled, setGoogleEnabled] = useState(false);

  useEffect(() => {
    // Tombol Google hanya tampil bila server mendaftarkan provider (AUTH_GOOGLE_ID/SECRET terisi).
    getProviders()
      .then((providers) => setGoogleEnabled(!!providers?.google))
      .catch(() => setGoogleEnabled(false));
    setError(googleSignInErrorMessage(new URLSearchParams(window.location.search).get("error")));
  }, []);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  const onSubmit = async (values: LoginFormValues) => {
    setError("");
    setIsLoading(true);

    try {
      const result = await signIn("credentials", {
        email: values.email,
        password: values.password,
        redirect: false,
      });

      if (result?.error) {
        if (
          result.error === "inactive_account" ||
          result.code === "inactive_account"
        ) {
          setError(
            "Akun Anda sedang tidak aktif. Silakan hubungi admin untuk aktivasi.",
          );
        } else {
          setError("Email atau password salah. Silakan coba lagi.");
        }
      } else {
        // `/` mengarahkan ke Aktivitas Saya atau Ringkasan sesuai peran.
        router.push("/");
        router.refresh();
      }
    } catch {
      setError("Terjadi kesalahan. Silakan coba lagi.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="landing grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
      {/* Tepi kiri sama dengan wadah 86rem di halaman depan, jadi logo tidak bergeser saat pindah halaman. */}
      <div className="flex flex-col px-5 sm:px-10 lg:pl-[max(2.5rem,calc((100vw-86rem)/2+2.5rem))]">
        <header className="enter-fade flex h-20 items-center">
          <Link
            href="/"
            className="flex items-center gap-2.5 text-2xl font-semibold tracking-[-0.03em] text-navy no-underline"
          >
            <KinaraMark className="h-8 w-8" />
            Kinara
          </Link>
        </header>

        <main className="mx-auto flex w-full max-w-[26rem] flex-1 flex-col justify-center py-10 lg:mx-0">
          {/* Judul dan isian naik bergiliran (CSS `.enter`), sehingga pindah dari halaman depan terasa bersambung. */}
          <h1 className="enter text-[clamp(2.25rem,3.4vw,3rem)] leading-[1.03]" style={step(0)}>
            Masuk ke Kinara
          </h1>

          <form onSubmit={handleSubmit(onSubmit)} className="mt-9 space-y-5" noValidate>
            <div className="enter" style={step(1)}>
              <Label htmlFor="email" className="mb-2 text-base text-navy">
                Email
              </Label>
              <Input
                id="email"
                type="email"
                {...register("email")}
                placeholder="nama@bps.go.id"
                autoComplete="email"
                aria-invalid={!!errors.email}
                className={cn(field, errors.email && "border-destructive")}
              />
              <FormError message={errors.email?.message} />
            </div>

            <div className="enter" style={step(2)}>
              <Label htmlFor="password" className="mb-2 text-base text-navy">
                Password
              </Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  {...register("password")}
                  autoComplete="current-password"
                  aria-invalid={!!errors.password}
                  className={cn(field, "pr-12", errors.password && "border-destructive")}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 flex w-12 cursor-pointer items-center justify-center rounded-md text-steel hover:text-navy"
                  aria-label={
                    showPassword ? "Sembunyikan password" : "Tampilkan password"
                  }
                >
                  {showPassword ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
                </button>
              </div>
              <FormError message={errors.password?.message} />
            </div>

            {error && (
              <div
                className="flex items-start gap-2.5 rounded-md border border-destructive/20 bg-feedback-danger-bg px-4 py-3"
                role="alert"
              >
                <AlertCircle className="mt-0.5 size-5 shrink-0 text-feedback-danger" />
                <p className="m-0 text-base text-navy">{error}</p>
              </div>
            )}

            <Button
              type="submit"
              disabled={isLoading}
              style={step(3)}
              className="enter h-12 w-full rounded-md bg-navy text-base font-semibold text-white hover:bg-steel"
            >
              {isLoading ? (
                <>
                  <Loader2 className="size-5 animate-spin" />
                  Memproses...
                </>
              ) : (
                "Masuk"
              )}
            </Button>
          </form>

          {googleEnabled && (
            <>
              <div className="my-5 flex items-center gap-4 text-sm text-steel before:h-px before:flex-1 before:bg-mist after:h-px after:flex-1 after:bg-mist">
                atau
              </div>
              <Button
                type="button"
                variant="outline"
                disabled={isLoading}
                className="h-12 w-full rounded-md border-steel/60 bg-transparent text-base font-semibold text-navy hover:bg-mist"
                onClick={() => {
                  setIsLoading(true);
                  // `/` mengarahkan ke halaman pertama sesuai peran, sama dengan login password.
                  void signIn("google", { redirectTo: "/" });
                }}
              >
                Masuk dengan Google
              </Button>
            </>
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
            <Cloth still="/landing/tenun-selesai.webp" ready={webgl} eager view="selesai" ground="#0a1c30" />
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
