"use client";

/**
 * Modul: Komponen: kotak-masuk-connect-card.tsx
 * Tanggung jawab: Form menghubungkan kotak surat kantor (alamat + kata sandi) ke Kotak Masuk.
 *   Kata sandi diverifikasi ke server surel dan disimpan terenkripsi; tidak pernah ditampilkan lagi.
 */

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2, Lock, Mail } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/presentation/components/registry-ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/presentation/components/registry-ui/card";
import { Input } from "@/presentation/components/registry-ui/input";
import { Label } from "@/presentation/components/registry-ui/label";
import { useConnectKotakMasuk } from "@/presentation/hooks/use-kotak-masuk";
import { ApiError } from "@/shared/lib/api-client";

const FormSchema = z.object({
  username: z.string().trim().email("Alamat surel tidak valid"),
  password: z.string().min(1, "Kata sandi wajib diisi"),
});

type FormValues = z.infer<typeof FormSchema>;

interface KotakMasukConnectCardProps {
  allowedDomain: string | null;
  /** Alamat koneksi lama yang perlu kata sandi baru (status ERROR). */
  reconnectUsername?: string | null;
}

/** Komponen: KotakMasukConnectCard. */
export function KotakMasukConnectCard({ allowedDomain, reconnectUsername }: KotakMasukConnectCardProps) {
  const connect = useConnectKotakMasuk();
  const form = useForm<FormValues>({
    resolver: zodResolver(FormSchema),
    defaultValues: { username: reconnectUsername ?? "", password: "" },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      await connect.mutateAsync(values);
      toast.success("Kotak surat terhubung.");
    } catch (error) {
      const message = error instanceof ApiError ? error.message : "Kotak surat gagal dihubungkan. Coba lagi.";
      form.setValue("password", "");
      form.setError("password", { message });
    }
  });

  return (
    <Card className="mx-auto max-w-lg">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Mail className="h-5 w-5 text-content-brand" aria-hidden="true" />
          {reconnectUsername ? "Hubungkan ulang kotak surat" : "Hubungkan kotak surat kantor"}
        </CardTitle>
        <CardDescription>
          {reconnectUsername
            ? "Server surel menolak kata sandi yang tersimpan. Masukkan kata sandi terbaru Anda."
            : "Surel kantor akan tampil di Kinara untuk dibaca. Membalas tetap lewat webmail."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="kotak-masuk-username">Alamat surel</Label>
            <Input
              id="kotak-masuk-username"
              type="email"
              autoComplete="username"
              placeholder={allowedDomain ? `nama@${allowedDomain}` : "nama@kantor.go.id"}
              aria-invalid={Boolean(form.formState.errors.username)}
              {...form.register("username")}
            />
            {form.formState.errors.username && (
              <p className="text-xs text-destructive">{form.formState.errors.username.message}</p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="kotak-masuk-password">Kata sandi surel</Label>
            <Input
              id="kotak-masuk-password"
              type="password"
              autoComplete="current-password"
              aria-invalid={Boolean(form.formState.errors.password)}
              {...form.register("password")}
            />
            {form.formState.errors.password && (
              <p role="alert" className="text-xs text-destructive">{form.formState.errors.password.message}</p>
            )}
          </div>
          <p className="flex items-start gap-2 text-xs text-content-secondary">
            <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Kata sandi disimpan terenkripsi dan hanya dipakai untuk membaca kotak masuk Anda. Isi surel tidak disimpan di Kinara.
          </p>
          <Button type="submit" disabled={connect.isPending} className="w-full">
            {connect.isPending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            Hubungkan
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
