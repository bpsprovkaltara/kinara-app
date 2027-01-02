'use client';

/**
 * Modul: Dialog isian kirim KIPAPP untuk satu aktivitas (spec #223).
 * Tanggung jawab: Tanda siap kirim, RK di SKP per triwulan, capaian, progres, dan capaian SKP.
 * Semuanya milik pegawai yang login; rekan pada RK yang sama punya isian sendiri.
 */

import { useRef, useState } from 'react';
import Link from 'next/link';
import { Loader2 } from 'lucide-react';
import type { PilihanRkSkp } from '@/application/services/kipapp/kipapp-kirim-service';
import { labelTriwulan, triwulanKey, type KipappDeliverySummary } from '@/core/services/kipapp-kirim';
import { Button } from '@/presentation/components/registry-ui/button';
import { ConfirmDialog } from '@/presentation/components/registry-ui/confirm-action-dialog';
import { Checkbox } from '@/presentation/components/registry-ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/presentation/components/registry-ui/dialog';
import { Input } from '@/presentation/components/registry-ui/input';
import { Label } from '@/presentation/components/registry-ui/label';
import { Textarea } from '@/presentation/components/registry-ui/textarea';
import { usePilihanRkSkp, useSimpanIsianKirim } from '@/presentation/hooks/use-kipapp-kirim';

export interface IsianKirimTarget {
  id: string;
  name: string;
  delivery: KipappDeliverySummary;
  /** Diisi bila dibuka dari tombol Kirim: sesudah tersimpan, kiriman langsung dimulai. */
  onKirim?: () => void;
}

type PilihanTriwulan = PilihanRkSkp['triwulan'][number];

/** Yang sudah dipilih, atau satu-satunya usulan. Lebih dari satu usulan: pegawai memilih sendiri. */
function pilihanAwal({ dipilihId, pilihan }: PilihanTriwulan): string {
  const usulan = pilihan.filter((rk) => rk.disarankan);
  return dipilihId ?? (usulan.length === 1 ? usulan[0].id : '');
}

function RkSkpSelect({
  item,
  nilai,
  onChange,
}: {
  item: PilihanTriwulan;
  nilai: string;
  onChange: (nilai: string) => void;
}) {
  const id = `rk-skp-${triwulanKey(item)}`;
  const label = `RK di SKP ${labelTriwulan(item)}`;
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {item.pilihan.length === 0 ? (
        <p className="text-sm text-content-secondary">
          Belum ada RK untuk triwulan ini. <Link href="/skp" className="text-content-brand underline">Sinkronkan SKP</Link>{' '}
          dulu.
        </p>
      ) : (
        <select
          id={id}
          className="h-9 w-full rounded-md border border-border bg-card px-2 text-ellipsis text-sm text-content-primary"
          value={nilai}
          onChange={(event) => onChange(event.target.value)}
        >
          <option value="">Belum dipilih</option>
          {item.pilihan.map((rk) => (
            <option key={rk.id} value={rk.id}>
              {rk.jenis === 'TAMBAHAN' ? 'Tambahan: ' : ''}
              {rk.nama}
              {rk.disarankan ? ' (disarankan)' : ''}
            </option>
          ))}
        </select>
      )}
      {!item.dipilihId && nilai && item.pilihan.find((rk) => rk.id === nilai)?.disarankan && (
        <p className="text-xs text-content-secondary">Usulan dari nama dan tim yang sama. Simpan untuk mengonfirmasi.</p>
      )}
    </div>
  );
}

function IsianKirimForm({
  target,
  onDirty,
  onCancel,
  onSaved,
}: {
  target: IsianKirimTarget;
  onDirty: () => void;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const [delivery, setDelivery] = useState(target.delivery);
  const saving = useRef(false);
  const rkSkp = usePilihanRkSkp(target.id);
  const simpan = useSimpanIsianKirim();
  const [form, setForm] = useState({
    siapKirim: delivery.siapKirim,
    capaian: delivery.isian.capaian ?? target.name,
    progres: String(delivery.isian.progres),
    masukCapaianSkp: delivery.isian.masukCapaianSkp,
    rk: {} as Record<string, string>,
  });
  const ubah = (perubahan: Partial<typeof form>) => {
    setForm((current) => ({ ...current, ...perubahan }));
    onDirty();
  };

  const nilaiRk = (item: PilihanTriwulan) => form.rk[triwulanKey(item)] ?? pilihanAwal(item);
  const progresAngka = Number(form.progres);
  const progresValid = form.progres !== '' && Number.isInteger(progresAngka) && progresAngka >= 0 && progresAngka <= 100;
  // Yang terkirim lewat DONE dari ketua belum punya tanda; tanpa tanda, kiriman ulang macet bila DONE dibatalkan.
  const tandaTerkunci = delivery.siapKirim && delivery.status !== null && delivery.status !== 'belum_dikirim';

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (saving.current) return;
    saving.current = true;
    const teks = form.capaian.trim();
    try {
      const updated = await simpan.mutateAsync({
        aktivitasId: target.id,
        // Capaian yang sama dengan judul disimpan kosong supaya ikut berubah bersama judulnya.
        isian: {
          capaian: teks && teks !== target.name.trim() ? teks : null,
          progres: progresAngka,
          masukCapaianSkp: form.masukCapaianSkp,
          ...(form.siapKirim !== delivery.siapKirim ? { siapKirim: form.siapKirim } : {}),
        },
        rk: (rkSkp.data?.triwulan ?? [])
          .filter((item) => nilaiRk(item) !== (item.dipilihId ?? ''))
          .map((item) => ({ tahun: item.tahun, triwulan: item.triwulan, rkSkpId: nilaiRk(item) || null })),
      });
      if (target.onKirim && !updated?.eligible) {
        if (updated) setDelivery(updated);
        return;
      }
      onSaved();
      target.onKirim?.();
    } catch {
      // Pesan gagal ditampilkan hook lewat toast; dialog tetap terbuka.
    } finally {
      saving.current = false;
    }
  }

  return (
    <form className="space-y-4" onSubmit={submit}>
      <label className="flex items-start gap-2.5 text-sm">
        <Checkbox
          className="mt-0.5"
          checked={form.siapKirim}
          disabled={tandaTerkunci}
          onCheckedChange={(checked) => ubah({ siapKirim: checked === true })}
        />
        <span>
          <span className="block font-medium text-content-primary">Siap kirim</span>
          <span className="block text-xs text-content-secondary">
            {tandaTerkunci
              ? 'Tanda ini tidak bisa dibatalkan karena aktivitas sudah pernah dikirim.'
              : 'Aktivitas ini boleh dikirim ke KIPAPP. Ini bukan penilaian ketua.'}
          </span>
        </span>
      </label>

      {rkSkp.isLoading && (
        <p role="status" className="flex items-center gap-2 text-sm">
          <Loader2 className="size-4 animate-spin" aria-hidden /> Memuat RK di SKP…
        </p>
      )}
      {rkSkp.error && <p className="text-sm text-content-secondary">{rkSkp.error.message}</p>}
      {rkSkp.data?.triwulan.map((item) => (
        <RkSkpSelect
          key={triwulanKey(item)}
          item={item}
          nilai={nilaiRk(item)}
          onChange={(nilai) => ubah({ rk: { ...form.rk, [triwulanKey(item)]: nilai } })}
        />
      ))}
      {rkSkp.data?.jenis === 'PASANGAN' && (
        <p className="text-xs text-content-secondary">
          Pilihan RK berlaku untuk semua aktivitas Anda pada RK tim yang sama.
        </p>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="isian-capaian">Capaian</Label>
        <Textarea
          id="isian-capaian"
          rows={3}
          maxLength={2000}
          value={form.capaian}
          onChange={(event) => ubah({ capaian: event.target.value })}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="isian-progres">Progres (%)</Label>
        <Input
          id="isian-progres"
          type="number"
          min={0}
          max={100}
          step={1}
          required
          className="w-28"
          value={form.progres}
          onChange={(event) => ubah({ progres: event.target.value })}
        />
      </div>
      <label className="flex items-center gap-2.5 text-sm">
        <Checkbox
          checked={form.masukCapaianSkp}
          onCheckedChange={(checked) => ubah({ masukCapaianSkp: checked === true })}
        />
        Masukkan ke capaian SKP
      </label>

      {target.onKirim && delivery.ineligibilityReason && (
        <p role="alert" className="text-sm text-feedback-danger">{delivery.ineligibilityReason}</p>
      )}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel} disabled={simpan.isPending}>
          Batal
        </Button>
        <Button type="submit" disabled={!progresValid || simpan.isPending || rkSkp.isLoading}>
          {simpan.isPending ? 'Menyimpan…' : target.onKirim ? 'Simpan dan kirim' : 'Simpan'}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function TaskKipappIsianDialog({
  target,
  onClose,
}: {
  target: IsianKirimTarget | null;
  onClose: () => void;
}) {
  const [isDirty, setIsDirty] = useState(false);
  const [askDiscard, setAskDiscard] = useState(false);
  const close = () => {
    setIsDirty(false);
    setAskDiscard(false);
    onClose();
  };
  const requestClose = () => (isDirty ? setAskDiscard(true) : close());

  return (
    <>
      <Dialog open={target !== null} onOpenChange={(open) => !open && requestClose()}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Isian kirim KIPAPP</DialogTitle>
            <DialogDescription>{target?.name}</DialogDescription>
          </DialogHeader>
          {target && (
            <IsianKirimForm
              key={target.id}
              target={target}
              onDirty={() => setIsDirty(true)}
              onCancel={requestClose}
              onSaved={close}
            />
          )}
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={askDiscard}
        onOpenChange={setAskDiscard}
        title="Buang perubahan?"
        description="Isian kirim yang belum disimpan akan hilang."
        confirmLabel="Buang"
        cancelLabel="Lanjut mengisi"
        showReason={false}
        onConfirm={close}
      />
    </>
  );
}
