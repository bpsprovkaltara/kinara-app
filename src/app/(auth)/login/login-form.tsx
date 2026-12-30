"use client";

/**
 * Modul: Formulir masuk email & kata sandi lokal (dan Google langsung saat SSO mati).
 * Tanggung jawab: Menangani login kredensial dan meneruskan `next` yang sudah divalidasi server.
 */

import { useEffect, useState } from "react";
import { getProviders, signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { AlertCircle, Eye, EyeOff, Loader2 } from "lucide-react";
import { Button } from "@/presentation/components/registry-ui/button";
import { step } from "@/presentation/components/landing/enter";
import { Input } from "@/presentation/components/registry-ui/input";
import { Label } from "@/presentation/components/registry-ui/label";
import { cn } from "@/shared/utils/cn";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  loginSchema,
  type LoginFormValues,
} from "@/shared/validations/auth.validation";
import { FormError } from "@/presentation/components/ui/form-error";

const field =
  "h-12 rounded-md border-steel/60 bg-paper px-4 text-base text-navy placeholder:text-steel hover:border-navy";

export function LoginForm({
  next,
  notice,
  ssoEnabled,
}: {
  next: string | null;
  notice?: string;
  ssoEnabled: boolean;
}) {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState(notice ?? "");
  const [isLoading, setIsLoading] = useState(false);
  const [googleEnabled, setGoogleEnabled] = useState(false);

  useEffect(() => {
    if (ssoEnabled) return;
    let active = true;
    // Tombol Google hanya tampil bila SSO mati dan server mendaftarkan provider (AUTH_GOOGLE_ID/SECRET terisi).
    getProviders()
      .then((providers) => {
        if (active) setGoogleEnabled(!!providers?.google);
      })
      .catch(() => {
        if (active) setGoogleEnabled(false);
      });
    return () => {
      active = false;
    };
  }, [ssoEnabled]);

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
        // Tanpa `next`, `/` mengarahkan ke Aktivitas Saya atau Ringkasan sesuai peran.
        router.push(next ?? "/");
        router.refresh();
      }
    } catch {
      setError("Terjadi kesalahan. Silakan coba lagi.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      {/* Judul dan isian naik bergiliran (CSS `.enter`), juga saat dibuka dari "Akses admin darurat". */}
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

      {!ssoEnabled && googleEnabled && (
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
              void signIn("google", { redirectTo: next ?? "/" });
            }}
          >
            Masuk dengan Google
          </Button>
        </>
      )}
    </>
  );
}
