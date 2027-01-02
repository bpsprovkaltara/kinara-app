'use client';

/**
 * Modul: Dialog Kirim Pelaksanaan ke KIPAPP, untuk satu atau banyak aktivitas (spec #223).
 * Tanggung jawab: Satu layar peringatan sebelum kirim, progres, dan ringkasan hasil.
 */

import { CheckCircle2, CircleHelp, Loader2, XCircle } from 'lucide-react';
import { KipappConnectionDetail } from '@/presentation/components/kipapp/kipapp-connection-card';
import { KipappIdentityGuardGate } from '@/presentation/components/kipapp/kipapp-identity-guard-gate';
import { Button } from '@/presentation/components/registry-ui/button';
import { Checkbox } from '@/presentation/components/registry-ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/presentation/components/registry-ui/dialog';
import { Progress } from '@/presentation/components/registry-ui/progress';
import {
  KIRIM_BARU,
  peringatanPilihan,
  type HasilKirim,
  type ItemKirim,
  type PilihanKirim,
} from '@/presentation/hooks/kipapp-kirim-flow';
import type { KipappKirimState, TahapKirim } from '@/presentation/hooks/use-kipapp-kirim';
import { labelTriwulan } from '@/core/services/kipapp-kirim';

const JUDUL: Record<TahapKirim['nama'], string> = {
  tutup: '',
  memeriksa: 'Memeriksa KIPAPP',
  gagal: 'Tidak dapat mengirim',
  tinjau: 'Periksa sebelum mengirim',
  berjalan: 'Mengirim ke KIPAPP',
  selesai: 'Hasil pengiriman',
};

const KETERANGAN: Record<TahapKirim['nama'], string> = {
  tutup: '',
  memeriksa: 'Kinara membaca daftar Pelaksanaan Anda di KIPAPP. Belum ada yang dikirim.',
  gagal: 'Tidak ada yang dikirim.',
  tinjau: 'Belum ada yang dikirim. Hilangkan centang pada yang tidak jadi dikirim.',
  berjalan: 'Biarkan halaman ini terbuka sampai selesai.',
  selesai: 'Yang berhasil tersimpan di KIPAPP, tetapi belum dikirim untuk dinilai.',
};

const IKON_HASIL: Record<HasilKirim['status'], React.ReactNode> = {
  berhasil: <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-feedback-success" aria-label="Berhasil" />,
  gagal: <XCircle className="mt-0.5 size-4 shrink-0 text-feedback-danger" aria-label="Gagal" />,
  perlu_dicek: <CircleHelp className="mt-0.5 size-4 shrink-0 text-feedback-warning" aria-label="Perlu dicek" />,
};

function PilihKandidat({
  item,
  nilai,
  onChange,
}: {
  item: ItemKirim;
  nilai: boolean | string;
  onChange: (nilai: boolean | string) => void;
}) {
  const peringatan = peringatanPilihan(item, nilai);
  return (
    <>
      <label className="block space-y-1">
        <span className="text-xs text-content-secondary">
          Kiriman terakhir belum pasti tersimpan. Pilih Pelaksanaan yang benar di KIPAPP, atau kirim sebagai data baru
          bila memang belum ada.
        </span>
        <select
          className="h-9 w-full rounded-md border border-border bg-card px-2 text-sm text-content-primary"
          aria-label={`Pelaksanaan untuk ${item.nama}`}
          value={typeof nilai === 'string' ? nilai : ''}
          onChange={(event) => onChange(event.target.value || false)}
        >
          <option value="">Lewati dulu</option>
          {item.kandidat?.map((row) => (
            <option key={row.id} value={row.id}>
              {row.tanggal} · {row.kegiatan}
            </option>
          ))}
          <option value={KIRIM_BARU}>Belum ada, kirim sebagai data baru</option>
        </select>
      </label>
      <p role="status" className="text-xs text-content-accent empty:hidden">
        {peringatan}
      </p>
    </>
  );
}

function Tinjauan({
  tahap,
  onUbah,
}: {
  tahap: Extract<TahapKirim, { nama: 'tinjau' }>;
  onUbah: (key: string, nilai: boolean | string) => void;
}) {
  const { kirim, hapus, tertahan } = tahap.tinjauan;
  return (
    <div className="space-y-5 text-sm">
      {kirim.length > 0 && (
        <section className="space-y-2">
          <h3 className="font-semibold text-content-primary">Dikirim</h3>
          <ul className="divide-y divide-border-subtle pl-0">
            {kirim.map((item) => (
              <li key={item.key} className="space-y-1.5 py-2.5">
                {item.kandidat ? (
                  <>
                    <p className="font-medium text-content-primary">{item.nama}</p>
                    <PilihKandidat
                      item={item}
                      nilai={tahap.pilihan[item.key]}
                      onChange={(nilai) => onUbah(item.key, nilai)}
                    />
                  </>
                ) : (
                  <label className="flex items-start gap-2.5">
                    <Checkbox
                      className="mt-0.5"
                      checked={Boolean(tahap.pilihan[item.key])}
                      onCheckedChange={(checked) => onUbah(item.key, checked === true)}
                    />
                    <span className="font-medium text-content-primary">{item.nama}</span>
                  </label>
                )}
                <p className="text-xs text-content-secondary">
                  {labelTriwulan(item.segmen)} · {item.segmen.rkNama}
                </p>
                {item.peringatan.map((teks) => (
                  <p key={teks} className="text-xs text-content-accent">
                    {teks}
                  </p>
                ))}
              </li>
            ))}
          </ul>
        </section>
      )}
      {hapus.length > 0 && (
        <section className="space-y-2">
          <h3 className="font-semibold text-content-primary">Pelaksanaan lama yang tidak terpakai</h3>
          <p className="text-xs text-content-secondary">
            Tanggal aktivitas sudah pindah triwulan. Centang untuk menghapusnya dari KIPAPP. Ini tidak bisa dibatalkan.
          </p>
          <ul className="space-y-2 pl-0">
            {hapus.map((item) => (
              <li key={item.key}>
                <label className="flex items-start gap-2.5">
                  <Checkbox
                    className="mt-0.5"
                    checked={Boolean(tahap.pilihan[item.key])}
                    onCheckedChange={(checked) => onUbah(item.key, checked === true)}
                  />
                  <span>
                    Hapus &ldquo;{item.nama}&rdquo; dari {labelTriwulan(item.resi)}
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </section>
      )}
      {tertahan.length > 0 && (
        <section className="space-y-2">
          <h3 className="font-semibold text-content-primary">Belum bisa dikirim</h3>
          <ul className="space-y-2 pl-0">
            {tertahan.map((item) => (
              <li key={item.key}>
                <p className="text-content-primary">{item.nama}</p>
                <p className="text-xs text-content-secondary">{item.alasan}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function labelKirim({ kirim, hapus }: { kirim: number; hapus: number }, adaPeringatan: boolean): string {
  const bagian = [
    ...(kirim > 0 ? [`${adaPeringatan ? 'tetap kirim' : 'kirim'} ${kirim}`] : []),
    ...(hapus > 0 ? [`hapus ${hapus}`] : []),
  ].join(', ');
  return bagian ? `${bagian[0].toUpperCase()}${bagian.slice(1)} Pelaksanaan` : 'Kirim';
}

const jumlahDipilih = (items: Array<{ key: string }>, pilihan: PilihanKirim) =>
  items.filter((item) => pilihan[item.key]).length;

export function TaskKipappKirimDialog({ kirim }: { kirim: KipappKirimState }) {
  const { tahap } = kirim;
  const bisaDitutup = !kirim.isBusy;
  const hasil = tahap.nama === 'selesai' ? tahap.hasil : [];
  const jumlah = (status: HasilKirim['status']) => hasil.filter((item) => item.status === status).length;
  const belumBerhasil = hasil.filter((item) => item.status !== 'berhasil');
  const dipilih =
    tahap.nama === 'tinjau'
      ? {
          kirim: jumlahDipilih(tahap.tinjauan.kirim, tahap.pilihan),
          hapus: jumlahDipilih(tahap.tinjauan.hapus, tahap.pilihan),
        }
      : { kirim: 0, hapus: 0 };

  const siapDicobaLagi = kirim.guardBlocked && kirim.guard.canProceed;

  return (
    <Dialog open={tahap.nama !== 'tutup'} onOpenChange={(open) => !open && kirim.tutup()}>
      <DialogContent
        className="max-h-[85vh] overflow-y-auto sm:max-w-lg"
        showCloseButton={bisaDitutup}
        onEscapeKeyDown={(event) => !bisaDitutup && event.preventDefault()}
        onPointerDownOutside={(event) => !bisaDitutup && event.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>{siapDicobaLagi ? 'Siap mengirim lagi' : JUDUL[tahap.nama]}</DialogTitle>
          <DialogDescription>{siapDicobaLagi ? 'Belum ada yang dikirim. Tekan Coba lagi untuk melanjutkan.' : KETERANGAN[tahap.nama]}</DialogDescription>
        </DialogHeader>

        {tahap.nama === 'memeriksa' && (
          <p role="status" className="flex items-center gap-2 text-sm">
            <Loader2 className="size-4 animate-spin" aria-hidden /> Memeriksa…
          </p>
        )}
        {kirim.guardBlocked && (
          kirim.guard.connection.status === 'connected'
            ? <KipappIdentityGuardGate guard={kirim.guard} />
            : <KipappConnectionDetail connection={kirim.guard.connection} />
        )}
        {tahap.nama === 'gagal' && !tahap.guardBlocked && (
          <p role="alert" className="text-sm text-feedback-danger">
            {tahap.pesan}
          </p>
        )}
        {tahap.nama === 'tinjau' && <Tinjauan tahap={tahap} onUbah={kirim.ubahPilihan} />}
        {tahap.nama === 'berjalan' && (
          <div role="status" className="space-y-2 text-sm">
            <p>
              {tahap.progres.selesai + 1} dari {tahap.progres.total}: {tahap.progres.nama}
            </p>
            <Progress value={(tahap.progres.selesai / tahap.progres.total) * 100} />
          </div>
        )}
        {tahap.nama === 'selesai' && (
          <div role="status" className="space-y-3 text-sm">
            <p className="font-medium text-content-primary">
              {jumlah('berhasil')} berhasil, {jumlah('gagal')} gagal
              {jumlah('perlu_dicek') > 0 ? `, ${jumlah('perlu_dicek')} perlu dicek` : ''}
              {tahap.dibatalkan > 0 ? `, ${tahap.dibatalkan} dibatalkan` : ''}.
            </p>
            {tahap.alasanBerhenti === 'sesi_berakhir' && (
              <p>Sesi Kinara berakhir. Masuk lagi ke Kinara, periksa kiriman berstatus “perlu dicek” di KIPAPP, lalu kirim sisanya.</p>
            )}
            {tahap.alasanBerhenti === 'tidak_tercatat' && (
              <p>Kinara belum mencatat hasilnya. Pengiriman dihentikan agar tidak ada kiriman ganda. Periksa di KIPAPP sebelum melanjutkan.</p>
            )}
            <ul className="space-y-2 pl-0">
              {tahap.hasil.map((item) => (
                <li key={item.key} className="flex items-start gap-2">
                  {IKON_HASIL[item.status]}
                  <span>
                    <span className="block text-content-primary">{item.nama}</span>
                    <span className="block text-xs text-content-secondary">{item.pesan}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <DialogFooter>
          {tahap.nama === 'berjalan' ? (
            <Button type="button" variant="outline" onClick={kirim.batalkan} disabled={kirim.membatalkan}>
              {kirim.membatalkan ? 'Berhenti setelah yang ini…' : 'Hentikan'}
            </Button>
          ) : (
            bisaDitutup && (
              <Button type="button" variant="outline" onClick={kirim.tutup}>
                {tahap.nama === 'tinjau' ? 'Batal' : 'Tutup'}
              </Button>
            )
          )}
          {tahap.nama === 'tinjau' && tahap.tinjauan.kirim.length + tahap.tinjauan.hapus.length > 0 && (
            <Button
              type="button"
              disabled={dipilih.kirim + dipilih.hapus === 0}
              onClick={() => void kirim.kirimPilihan()}
            >
              {labelKirim(
                dipilih,
                tahap.tinjauan.kirim.some(
                  (item) =>
                    tahap.pilihan[item.key] &&
                    (item.peringatan.length > 0 || peringatanPilihan(item, tahap.pilihan[item.key])),
                ),
              )}
            </Button>
          )}
          {tahap.nama === 'gagal' && tahap.guardBlocked && (
            <Button
              type="button"
              variant={siapDicobaLagi ? 'default' : 'outline'}
              onClick={() => void kirim.mulai(tahap.aktivitasIds, tahap.tandai)}
            >
              Coba lagi
            </Button>
          )}
          {tahap.nama === 'selesai' && !tahap.alasanBerhenti && belumBerhasil.length > 0 && (
            <Button
              type="button"
              onClick={() => void kirim.mulai([...new Set(belumBerhasil.map((item) => item.aktivitasId))])}
            >
              Periksa lagi
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
