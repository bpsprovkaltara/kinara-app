"use client";

/**
 * Modul: Halaman auth: login
 * Tanggung jawab: Halaman publik (login) dengan UI yang diperhalus.
 * Catatan: Tidak ada perubahan pada logika auth (signIn, NextAuth, Zod).
 */

import { useEffect, useState } from "react";
import { getProviders, signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import {
  Eye,
  EyeOff,
  Mail,
  Lock,
  Loader2,
  TrendingUp,
  Users2,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { Button } from "@/presentation/components/registry-ui/button";
import { Input } from "@/presentation/components/registry-ui/input";
import { Label } from "@/presentation/components/registry-ui/label";
import { Checkbox } from "@/presentation/components/registry-ui/checkbox";
import { cn } from "@/shared/utils/cn";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  loginSchema,
  type LoginFormValues,
} from "@/shared/validations/auth.validation";
import { FormError } from "@/presentation/components/ui/form-error";
import { googleSignInErrorMessage } from "@/presentation/components/auth/google-sign-in-message";

export default function LoginPage() {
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
    <div className="flex min-h-screen bg-background">
      {/* Panel kiri — branding Kinara dengan latar bg-sidebar */}
      <div className="hidden lg:flex lg:w-[55%] xl:w-[50%] bg-sidebar relative overflow-hidden flex-col justify-between p-12 xl:p-16">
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
        {/* Blob 2: biru navy di kiri bawah di kiri bawah */}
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
            <div className="w-10 h-10 rounded-lg bg-brand-accent flex items-center justify-center ring-1 ring-brand-accent/20 shadow-lg shadow-brand-accent/20">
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
          <p className="text-sidebar-muted text-base mt-1">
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
            {/* Aksen amber dengan warna merek */}
            <span className="text-brand-accent">
              lebih terukur
            </span>{" "}
            dan
            <br />
            transparan.
          </h1>
          <p
            className="text-sidebar-foreground/80 text-lg leading-relaxed mb-10 animate-fade-up"
            style={{ animationDelay: "160ms" }}
          >
            Pantau capaian IKI JPT, kelola proyek tim, dan lacak progress
            kinerja pegawai dalam satu platform terintegrasi.
          </p>

          {/* Daftar fitur unggulan dengan efek hover ringan */}
        </div>

        {/* Bawah: Copyright */}
        <div className="relative z-10">
          <p className="text-sidebar-muted text-xs">
            &copy; 2026 Badan Pusat Statistik. Sistem Manajemen Kinerja
            Internal.
          </p>
        </div>
      </div>

      {/* Panel kanan — form login */}
      <div className="flex-1 flex items-center justify-center px-6 py-12 lg:px-12">
        {/* Glass card: latar putih semi-transparan dengan blur dan border tipis */}
        <div className="w-full max-w-[400px] bg-card/70 backdrop-blur-sm border border-border/70 shadow-xl rounded-2xl p-8">
          {/* Logo mobile (hanya tampil di layar kecil) */}
          <div className="lg:hidden mb-10">
            <div className="flex items-center gap-3 mb-1">
              <div className="w-9 h-9 rounded-lg bg-brand-accent flex items-center justify-center ring-1 ring-brand-accent/20">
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
              <span className="text-content-primary font-bold text-lg tracking-wide font-serif">
                Kinara
              </span>
            </div>
            <p className="text-content-secondary text-sm">Kinerja Terencana Kaltara</p>
          </div>

          {/* Heading sambutan: serif, ukuran lebih besar */}
          <div
            className="mb-8 animate-fade-up"
            style={{ animationDelay: "0ms" }}
          >
            <h2 className="text-3xl font-semibold text-content-primary tracking-tight font-serif">
              Selamat datang
            </h2>
          </div>

          {/* Formulir login */}
          <form
            onSubmit={handleSubmit(onSubmit)}
            className="space-y-5 animate-fade-up"
            style={{ animationDelay: "80ms" }}
            noValidate
          >
            {/* Email */}
            <div>
              <Label htmlFor="email" className="text-content-primary mb-1.5">
                Email
              </Label>
              {/* Wrapper fokus: ring amber halus saat input aktif */}
              <div className="relative focus-within:ring-2 focus-within:ring-ring/30 rounded-xl transition-all duration-200">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-[18px] w-[18px] text-content-secondary pointer-events-none" />
                <Input
                  id="email"
                  type="email"
                  {...register("email")}
                  placeholder="nama@bps.go.id"
                  autoComplete="email"
                  className={cn(
                    "pl-11 py-3 h-auto rounded-xl border-input bg-card hover:border-border-strong transition-colors",
                    errors.email && "border-destructive focus-visible:ring-destructive",
                  )}
                />
              </div>
              <FormError message={errors.email?.message} />
            </div>

            {/* Password */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <Label htmlFor="password" className="text-content-primary">
                  Password
                </Label>
                <a
                  href="#"
                  className="text-xs text-content-accent hover:underline font-medium transition-colors"
                >
                  Lupa password?
                </a>
              </div>
              {/* Wrapper fokus: ring amber halus saat input aktif */}
              <div className="relative focus-within:ring-2 focus-within:ring-ring/30 rounded-xl transition-all duration-200">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-[18px] w-[18px] text-content-secondary pointer-events-none" />
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  {...register("password")}
                  placeholder="Masukkan password"
                  autoComplete="current-password"
                  className={cn(
                    "pl-11 pr-11 py-3 h-auto rounded-xl border-input bg-card hover:border-border-strong transition-colors",
                    errors.password &&
                      "border-destructive focus-visible:ring-destructive",
                  )}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-content-secondary hover:text-content-primary p-1"
                  aria-label={
                    showPassword ? "Sembunyikan password" : "Tampilkan password"
                  }
                >
                  {showPassword ? (
                    <EyeOff className="h-[18px] w-[18px]" />
                  ) : (
                    <Eye className="h-[18px] w-[18px]" />
                  )}
                </button>
              </div>
              <FormError message={errors.password?.message} />
            </div>

            {/* Ingat saya */}
            <div className="flex items-center gap-2">
              <Checkbox id="remember" />
              <Label
                htmlFor="remember"
                className="text-sm text-content-secondary font-normal cursor-pointer"
              >
                Ingat saya di perangkat ini
              </Label>
            </div>

            {/* Pesan error autentikasi */}
            {error && (
              <div
                className="px-4 py-3 rounded-xl bg-feedback-danger-bg border border-destructive/20"
                role="alert"
              >
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="h-[18px] w-[18px] text-feedback-danger shrink-0 mt-0.5" />
                  <p className="text-sm text-content-primary">{error}</p>
                </div>
              </div>
            )}

            {/* Tombol submit dengan efek angkat saat hover */}
            <Button
              type="submit"
              disabled={isLoading}
              className="w-full py-3 h-auto rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-sm font-semibold transition-all hover:-translate-y-0.5 hover:shadow-lg"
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

          {googleEnabled && (
            <div className="mt-5 space-y-3">
              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t border-border" />
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-background px-2 text-content-secondary">atau</span>
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                disabled={isLoading}
                className="w-full py-3 h-auto rounded-xl text-sm font-semibold"
                onClick={() => {
                  setIsLoading(true);
                  void signIn("google", { redirectTo: "/dashboard" });
                }}
              >
                Masuk dengan Google
              </Button>
            </div>
          )}

          {/* Footer ketentuan */}
          <p className="text-center text-xs text-content-secondary mt-8">
            Dengan masuk, Anda menyetujui{" "}
            <a
              href="#"
              className="text-content-secondary hover:text-content-primary underline underline-offset-2"
            >
              Ketentuan Penggunaan
            </a>{" "}
            dan{" "}
            <a
              href="#"
              className="text-content-secondary hover:text-content-primary underline underline-offset-2"
            >
              Kebijakan Privasi
            </a>
            .
          </p>

          {/* Footer mobile */}
          <p className="lg:hidden text-center text-xs text-content-secondary mt-6">
            &copy; 2026 Badan Pusat Statistik
          </p>
        </div>
      </div>
    </div>
  );
}
