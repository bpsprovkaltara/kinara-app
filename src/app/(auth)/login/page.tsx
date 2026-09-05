"use client";

/**
 * Modul: Halaman auth: login
 * Tanggung jawab: Halaman publik login — panel kiri merek, panel kanan form tanpa card.
 * Catatan: Tidak ada perubahan pada logika auth (signIn, NextAuth, Zod).
 */

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Mail, Lock, Loader2, AlertCircle } from "lucide-react";
import { Button } from "@/presentation/components/ui/button";
import { Input } from "@/presentation/components/ui/input";
import { Label } from "@/presentation/components/ui/label";
import { cn } from "@/shared/utils/cn";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  loginSchema,
  type LoginFormValues,
} from "@/shared/validations/auth.validation";
import { FormError } from "@/presentation/components/ui/form-error";

export default function LoginPage() {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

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
        router.push("/dashboard");
        router.refresh();
      }
    } catch {
      setError("Terjadi kesalahan. Silakan coba lagi.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-warm-50">
      {/* Panel kiri — branding Kinara dengan latar navy-950 */}
      <div className="hidden lg:flex lg:w-[55%] xl:w-[50%] bg-navy-950 relative overflow-hidden flex-col justify-between p-12 xl:p-16">
        {/* Aurora blobs: gradien radial berlapis untuk efek ambient yang halus */}
        {/* Blob 1: amber di kanan atas */}
        <div
          className="absolute -top-32 -right-32 w-[480px] h-[480px] rounded-full pointer-events-none animate-aurora"
          style={{
            background:
              "radial-gradient(circle, rgba(217,119,6,0.12) 0%, transparent 70%)",
            filter: "blur(100px)",
            animationDelay: "0s",
          }}
          aria-hidden="true"
        />
        {/* Blob 2: navy-600 di kiri bawah */}
        <div
          className="absolute -bottom-48 -left-24 w-[380px] h-[380px] rounded-full pointer-events-none animate-aurora"
          style={{
            background:
              "radial-gradient(circle, rgba(72,101,129,0.25) 0%, transparent 70%)",
            filter: "blur(120px)",
            animationDelay: "-7s",
          }}
          aria-hidden="true"
        />
        {/* Blob 3: amber di tengah-bawah untuk kedalaman tambahan */}
        <div
          className="absolute bottom-1/4 right-1/4 w-[280px] h-[280px] rounded-full pointer-events-none animate-aurora"
          style={{
            background:
              "radial-gradient(circle, rgba(217,119,6,0.07) 0%, transparent 70%)",
            filter: "blur(100px)",
            animationDelay: "-14s",
          }}
          aria-hidden="true"
        />

        {/* Pola grid di atas aurora: lebih jelas, drift halus, memudar di tepi */}
        <div
          className="absolute inset-0 animate-grid-pan"
          style={{
            backgroundImage:
              "linear-gradient(rgba(255,255,255,0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.08) 1px, transparent 1px)",
            backgroundSize: "56px 56px",
            maskImage:
              "radial-gradient(ellipse 90% 80% at 50% 35%, black 35%, transparent 92%)",
            WebkitMaskImage:
              "radial-gradient(ellipse 90% 80% at 50% 35%, black 35%, transparent 92%)",
          }}
          aria-hidden="true"
        />

        {/* Sheen diagonal yang menyapu grid untuk efek shimmer elegan */}
        <div
          className="absolute inset-0 pointer-events-none animate-grid-sweep"
          style={{
            background:
              "linear-gradient(115deg, transparent 35%, rgba(255,255,255,0.07) 50%, transparent 65%)",
            backgroundSize: "200% 200%",
          }}
          aria-hidden="true"
        />

        {/* Atas: Logo + wordmark */}
        <div
          className="relative z-10 animate-fade-up"
          style={{ animationDelay: "0ms" }}
        >
          <div className="flex items-center gap-3 mb-2">
            {/* Kotak logo amber dengan cincin halus untuk kedalaman */}
            <div className="w-10 h-10 rounded-lg bg-amber-600 flex items-center justify-center ring-1 ring-amber-400/20 shadow-lg shadow-amber-600/20">
              <svg
                width="22"
                height="22"
                viewBox="0 0 20 20"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M3 4h14M3 8h10M3 12h14M3 16h8"
                  stroke="white"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
            </div>
            {/* Wordmark serif dengan tracking sedikit lebih lebar */}
            <span className="text-white font-bold text-2xl tracking-wide font-serif">
              Kinara
            </span>
          </div>
          <p className="text-navy-400 text-base mt-1">
            Kinerja Terencana Kaltara
          </p>
        </div>

        {/* Tengah: Value proposition */}
        <div className="relative z-10 flex-1 flex flex-col justify-center max-w-lg">
          {/* Heading utama: serif, leading rapat */}
          <h1
            className="text-white text-4xl xl:text-5xl font-semibold leading-[1.15] mb-4 font-serif animate-fade-up"
            style={{ animationDelay: "80ms" }}
          >
            Kelola kinerja
            <br />
            {/* Aksen amber via gradient teks untuk kesan premium */}
            <span className="bg-gradient-to-r from-amber-300 to-amber-500 bg-clip-text text-transparent">
              lebih terukur
            </span>{" "}
            dan
            <br />
            transparan.
          </h1>
          <p
            className="text-navy-300 text-lg leading-relaxed mb-10 animate-fade-up"
            style={{ animationDelay: "160ms" }}
          >
            Pantau capaian IKI JPT, kelola proyek tim, dan lacak progress
            kinerja pegawai dalam satu platform terintegrasi.
          </p>

          {/* Daftar fitur unggulan dengan efek hover ringan */}
        </div>

        {/* Bawah: Copyright */}
        <div className="relative z-10">
          <p className="text-navy-600 text-xs">
            &copy; 2026 Badan Pusat Statistik. Sistem Manajemen Kinerja
            Internal.
          </p>
        </div>
      </div>

      {/* Panel kanan — permukaan kerja, form tanpa card */}
      <div className="relative flex min-h-screen flex-1 flex-col bg-warm-50">
        <div className="flex flex-1 items-start justify-center px-6 pt-14 pb-10 lg:items-center lg:px-16 lg:py-12">
          <div className="w-full max-w-[360px]">
            {/* Wordmark mobile: panel kiri tersembunyi di bawah lg */}
            <div className="mb-8 lg:hidden">
              <div className="mb-1 flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-600 ring-1 ring-amber-400/20">
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 20 20"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M3 4h14M3 8h10M3 12h14M3 16h8"
                      stroke="white"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                  </svg>
                </div>
                <span className="font-serif text-lg font-bold tracking-wide text-navy-900">
                  Kinara
                </span>
              </div>
              <p className="text-sm text-navy-600">Kinerja Terencana Kaltara</p>
            </div>

            <div
              className="mb-8 animate-fade-up"
              style={{ animationDelay: "0ms" }}
            >
              {/* h1 hanya di mobile; desktop memakai h1 panel kiri */}
              <h1 className="font-serif text-[2rem] font-semibold leading-tight tracking-tight text-navy-900 lg:hidden">
                Masuk
              </h1>
              <h2 className="hidden font-serif text-[2rem] font-semibold leading-tight tracking-tight text-navy-900 lg:block">
                Masuk
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-navy-600">
                Gunakan akun BPS untuk membuka Kinara.
              </p>
            </div>

            <form
              onSubmit={handleSubmit(onSubmit)}
              className="animate-fade-up space-y-5"
              style={{ animationDelay: "80ms" }}
              noValidate
            >
              <div>
                <Label htmlFor="email" className="mb-1.5 block text-navy-700">
                  Email
                </Label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-navy-600" />
                  <Input
                    id="email"
                    type="email"
                    {...register("email")}
                    placeholder="nama@bps.go.id"
                    autoComplete="email"
                    aria-invalid={!!errors.email}
                    aria-describedby={
                      errors.email ? "email-error" : undefined
                    }
                    className={cn(
                      "h-11 rounded-xl border-warm-200 bg-white py-3 pl-11 shadow-none placeholder:text-navy-500 hover:border-navy-200",
                      errors.email &&
                        "border-red-400 focus-visible:ring-red-400",
                    )}
                  />
                </div>
                <span id="email-error">
                  <FormError
                    message={errors.email?.message}
                    className="text-xs"
                  />
                </span>
              </div>

              <div>
                <Label htmlFor="password" className="mb-1.5 block text-navy-700">
                  Password
                </Label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-navy-600" />
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    {...register("password")}
                    placeholder="Masukkan password"
                    autoComplete="current-password"
                    aria-invalid={!!errors.password}
                    aria-describedby={
                      errors.password ? "password-error" : undefined
                    }
                    className={cn(
                      "h-11 rounded-xl border-warm-200 bg-white py-3 pl-11 pr-12 shadow-none placeholder:text-navy-500 hover:border-navy-200",
                      errors.password &&
                        "border-red-400 focus-visible:ring-red-400",
                    )}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-0.5 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center text-navy-600 hover:text-navy-800"
                    aria-label={
                      showPassword
                        ? "Sembunyikan password"
                        : "Tampilkan password"
                    }
                    aria-pressed={showPassword}
                  >
                    {showPassword ? (
                      <EyeOff className="h-[18px] w-[18px]" />
                    ) : (
                      <Eye className="h-[18px] w-[18px]" />
                    )}
                  </button>
                </div>
                <span id="password-error">
                  <FormError
                    message={errors.password?.message}
                    className="text-xs"
                  />
                </span>
              </div>

              {error && (
                <div
                  className="rounded-xl border border-red-100 bg-red-50 px-4 py-3"
                  role="alert"
                >
                  <div className="flex items-start gap-2.5">
                    <AlertCircle className="mt-0.5 h-[18px] w-[18px] shrink-0 text-red-500" />
                    <p className="text-sm text-red-700">{error}</p>
                  </div>
                </div>
              )}

              <Button
                type="submit"
                disabled={isLoading}
                aria-busy={isLoading}
                className="h-11 w-full rounded-xl bg-navy-800 text-sm font-semibold text-white hover:bg-navy-700"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="h-[18px] w-[18px] animate-spin" />
                    Memproses...
                  </>
                ) : (
                  "Masuk"
                )}
              </Button>
            </form>
          </div>
        </div>
        <p className="px-6 pb-8 text-center text-xs text-navy-600 lg:hidden">
          &copy; 2026 Badan Pusat Statistik
        </p>
      </div>
    </div>
  );
}
