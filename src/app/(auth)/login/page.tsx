"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Mail, Lock, Loader2, TrendingUp, Users2, CheckCircle2, AlertCircle } from "lucide-react";
import { Button } from "@/presentation/components/ui/button";
import { Input } from "@/presentation/components/ui/input";
import { Label } from "@/presentation/components/ui/label";
import { Checkbox } from "@/presentation/components/ui/checkbox";
import { cn } from "@/shared/utils/cn";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState(false);

  const validate = () => {
    const errors: Record<string, string> = {};
    if (!email || !email.includes("@")) {
      errors.email = "Masukkan alamat email yang valid";
    }
    if (!password || password.length < 6) {
      errors.password = "Password minimal 6 karakter";
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!validate()) return;

    setIsLoading(true);

    try {
      const result = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });

      console.log("Login Result:", result);

      if (result?.error) {
        if (result.error === "inactive_account" || result.code === "inactive_account") {
          setError("Akun Anda sedang tidak aktif. Silakan hubungi admin untuk aktivasi.");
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
      {/* Left Panel -- Branding */}
      <div className="hidden lg:flex lg:w-[55%] xl:w-[50%] bg-navy-950 relative overflow-hidden flex-col justify-between p-12 xl:p-16">
        {/* Decorative orbs */}
        <div
          className="absolute -top-32 -right-32 w-[400px] h-[400px] rounded-full bg-amber-600/10 blur-[120px] pointer-events-none"
          aria-hidden="true"
        />
        <div
          className="absolute -bottom-48 -left-24 w-[300px] h-[300px] rounded-full bg-navy-600/30 blur-[100px] pointer-events-none"
          aria-hidden="true"
        />

        {/* Grid pattern */}
        <div
          className="absolute inset-0"
          style={{
            backgroundImage:
              "linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px)",
            backgroundSize: "48px 48px",
          }}
          aria-hidden="true"
        />

        {/* Top: Logo */}
        <div className="relative z-10">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-lg bg-amber-600 flex items-center justify-center">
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
            <span className="text-white font-bold text-xl tracking-tight">
              Kinara
            </span>
          </div>
          <p className="text-navy-400 text-sm mt-1">
            Capaian Kinerja Pegawai
          </p>
        </div>

        {/* Center: Value proposition */}
        <div className="relative z-10 flex-1 flex flex-col justify-center max-w-lg">
          <h1 className="text-white text-3xl xl:text-4xl font-bold leading-tight mb-4">
            Kelola kinerja
            <br />
            <span className="text-amber-400">lebih terukur</span> dan
            <br />
            transparan.
          </h1>
          <p className="text-navy-300 text-base leading-relaxed mb-10">
            Pantau capaian IKI JPT, kelola proyek tim, dan lacak progress kinerja
            pegawai dalam satu platform terintegrasi.
          </p>

          {/* Feature highlights */}
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-amber-500/15 flex items-center justify-center shrink-0 mt-0.5">
                <TrendingUp className="h-4 w-4 text-amber-400" />
              </div>
              <div>
                <p className="text-white text-sm font-medium">
                  Pantau capaian IKI JPT secara real-time
                </p>
                <p className="text-navy-400 text-xs mt-0.5">
                  Dari level organisasi hingga individu pegawai
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-amber-500/15 flex items-center justify-center shrink-0 mt-0.5">
                <Users2 className="h-4 w-4 text-amber-400" />
              </div>
              <div>
                <p className="text-white text-sm font-medium">
                  Kelola tim dan proyek terpadu
                </p>
                <p className="text-navy-400 text-xs mt-0.5">
                  Koordinasi rencana kinerja ketua dan anggota
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-amber-500/15 flex items-center justify-center shrink-0 mt-0.5">
                <CheckCircle2 className="h-4 w-4 text-amber-400" />
              </div>
              <div>
                <p className="text-white text-sm font-medium">
                  Lacak task hingga selesai
                </p>
                <p className="text-navy-400 text-xs mt-0.5">
                  Breakdown IKI menjadi task yang terukur
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom: Footer */}
        <div className="relative z-10">
          <p className="text-navy-600 text-xs">
            &copy; 2026 Badan Pusat Statistik. Sistem Manajemen Kinerja
            Internal.
          </p>
        </div>
      </div>

      {/* Right Panel -- Login Form */}
      <div className="flex-1 flex items-center justify-center px-6 py-12 lg:px-12">
        <div className="w-full max-w-[400px]">
          {/* Mobile logo */}
          <div className="lg:hidden mb-10">
            <div className="flex items-center gap-3 mb-1">
              <div className="w-9 h-9 rounded-lg bg-amber-600 flex items-center justify-center">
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
              <span className="text-navy-900 font-bold text-lg tracking-tight">
                Kinara
              </span>
            </div>
            <p className="text-navy-500 text-sm">Capaian Kinerja Pegawai</p>
          </div>

          {/* Welcome text */}
          <div className="mb-8">
            <h2 className="text-2xl font-bold text-navy-900">
              Selamat datang
            </h2>
            <p className="text-navy-500 text-sm mt-1.5">
              Masuk ke akun Anda untuk melanjutkan
            </p>
          </div>

          {/* Login form */}
          <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            {/* Email */}
            <div>
              <Label htmlFor="email" className="text-navy-700 mb-1.5">
                Email
              </Label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-[18px] w-[18px] text-navy-400 pointer-events-none" />
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setFieldErrors((prev) => ({ ...prev, email: "" }));
                  }}
                  placeholder="nama@bps.go.id"
                  autoComplete="email"
                  className={cn(
                    "pl-11 py-3 h-auto rounded-xl border-warm-200 bg-white hover:border-navy-200 transition-colors",
                    fieldErrors.email && "border-red-400 focus-visible:ring-red-400"
                  )}
                />
              </div>
              {fieldErrors.email && (
                <p className="text-xs text-red-500 mt-1" role="alert">
                  {fieldErrors.email}
                </p>
              )}
            </div>

            {/* Password */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <Label htmlFor="password" className="text-navy-700">
                  Password
                </Label>
                <a
                  href="#"
                  className="text-xs text-amber-700 hover:text-amber-800 font-medium transition-colors"
                >
                  Lupa password?
                </a>
              </div>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-[18px] w-[18px] text-navy-400 pointer-events-none" />
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setFieldErrors((prev) => ({ ...prev, password: "" }));
                  }}
                  placeholder="Masukkan password"
                  autoComplete="current-password"
                  className={cn(
                    "pl-11 pr-11 py-3 h-auto rounded-xl border-warm-200 bg-white hover:border-navy-200 transition-colors",
                    fieldErrors.password && "border-red-400 focus-visible:ring-red-400"
                  )}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-navy-400 hover:text-navy-600 p-1"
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
              {fieldErrors.password && (
                <p className="text-xs text-red-500 mt-1" role="alert">
                  {fieldErrors.password}
                </p>
              )}
            </div>

            {/* Remember me */}
            <div className="flex items-center gap-2">
              <Checkbox id="remember" />
              <Label
                htmlFor="remember"
                className="text-sm text-navy-600 font-normal cursor-pointer"
              >
                Ingat saya di perangkat ini
              </Label>
            </div>

            {/* Error message */}
            {error && (
              <div
                className="px-4 py-3 rounded-xl bg-red-50 border border-red-100"
                role="alert"
              >
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="h-[18px] w-[18px] text-red-500 shrink-0 mt-0.5" />
                  <p className="text-sm text-red-700">{error}</p>
                </div>
              </div>
            )}

            {/* Submit */}
            <Button
              type="submit"
              disabled={isLoading}
              className="w-full py-3 h-auto rounded-xl bg-navy-800 hover:bg-navy-700 text-white text-sm font-semibold"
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

          {/* Footer */}
          <p className="text-center text-xs text-navy-400 mt-8">
            Dengan masuk, Anda menyetujui{" "}
            <a
              href="#"
              className="text-navy-600 hover:text-navy-800 underline underline-offset-2"
            >
              Ketentuan Penggunaan
            </a>{" "}
            dan{" "}
            <a
              href="#"
              className="text-navy-600 hover:text-navy-800 underline underline-offset-2"
            >
              Kebijakan Privasi
            </a>
            .
          </p>

          {/* Mobile footer */}
          <p className="lg:hidden text-center text-xs text-navy-400 mt-6">
            &copy; 2026 Badan Pusat Statistik
          </p>
        </div>
      </div>
    </div>
  );
}
