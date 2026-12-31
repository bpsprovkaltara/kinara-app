'use client';

import { useReducedMotion, type Variants } from 'motion/react';
import * as m from 'motion/react-m';
import Link from 'next/link';
import { useState, type CSSProperties } from 'react';
import { flushSync } from 'react-dom';
import { Button } from '@/presentation/components/registry-ui/button';
import { cn } from '@/shared/utils/cn';
import { KinaraMark } from '@/presentation/components/shared/kinara-mark';
import { KinaraWordmark } from '@/presentation/components/shared/kinara-wordmark';
import { Cloth } from './cloth';
import { EASE, fade, group, inView, MotionRoot, nudge, rise, Swap } from './motion';
import { step } from './enter';
import { useWebGL } from './use-webgl';

const wrap = 'mx-auto max-w-[86rem] px-5 sm:px-10';
const heading = 'text-[clamp(2.25rem,4.6vw,4.25rem)] leading-[1.03]';

/** Ujung kain di batas bagian: benang lungsin yang belum ditenun di atas, rumbai bersimpul di bawah. Gerak dan warnanya di `landing.css`. */
function Fringe({ end }: { end: 'benang' | 'rumbai' }) {
  return (
    <div aria-hidden className={cn('fringe', end)}>
      <span>
        <i />
      </span>
      {end === 'benang' && (
        <span>
          <i />
        </span>
      )}
    </div>
  );
}

/* ------------------------------------------------------------ Dari aktivitas ke IKU */

const TARGETS = ['Publikasi statistik terbit tepat waktu', 'Pengguna data puas atas layanan', 'Kualitas data sektoral meningkat'];
/** Jalur tiap proyek: sasaran kantor, rencana ketua tim, dan nama proyeknya. */
const PROJECTS = [
  { target: 0, lead: 'Statistik harga tersedia setiap bulan', name: 'Survei Harga Konsumen' },
  { target: 0, lead: 'Publikasi tahunan selesai sesuai jadwal', name: 'Kaltara Dalam Angka' },
  { target: 1, lead: 'Layanan data dijawab dalam sehari', name: 'Pelayanan Statistik Terpadu' },
  { target: 2, lead: 'Dinas dibina menyusun metadata', name: 'Pembinaan Statistik Sektoral' },
];
const TASKS = [
  { project: 0, who: 'Ayu', name: 'Mengolah data harga konsumen' },
  { project: 0, who: 'Bagas', name: 'Mengawasi pencacahan di pasar' },
  { project: 0, who: 'Citra', name: 'Memvalidasi harga beras' },
  { project: 1, who: 'Dimas', name: 'Menyusun tabel kependudukan' },
  { project: 1, who: 'Elsa', name: 'Memeriksa tata letak publikasi' },
  { project: 2, who: 'Fajar', name: 'Menjawab permintaan data' },
  { project: 2, who: 'Gita', name: 'Merekap survei kepuasan' },
  { project: 3, who: 'Hendra', name: 'Mendampingi metadata dinas' },
];
const taskY = (at: number) => (at + 0.5) * 12.5;
const projectY = (at: number) => [17, 40, 64, 86][at];
const targetY = (at: number) => [26, 60, 86][at];
const bend = (x1: number, y1: number, x2: number, y2: number) => `C${(x1 + x2) / 2} ${y1} ${(x1 + x2) / 2} ${y2} ${x2} ${y2}`;

/** Benang ditarik dari kiri ke kanan: dipotong `clip-path` yang membuka, sehingga tebal garisnya tidak ikut berubah. */
const drawn = (delay: number, duration: number): Variants => ({
  hidden: { clipPath: 'inset(0% 100% 0% 0%)' },
  show: { clipPath: 'inset(0% 0% 0% 0%)', transition: { delay, duration, ease: EASE } },
});

function Cascade() {
  const [at, setAt] = useState(0);
  const [seen, setSeen] = useState(false);
  const [first, setFirst] = useState(true);
  // `reducedMotion="user"` hanya menahan transform; tarikan benang memakai clip-path, jadi diatur sendiri.
  // Durasinya nol, bukan tanpa varian: HTML dari server sudah menyembunyikan benangnya.
  const still = useReducedMotion();
  const { project, who } = TASKS[at];
  const { target, lead, name } = PROJECTS[project];
  const thread = (index: number) => {
    const { project: via } = TASKS[index];
    // Benang satu proyek berjalan berdampingan, tidak bertumpuk.
    const lane = (index - TASKS.findIndex((task) => task.project === via)) * 0.9 - 0.9;
    const y = projectY(via) + lane;
    const end = targetY(PROJECTS[via].target) + lane + (via === 1 ? 2.7 : 0);
    return `M0 ${taskY(index)}${bend(0, taskY(index), 40, y)}L58 ${y}${bend(58, y, 100, end)}`;
  };
  return (
    // Jarak atasnya memuat ujung kain pembuka yang menjuntai dari bagian sebelumnya.
    <section className={cn(wrap, 'recede relative pt-[31dvh] pb-24')}>
      <m.div {...inView()} variants={group(0.12)} className="flex flex-wrap items-end justify-between gap-x-16 gap-y-6">
        <m.h2 variants={rise} className={cn(heading, 'max-w-[18ch]')}>
          Setiap aktivitas punya sasaran yang jelas.
        </m.h2>
        <m.p variants={rise} className="m-0 max-w-[34ch] text-lg leading-relaxed text-steel">
          Pilih satu pekerjaan, lalu ikuti benangnya sampai ke indikator kinerja utama kantor.
        </m.p>
      </m.div>
      <m.div
        {...inView(0.25)}
        onViewportEnter={() => setSeen(true)}
        variants={group(0.05)}
        className="mt-12 grid lg:grid-cols-[21rem_minmax(0,1fr)_17rem] lg:items-stretch"
      >
        <ul className="m-0 grid list-none p-0 lg:h-[29rem] lg:grid-rows-8">
          {TASKS.map((task, index) => (
            <m.li key={task.name} variants={nudge} className="m-0">
              <button
                type="button"
                aria-pressed={index === at}
                onClick={() => {
                  setAt(index);
                  setFirst(false);
                }}
                className={cn(
                  'flex h-full min-h-14 w-full lg:min-h-0 cursor-pointer flex-col justify-center border-0 bg-transparent py-2 text-left leading-snug transition-colors duration-200',
                  index === at ? 'text-navy' : 'text-steel hover:text-navy',
                )}
              >
                <span className={cn('text-lg', index === at && 'font-semibold')}>{task.name}</span>
                <span className="text-sm">{task.who}</span>
              </button>
            </m.li>
          ))}
        </ul>
        <div aria-hidden className="relative hidden lg:block">
          <m.svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            variants={still ? drawn(0, 0) : drawn(0.25, 1.6)}
            className="absolute inset-0 size-full overflow-visible"
          >
            {TASKS.map((task, index) => (
              <path
                key={task.name}
                d={thread(index)}
                fill="none"
                vectorEffect="non-scaling-stroke"
                strokeLinecap="round"
                className="stroke-[#9fb3c8] stroke-[1.75]"
              />
            ))}
          </m.svg>
          {/* Benang terpilih ditarik ulang setiap kali pilihan berganti. */}
          <m.svg
            key={at}
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            variants={still ? drawn(0, 0) : drawn(first ? 1.1 : 0, 0.9)}
            initial="hidden"
            animate={seen ? 'show' : 'hidden'}
            className="absolute inset-0 size-full overflow-visible"
          >
            <path d={thread(at)} fill="none" vectorEffect="non-scaling-stroke" strokeLinecap="round" className="stroke-gold stroke-[4]" />
          </m.svg>
          {PROJECTS.map((item, index) => (
            <m.p
              key={item.name}
              variants={fade}
              style={{ top: `${projectY(index)}%` }}
              className={cn(
                'absolute left-[49%] m-0 w-56 -translate-x-1/2 -translate-y-[calc(100%+1.1rem)] text-center text-sm leading-snug transition-colors duration-300',
                index === project ? 'font-semibold text-navy' : 'text-steel',
              )}
            >
              {item.name}
            </m.p>
          ))}
        </div>
        <div className="relative hidden lg:block">
          {TARGETS.map((text, index) => (
            <m.p
              key={text}
              variants={fade}
              style={{ top: `${targetY(index)}%` }}
              className={cn(
                'absolute m-0 -translate-y-1/2 pl-6 text-xl leading-snug transition-colors duration-300',
                index === target ? 'font-semibold text-navy' : 'text-steel',
              )}
            >
              {text}
            </m.p>
          ))}
        </div>
      </m.div>
      <div role="status">
        <dl className="mt-10 mb-0 grid gap-x-10 gap-y-5 border-t border-mist pt-7 sm:grid-cols-2 lg:mt-8 lg:grid-cols-4">
          {[
            ['Dikerjakan oleh', who],
            ['Proyek', name],
            ['Rencana kerja ketua tim', lead],
            ['Indikator kinerja utama', TARGETS[target]],
          ].map(([label, value]) => (
            <div key={label}>
              <dt className="text-sm text-steel">{label}</dt>
              <dd className="mt-1 ml-0 text-lg leading-snug font-medium">
                <Swap value={value} />
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------ Empat tampilan */

const STATUSES = ['To-do', 'In Progress', 'Selesai'] as const;
type Status = (typeof STATUSES)[number];
const WORK: { name: string; who: string; from: number; to: number; status: Status }[] = [
  { name: 'Rapat koordinasi tim', who: 'Ayu', from: 1, to: 1, status: 'Selesai' },
  { name: 'Pengawasan lapangan', who: 'Bagas', from: 2, to: 4, status: 'Selesai' },
  { name: 'Olah data harga konsumen', who: 'Ayu', from: 3, to: 8, status: 'Selesai' },
  { name: 'Susun publikasi bulanan', who: 'Elsa', from: 7, to: 11, status: 'Selesai' },
  { name: 'Pelatihan petugas', who: 'Citra', from: 9, to: 10, status: 'In Progress' },
  { name: 'Validasi data ekspor', who: 'Citra', from: 14, to: 17, status: 'In Progress' },
  { name: 'Rilis berita resmi', who: 'Dimas', from: 15, to: 15, status: 'To-do' },
  { name: 'Evaluasi akhir bulan', who: 'Ayu', from: 21, to: 22, status: 'To-do' },
];
const TONE: Record<Status, string> = {
  Selesai: 'bg-navy text-white',
  'In Progress': 'bg-gold text-navy',
  'To-do': 'bg-mist text-navy',
};
const VIEWS = ['Gantt', 'Kalender', 'Kanban', 'Tabel'] as const;
type View = (typeof VIEWS)[number];
const range = ({ from, to }: { from: number; to: number }) => `${from === to ? from : `${from}–${to}`} Des`;
const morph = (index: number): CSSProperties => ({ viewTransitionName: `kerja-${index}` });

function StatusMark({ value }: { value: Status }) {
  return (
    <span className="flex items-center gap-2.5 whitespace-nowrap">
      <span aria-hidden className={cn('h-1 w-5 rounded-full', TONE[value])} />
      {value}
    </span>
  );
}

function Views() {
  const [view, setView] = useState<View>('Gantt');
  const change = (next: View) => (document.startViewTransition ? void document.startViewTransition(() => flushSync(() => setView(next))) : setView(next));

  return (
    <section className="bg-linear-to-b from-ground to-paper to-[24rem]">
      <m.div {...inView(0.2)} variants={group(0.12)} className={cn(wrap, 'recede pt-24 pb-[calc(6rem+var(--fringe))] lg:pt-28')}>
        <m.h2 variants={rise} className={cn(heading, 'max-w-[18ch]')}>
          Pekerjaan yang sama, dilihat sesuai kebutuhan.
        </m.h2>
        <m.div variants={rise} className="mt-12 flex flex-wrap items-center justify-between gap-x-10 gap-y-3 border-b border-mist">
          <div role="group" aria-label="Pilih tampilan" className="flex gap-6 sm:gap-9">
            {VIEWS.map((name) => (
              <button
                key={name}
                type="button"
                aria-pressed={name === view}
                onClick={() => change(name)}
                className={cn(
                  '-mb-px h-12 cursor-pointer border-0 border-b-2 bg-transparent px-0 text-base transition-colors duration-150 sm:text-lg',
                  name === view ? 'border-gold font-semibold text-navy' : 'border-transparent text-steel hover:text-navy',
                )}
              >
                {name}
              </button>
            ))}
          </div>
          <p className="m-0 pb-3 text-sm text-steel sm:pb-0">Statistik Distribusi, Desember 2026</p>
        </m.div>

        <m.div variants={rise} className="mt-8 lg:min-h-[31rem]">
          {view === 'Gantt' && (
            <div className="grid gap-y-1 sm:grid-cols-[15rem_minmax(0,1fr)] sm:gap-x-8">
              <span className="hidden sm:block" />
              <div className="grid grid-cols-[repeat(31,minmax(0,1fr))] pb-2 text-sm text-steel tabular-nums">
                {[1, 7, 14, 21, 28].map((day) => (
                  <span key={day} style={{ gridColumn: `${day} / span 3` }}>
                    {day}
                  </span>
                ))}
              </div>
              {WORK.map((item, index) => (
                <div key={item.name} className="contents">
                  <p className="m-0 flex items-baseline justify-between gap-3 self-center pt-3 leading-snug font-medium sm:block sm:pt-0">
                    {item.name}
                    <span className="text-sm font-normal text-steel sm:block">{item.who}</span>
                  </p>
                  <div className="grid grid-cols-[repeat(31,minmax(0,1fr))] items-center border-b border-mist py-3 sm:h-14 sm:py-0">
                    <div style={{ gridColumn: `${item.from} / ${item.to + 1}`, ...morph(index) }} className={cn('h-3.5 rounded-full', TONE[item.status])} />
                  </div>
                </div>
              ))}
            </div>
          )}

          {view === 'Kalender' && (
            <div>
              <div className="grid grid-cols-5 gap-1 pb-3 text-sm text-steel">
                {['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'].map((day) => (
                  <span key={day}>{day}</span>
                ))}
              </div>
              {[0, 1, 2, 3].map((week) => {
                const monday = week * 7;
                return (
                  <div key={week} className="grid min-h-28 auto-rows-min grid-cols-5 gap-1 border-t border-mist pb-2">
                    {[0, 1, 2, 3, 4].map((day) => (
                      <span key={day} className="row-start-1 py-2 text-steel tabular-nums">
                        {monday + day || ''}
                      </span>
                    ))}
                    {WORK.map((item, index) => {
                      const from = Math.max(item.from, monday);
                      const to = Math.min(item.to, monday + 4);
                      if (from > to) return null;
                      return (
                        <div
                          key={item.name}
                          style={{ gridColumn: `${from - monday + 1} / ${to - monday + 2}`, ...(from === item.from && morph(index)) }}
                          className={cn('min-w-0 rounded-md px-2 py-1.5 text-xs leading-tight font-medium sm:px-3 sm:text-sm', TONE[item.status])}
                        >
                          {item.name}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          )}

          {view === 'Kanban' && (
            <div className="grid gap-10 md:grid-cols-3 md:gap-10">
              {STATUSES.map((status) => (
                <div key={status}>
                  <h3 className="pb-3 text-lg font-semibold">
                    <StatusMark value={status} />
                  </h3>
                  {WORK.map(
                    (item, index) =>
                      item.status === status && (
                        <div key={item.name} style={morph(index)} className="border-t border-mist bg-paper py-4">
                          <p className="m-0 text-lg leading-snug font-medium">{item.name}</p>
                          <p className="mt-1 mb-0 flex justify-between text-sm text-steel">
                            {item.who}
                            <span className="tabular-nums">{range(item)}</span>
                          </p>
                        </div>
                      ),
                  )}
                </div>
              ))}
            </div>
          )}

          {view === 'Tabel' && (
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="text-sm text-steel">
                  <th className="pb-3 font-medium">Aktivitas</th>
                  <th className="hidden pb-3 pl-6 font-medium sm:table-cell">Pegawai</th>
                  <th className="pb-3 pl-6 font-medium">Tanggal</th>
                  <th className="hidden pb-3 pl-6 font-medium sm:table-cell">Status</th>
                </tr>
              </thead>
              <tbody>
                {WORK.map((item, index) => (
                  <tr key={item.name} style={morph(index)} className="border-t border-mist">
                    <td className="py-4 text-lg font-medium">{item.name}</td>
                    <td className="hidden pl-6 sm:table-cell">{item.who}</td>
                    <td className="pl-6 whitespace-nowrap tabular-nums">{range(item)}</td>
                    <td className="hidden pl-6 sm:table-cell">
                      <StatusMark value={item.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </m.div>
      </m.div>
    </section>
  );
}

/* ------------------------------------------------------------ Bukti sampai KIPAPP */

const FLOW = [
  { state: 'Dikerjakan', text: 'Foto, berkas, atau tautan dilampirkan langsung pada aktivitasnya.', action: 'Kirim bukti' },
  { state: 'Ditinjau', text: 'Ketua tim melihat buktinya, lalu menyetujui atau meminta revisi.', action: 'Setujui sebagai ketua' },
  { state: 'Selesai', text: 'Aktivitas dihitung ke rencana kerja, tanpa diketik ulang di KIPAPP.', action: 'Kirim ke KIPAPP' },
  { state: 'Terkirim', text: 'Sudah masuk KIPAPP. Bila berubah, Kinara menandainya untuk dikirim ulang.', action: 'Ulangi contoh' },
];

function Evidence({ ready }: { ready: boolean }) {
  const [at, setAt] = useState(0);
  return (
    <section className="on-navy relative flex min-h-[min(100dvh,62rem)] flex-col justify-end text-white">
      <Fringe end="benang" />
      <div className="woven">
        <Cloth
          still="/landing/tenun-dekat.webp"
          upright="/landing/tenun-dekat-ponsel.webp"
          ready={ready}
          view="dekat"
          progress={(at + 1) / FLOW.length}
          ground="#0a1c30"
        />
      </div>
      <div className="hem relative bg-navy-deep">
        <m.div
          {...inView()}
          variants={group(0.15)}
          className={cn(wrap, 'grid gap-x-16 gap-y-8 py-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:py-16')}
        >
          <m.h2 variants={rise} className="max-w-[16ch] text-[clamp(2rem,3.6vw,3.25rem)] leading-[1.05]">
            Isi sekali di Kinara, sampai ke KIPAPP.
          </m.h2>
          <m.div variants={rise}>
            <ol className="m-0 grid list-none grid-cols-4 gap-3 p-0">
              {FLOW.map(({ state }, index) => (
                <li
                  key={state}
                  aria-current={index === at ? 'step' : undefined}
                  className={cn(
                    'relative m-0 border-t-2 border-steel pt-3 text-sm transition-colors duration-500 sm:text-lg',
                    index === at ? 'font-semibold text-white' : 'text-mist',
                  )}
                >
                  {/* Garis emas mengisi tahap yang sudah dilalui, berurutan dari kiri. */}
                  <m.span
                    aria-hidden
                    initial={false}
                    animate={{ scaleX: index <= at ? 1 : 0 }}
                    transition={{ duration: 0.5, ease: EASE, delay: index <= at ? 0.08 * index : 0 }}
                    className="absolute inset-x-0 -top-0.5 h-0.5 origin-left bg-gold"
                  />
                  {state}
                </li>
              ))}
            </ol>
            <div className="mt-7 flex flex-wrap items-center justify-between gap-x-10 gap-y-6">
              <p role="status" className="m-0 min-h-[3.3em] max-w-[38ch] text-lg leading-relaxed text-mist">
                <Swap value={FLOW[at].text} />
              </p>
              <Button
                type="button"
                onClick={() => setAt((at + 1) % FLOW.length)}
                className="h-12 min-w-52 rounded-md bg-white px-6 text-base font-semibold text-navy hover:bg-gold"
              >
                {FLOW[at].action}
              </Button>
            </div>
          </m.div>
        </m.div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------ Laporan bulanan */

function Report() {
  return (
    <section className="relative">
      {/* Milik bagian ini, bukan bagian navy di atasnya: Chrome kadang mewarnai lapisannya navy bila berada di sana. */}
      <Fringe end="rumbai" />
      <div className={cn(wrap, 'grid items-start gap-14 pt-[calc(5rem+var(--fringe))] lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-20')}>
        <m.div {...inView()} variants={group(0.12)} className="lg:sticky lg:top-24 lg:pb-[calc(4rem+var(--fringe))]">
          <m.h2 variants={rise} className={cn(heading, 'max-w-[12ch]')}>
            Akhir bulan, laporannya sudah jadi.
          </m.h2>
          <m.p variants={rise} className="mt-6 mb-0 max-w-[38ch] text-lg leading-relaxed text-steel">
            Laporan bulanan disusun dari aktivitas yang selesai, lengkap dengan periode dan penilainya. Tinggal dicetak.
          </m.p>
        </m.div>
        {/* Kertas laporan naik, lalu barisnya muncul satu per satu seperti sedang dicetak. */}
        <m.div
          {...inView(0.2)}
          variants={{ hidden: { opacity: 0, y: 56 }, show: { opacity: 1, y: 0, transition: { duration: 1, ease: EASE, staggerChildren: 0.1, delayChildren: 0.35 } } }}
          className="bg-paper px-6 pt-10 pb-[calc(3rem+var(--fringe))] shadow-[0_1px_2px_rgb(16_42_67/0.08),0_30px_60px_-20px_rgb(16_42_67/0.22)] sm:px-14 sm:pt-16">
          <div className="flex items-start justify-between gap-6 border-b border-navy pb-6">
            <p className="m-0 text-xl leading-snug font-semibold sm:text-2xl">
              Laporan Kinerja Bulanan
              <span className="mt-1 block text-base font-normal text-steel">Desember 2026</span>
            </p>
            <KinaraMark className="h-10 w-10 shrink-0" />
          </div>
          <m.dl variants={nudge} className="mt-6 mb-10 grid grid-cols-2 gap-x-8 gap-y-5 sm:grid-cols-3">
            {[
              ['Nama', 'Ayu (contoh)'],
              ['Tim', 'Statistik Distribusi'],
              ['Penilai', 'Ketua tim'],
            ].map(([label, value]) => (
              <div key={label}>
                <dt className="text-sm text-steel">{label}</dt>
                <dd className="mt-0.5 ml-0 font-medium">{value}</dd>
              </div>
            ))}
          </m.dl>
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-mist text-sm text-steel">
                <th className="pb-3 font-medium">Aktivitas</th>
                <th className="pb-3 text-right font-medium">Tanggal</th>
              </tr>
            </thead>
            <m.tbody variants={group(0.12)}>
              {WORK.filter(({ status }) => status === 'Selesai').map((item) => (
                <m.tr key={item.name} variants={nudge} className="border-b border-mist">
                  <td className="py-4">{item.name}</td>
                  <td className="py-4 text-right whitespace-nowrap tabular-nums">{range(item)}</td>
                </m.tr>
              ))}
            </m.tbody>
          </table>
        </m.div>
      </div>
    </section>
  );
}

export function LandingPage() {
  const ready = useWebGL();

  return (
    <MotionRoot>
      <main>
        <section id="awal" className="relative min-h-dvh">
          {/* Kainnya menjuntai seperempat layar ke bagian berikutnya, jadi tidak terpotong di batas layar pertama. */}
          <div className="absolute inset-x-0 top-0 h-[125%] overflow-clip">
            <Cloth still="/landing/tenun-mulai.webp" upright="/landing/tenun-mulai-ponsel.webp" eager ready={ready} view="mulai" spill={0.2} />
          </div>
          {/* Gerak pembuka memakai CSS (`.enter`), jadi teks sudah terlihat sejak HTML pertama, tanpa menunggu skrip. */}
          <header className={cn(wrap, 'enter-fade relative flex h-20 items-center justify-between')}>
            <a href="#awal" className="text-navy no-underline">
              <KinaraWordmark className="h-7" />
            </a>
            <Button asChild variant="ghost" className="h-11 rounded-md px-5 text-base font-medium text-navy hover:bg-mist">
              <Link href="/login">Masuk</Link>
            </Button>
          </header>
          {/* Judul naik per baris, lalu keterangan dan tombolnya menyusul. */}
          <div className={cn(wrap, 'relative pt-[5dvh] lg:pt-[3dvh]')}>
            <h1 className="max-w-[17ch] text-[clamp(2.5rem,5.9vw,5.75rem)] leading-[1]">
              <span className="enter inline-block" style={step(0)}>
                Kerja setiap hari,
              </span>{' '}
              <br className="hidden sm:block" />
              <span className="enter inline-block" style={step(1)}>
                ditenun menjadi capaian.
              </span>
            </h1>
            <p className="enter mt-6 mb-0 max-w-[36ch] text-lg leading-relaxed text-steel sm:text-xl sm:leading-relaxed" style={step(2)}>
              Kinara, Kinerja Terencana Kaltara. Pengelolaan kinerja pegawai BPS Provinsi Kalimantan Utara.
            </p>
            <div className="enter mt-8" style={step(3)}>
              <Button asChild className="h-12 rounded-md bg-navy px-7 text-base font-semibold text-white hover:bg-steel">
                <Link href="/login">Masuk ke Kinara</Link>
              </Button>
            </div>
          </div>
        </section>
        <Cascade />
        <Views />
        <Evidence ready={ready} />
        <Report />
      </main>
      <footer className="on-navy relative flex min-h-dvh flex-col justify-end text-white">
        <Fringe end="benang" />
        <div className="woven">
          <Cloth still="/landing/tenun-selesai.webp" ready={ready} view="selesai" ground="#0a1c30" />
        </div>
        <div className="hem relative bg-navy-deep">
          <div className={cn(wrap, 'py-12')}>
            <m.div {...inView(0.5)} variants={group(0.15)} className="flex flex-wrap items-end justify-between gap-8">
              <m.p variants={rise} className="m-0 max-w-[18ch] text-[clamp(2.25rem,5vw,4.5rem)] leading-[1.02] font-medium tracking-[-0.045em]">
                Banyak benang, satu hasil kerja.
              </m.p>
              <m.div variants={rise}>
                <Button asChild className="h-12 rounded-md bg-gold px-7 text-base font-semibold text-navy hover:bg-white">
                  <Link href="/login">Masuk ke Kinara</Link>
                </Button>
              </m.div>
            </m.div>
            <p className="mt-12 mb-0 flex flex-wrap justify-between gap-x-10 gap-y-1 text-sm text-mist">
              <span>BPS Provinsi Kalimantan Utara</span>
              <span>Nama, tanggal, dan status pada halaman ini adalah contoh.</span>
            </p>
          </div>
        </div>
      </footer>
    </MotionRoot>
  );
}
