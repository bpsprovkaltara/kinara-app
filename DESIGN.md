---
name: Kinara
description: "Calm, dense, professional government productivity UI."
colors:
  background: "hsl(30 33% 97%)"
  foreground: "hsl(210 50% 10%)"
  card: "hsl(0 0% 100%)"
  card-foreground: "hsl(210 50% 10%)"
  popover: "hsl(0 0% 100%)"
  popover-foreground: "hsl(210 50% 10%)"
  primary: "hsl(211 58% 24%)"
  primary-foreground: "hsl(210 40% 98%)"
  secondary: "hsl(30 20% 93%)"
  secondary-foreground: "hsl(211 58% 24%)"
  muted: "hsl(30 20% 93%)"
  muted-foreground: "hsl(210 15% 45%)"
  accent: "hsl(38 92% 50%)"
  accent-foreground: "hsl(211 58% 10%)"
  destructive: "hsl(0 84% 60%)"
  destructive-foreground: "hsl(210 40% 98%)"
  border: "hsl(30 20% 88%)"
  input: "hsl(30 20% 88%)"
  ring: "hsl(211 58% 24%)"
  chart-1: "hsl(211 58% 24%)"
  chart-2: "hsl(38 92% 50%)"
  chart-3: "hsl(173 58% 39%)"
  chart-4: "hsl(12 76% 61%)"
  chart-5: "hsl(197 37% 24%)"
  sidebar-background: "hsl(210 54% 10%)"
  sidebar-foreground: "hsl(210 20% 85%)"
  sidebar-accent: "hsl(210 40% 18%)"
  sidebar-accent-foreground: "hsl(210 20% 95%)"
  sidebar-border: "hsl(210 40% 18%)"
  sidebar-ring: "hsl(38 92% 50%)"
  dark-background: "hsl(210 54% 6%)"
  dark-foreground: "hsl(210 20% 95%)"
  dark-card: "hsl(210 54% 8%)"
  dark-card-foreground: "hsl(210 20% 95%)"
  dark-popover: "hsl(210 54% 8%)"
  dark-popover-foreground: "hsl(210 20% 95%)"
  dark-primary: "hsl(211 70% 55%)"
  dark-primary-foreground: "hsl(210 54% 6%)"
  dark-secondary: "hsl(210 30% 15%)"
  dark-secondary-foreground: "hsl(210 20% 95%)"
  dark-muted: "hsl(210 30% 15%)"
  dark-muted-foreground: "hsl(210 15% 55%)"
  dark-accent: "hsl(38 92% 50%)"
  dark-accent-foreground: "hsl(210 54% 6%)"
  dark-destructive: "hsl(0 62% 30%)"
  dark-destructive-foreground: "hsl(210 40% 98%)"
  dark-border: "hsl(210 30% 18%)"
  dark-input: "hsl(210 30% 18%)"
  dark-ring: "hsl(211 70% 55%)"
  dark-chart-1: "hsl(211 70% 55%)"
  dark-chart-2: "hsl(38 92% 55%)"
  dark-chart-3: "hsl(173 58% 45%)"
  dark-chart-4: "hsl(12 76% 55%)"
  dark-chart-5: "hsl(280 65% 60%)"
  dark-sidebar-background: "hsl(210 54% 5%)"
  dark-sidebar-foreground: "hsl(210 20% 85%)"
  dark-sidebar-accent: "hsl(210 40% 12%)"
  dark-sidebar-accent-foreground: "hsl(210 20% 95%)"
  dark-sidebar-border: "hsl(210 40% 12%)"
  dark-sidebar-ring: "hsl(38 92% 50%)"
  navy-50: "#f0f4f8"
  navy-100: "#d9e2ec"
  navy-200: "#bcccdc"
  navy-300: "#9fb3c8"
  navy-400: "#829ab1"
  navy-500: "#627d98"
  navy-600: "#486581"
  navy-700: "#334e68"
  navy-800: "#1e3a5f"
  navy-900: "#0f2b46"
  navy-950: "#091e33"
  amber-50: "#fffbeb"
  amber-100: "#fef3c7"
  amber-200: "#fde68a"
  amber-300: "#fcd34d"
  amber-400: "#fbbf24"
  amber-500: "#f59e0b"
  amber-600: "#d97706"
  amber-700: "#b45309"
  amber-800: "#92400e"
  amber-900: "#78350f"
  warm-50: "#faf8f5"
  warm-100: "#f5f0ea"
  warm-200: "#ebe4da"
typography:
  display:
    fontFamily: "Fraunces, Georgia, serif"
    fontSize: "2.25rem"
    fontWeight: 600
    lineHeight: 1.15
    letterSpacing: "normal"
  page-title:
    fontFamily: "Geist Sans, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 600
    lineHeight: "1.75rem"
    letterSpacing: "normal"
  section-title:
    fontFamily: "Geist Sans, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: "1.75rem"
    letterSpacing: "normal"
  metric:
    fontFamily: "Geist Sans, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: "2rem"
    letterSpacing: "normal"
  body:
    fontFamily: "Geist Sans, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: "1.25rem"
    letterSpacing: "normal"
  label:
    fontFamily: "Geist Sans, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: "1.25rem"
    letterSpacing: "normal"
  caption:
    fontFamily: "Geist Sans, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: "1rem"
    letterSpacing: "normal"
  overline:
    fontFamily: "Geist Sans, system-ui, sans-serif"
    fontSize: "11px"
    fontWeight: 600
    lineHeight: "1rem"
    letterSpacing: "0.05em"
rounded:
  sm: "0.25rem"
  md: "0.375rem"
  lg: "0.5rem"
  xl: "0.75rem"
  full: "9999px"
spacing:
  "2": "8px"
  "3": "12px"
  "4": "16px"
  "5": "20px"
  "6": "24px"
  "8": "32px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "8px 16px"
    height: "36px"
  button-primary-hover:
    backgroundColor: "hsl(211 58% 24% / 0.9)"
    textColor: "{colors.primary-foreground}"
  button-secondary:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.secondary-foreground}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "8px 16px"
    height: "36px"
  button-outline:
    backgroundColor: "{colors.background}"
    textColor: "{colors.foreground}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "8px 16px"
    height: "36px"
  button-outline-hover:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.accent-foreground}"
  button-destructive:
    backgroundColor: "{colors.destructive}"
    textColor: "{colors.destructive-foreground}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "8px 16px"
    height: "36px"
  button-ghost-hover:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.accent-foreground}"
  input:
    backgroundColor: "transparent"
    textColor: "{colors.foreground}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "4px 12px"
    height: "36px"
    width: "100%"
  card:
    backgroundColor: "{colors.card}"
    textColor: "{colors.card-foreground}"
    rounded: "{rounded.xl}"
    padding: "24px"
  badge:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
    typography: "{typography.caption}"
    rounded: "{rounded.md}"
    padding: "2px 10px"
  badge-status:
    backgroundColor: "{colors.navy-100}"
    textColor: "{colors.navy-700}"
    typography: "{typography.overline}"
    rounded: "{rounded.full}"
    padding: "2px 10px"
  nav-item:
    textColor: "{colors.navy-300}"
    typography: "{typography.label}"
    rounded: "{rounded.lg}"
    padding: "10px 16px"
  nav-item-active:
    backgroundColor: "hsl(0 0% 100% / 0.1)"
    textColor: "{colors.card}"
    typography: "{typography.label}"
    rounded: "{rounded.lg}"
    padding: "10px 16px"
---

# Design System: Kinara


## Identitas dan karakter

**Creative North Star: "calm, dense, professional"**

Kinara adalah antarmuka produktivitas pemerintahan untuk perencanaan kinerja dan penugasan. Layar kerja terasa operasional, bukan promosi: header ringkas, tabel yang bisa dipindai, kartu yang menahan diri, navigasi yang jelas, dan dekorasi minimum. Kepribadian yang sudah dikonfirmasi: calm, dense, professional, dengan deep navy structure, warm off-white workspace, amber accents, white cards, dan low shadow.

Pengguna berulang kali memindai rencana, tim, indikator, penugasan, dan status. Hirarki datang dari spasi, border, dan warna, bukan dari ilustrasi. Cukup hangat untuk sesi panjang, cukup padat tanpa terlihat sesak. Animasi dan bayangan tetap kecil.

Yang ditolak sistem ini: hero besar, gradien dekoratif, blob, ilustrasi abstrak, kartu bergaya pemasaran di setiap seksi, pill besar untuk kontrol biasa, palet ungu-biru yang mendominasi, layar gelap di luar sidebar, dan teks yang menjelaskan UI alih-alih membiarkan kontrol berbicara.

**Key Characteristics:**

- Professional dan institusional, untuk pemakaian harian ASN.
- Padat dan terstruktur, dengan teks UI default yang ringkas.
- Bidang kerja warm off-white, kartu putih, struktur navy gelap.
- Amber hanya aksen, indikator aktif, dan sinyal fokus.
- Kedalaman rendah: border dan kontras latar lebih dulu daripada bayangan.

## Stack visual

Tailwind CSS 3.4.19, shadcn/ui New York, Radix, Lucide dan Geist Sans. Fraunces hanya pada login. Source: `src/app/globals.css`, `tailwind.config.ts`, `src/app/layout.tsx`, `src/presentation/components/ui/` dan `src/presentation/components/shared/`. Nilai frontmatter normatif; CSS/komponen aktif menentukan implementasi.

## Token warna

Palet ini dua lapis dan tidak boleh dilebur. Lapisan semantik adalah kanal HSL mentah di `:root`. Lapisan merek adalah hex `navy`, `amber`, dan `warm`. Keduanya nyata; nilainya tidak identik.

### Primary

- **Primary navy** (`hsl(211 58% 24%)`): isi tombol utama dan warna ring fokus. Teks di atasnya `hsl(210 40% 98%)`. Ini bukan hex `navy-800`.
- **Navy 950** (`#091e33`): latar sidebar yang benar-benar dirender. Gelap paling dalam pada skala struktur.
- **Navy 900** (`#0f2b46`): isi hover sekunder di sidebar (logout, selektor unit) dan batas bawah sidebar.
- **Navy 800** (`#1e3a5f`): tooltip nav saat sidebar tertutup. Bukan pengganti token `primary`.
- **Navy 700** (`#334e68`): label kuat di permukaan terang, termasuk badge Draft.
- **Navy 600** (`#486581`): label grup sidebar.
- **Navy 500** (`#627d98`): teks tubuh yang diredam dan ikon sekunder.
- **Navy 400** (`#829ab1`): keterangan dan ikon sekunder, termasuk subjudul merek di sidebar.
- **Navy 300** (`#9fb3c8`): teks nav tidak aktif.
- **Navy 200** (`#bcccdc`): border status Draft.
- **Navy 100** (`#d9e2ec`): latar status Draft.
- **Navy 50** (`#f0f4f8`): latar wadah ikon dan chip kode.

### Secondary

Peran kromatik kedua adalah amber, lewat token `accent` dan skala `amber`. Token semantik `secondary` bukan amber; itu isi hangat untuk tombol sekunder dan masuk ke Neutral.

- **Accent amber** (`hsl(38 92% 50%)`): token aksen untuk hover tombol outline/ghost dan seri grafik kedua. Teks di atasnya `hsl(211 58% 10%)`.
- **Amber 600** (`#d97706`): isi logo dan bilah indikator nav aktif.
- **Amber 500** (`#f59e0b`): titik belum-dibaca dan badge jumlah notifikasi.
- **Amber 400** (`#fbbf24`): sorot hangat pada skala merek.
- **Amber 50 sampai 300 dan 700 sampai 900**: langkah skala yang dipakai status Penilaian (`amber-50` / `amber-700` / `amber-200`) dan sisa ramp merek. Nilai ada di frontmatter.

### Tertiary

Hanya untuk seri data, bukan warna merek baru.

- **Chart 1** (`hsl(211 58% 24%)`): seri yang sama dengan primary.
- **Chart 2** (`hsl(38 92% 50%)`): seri yang sama dengan accent.
- **Chart 3** (`hsl(173 58% 39%)`): seri teal.
- **Chart 4** (`hsl(12 76% 61%)`): seri hangat-merah.
- **Chart 5** (`hsl(197 37% 24%)`): seri biru-hijau gelap.

### Neutral

- **Background** (`hsl(30 33% 97%)`): token latar `body`. Dekat dengan warm off-white, tetapi bukan hex `warm-50`.
- **Warm 50** (`#faf8f5`): bidang kerja yang dipakai shell, header, dan main.
- **Warm 100** (`#f5f0ea`): latar ikon keadaan kosong, pemicu cari, dan pemisah daftar.
- **Warm 200** (`#ebe4da`): garis header, jejak progres, dan border kartu metrik.
- **Card** (`hsl(0 0% 100%)`): kartu putih dan teks aktif di nav. Teks kartu `hsl(210 50% 10%)`.
- **Foreground** (`hsl(210 50% 10%)`): teks utama.
- **Secondary fill** (`hsl(30 20% 93%)`): isi tombol sekunder dan permukaan `muted`. Teks sekunder memakai primary navy.
- **Muted foreground** (`hsl(210 15% 45%)`): teks bantuan dan placeholder.
- **Border / input** (`hsl(30 20% 88%)`): stroke kartu primitif dan field.
- **Destructive** (`hsl(0 84% 60%)`): tindakan hapus. Teks `hsl(210 40% 98%)`.
- **Popover** (`hsl(0 0% 100%)`): permukaan menu mengambang.

Token `sidebar-*` terdefinisi (`sidebar-background` `hsl(210 54% 10%)`, foreground `hsl(210 20% 85%)`, accent dan border `hsl(210 40% 18%)`, ring `hsl(38 92% 50%)`). Shell yang berjalan tidak memakai kelas `bg-sidebar`; ia memakai `navy-950`.

Blok `.dark` di `globals.css` lengkap (kunci `dark-*` di frontmatter). Tidak ada toggle `.dark` pada UI `src/`. Amber aksen gelap tetap `hsl(38 92% 50%)`. Jangan menggelapkan bidang kerja hanya karena token gelap ada.

**The Two Sources Rule.** Kanal HSL semantik dan hex `navy` / `amber` / `warm` sama-sama kanonik. Jangan menyamakan `primary` dengan `navy-800`, `background` dengan `warm-50`, atau `sidebar-background` dengan `navy-950`.

**The Amber Signal Rule.** Amber adalah aksen, indikator aktif, dan sinyal fokus. Bukan warna bidang kerja dan bukan isi kartu biasa.

## Tipografi

**Display Font:** Fraunces (dengan Georgia, serif)
**Body Font:** Geist Sans (dengan system-ui, sans-serif)
**Label/Mono Font:** tidak ada keluarga mono terpisah. Label, caption, dan overline memakai Geist Sans.

**Character:** UI kerja memakai satu sans yang netral dan padat. Serif hanya muncul di permukaan login, untuk judul tampilan, bukan untuk tabel atau form dasbor.

### Hierarchy

- **Display** (600, `2.25rem`, line-height `1.15`): judul login. Pada breakpoint `xl` ukuran naik ke `3rem`. Judul form login memakai `2rem`, semibold, tracking ketat. Berat Fraunces yang dimuat: 400, 500, 600, 700.
- **Page title** (600, `1.25rem`, line-height `1.75rem`): judul halaman di header, warna navy-900. Bukan hero.
- **Section title** (600, `1.125rem`, line-height `1.75rem`): judul seksi atau kartu. Nama produk di sidebar memakai ukuran ini, bold, tracking ketat, putih.
- **Metric** (700, `1.5rem`, line-height `2rem`): angka pada kartu metrik. Angka, persen, dan waktu memakai tabular nums.
- **Body** (400, `0.875rem`, line-height `1.25rem`): tabel, form, dan deskripsi. Ukuran teks UI default.
- **Label** (500, `0.875rem`, line-height `1.25rem`): label field, tombol, dan item nav.
- **Caption** (400, `0.75rem`, line-height `1rem`): subjudul, tanggal, metadata.
- **Overline** (600, `11px`, letter-spacing `0.05em`, huruf besar): label grup sidebar. Badge status memakai `11px` dengan berat 500, bukan semibold primitif.

Judul kartu primitif menambah `leading-none` dan tracking ketat (`-0.025em`) tanpa ukuran tersendiri.

**The Compact Type Rule.** Teks UI default adalah body `0.875rem`. Judul halaman berhenti di `1.25rem`. Fraunces tidak masuk ke shell kerja.

## Layout

Shell adalah kolom tetap plus bidang geser. Sidebar desktop lebar `260px`, tersembunyi di bawah `lg`, latar navy-950. Di bawah `lg`, nav pindah ke sheet selebar `260px`. Header menempel, tinggi `64px`, latar warm-50 pada opasitas 80% dengan blur, garis bawah warm-200. Main memakai warm-50, padding `24px` (`px-6 py-6`), dan `32px` mulai `lg` (`px-8 py-8`).

Tidak ada breakpoint kustom. Yang dipakai shell adalah default Tailwind: `sm` `640px` (deskripsi header dan pemicu cari), `md` `768px` (kisi metrik dua kolom), `lg` `1024px` (sidebar dan padding desktop), `xl` `1280px` (kisi metrik empat kolom).

Ritme spasi yang dipakai ulang: `8px` untuk jarak ikon dan teks, `12px` untuk grup kontrol, `16px` untuk jarak grup default, `20px` untuk isi kartu padat, `24px` untuk isi kartu dan dialog, `32px` untuk padding main desktop. Tombol dan input default tinggi `36px`. Wadah ikon statistik `40px`. Dasbor boleh selebar sisa layar; jangan memaksa ukuran baca sempit pada tabel.

Header halaman menumpuk di layar kecil dan sejajar horizontal mulai `sm`. Tabel boleh menggulir horizontal; kolom tidak boleh dihimpit sampai tidak terbaca.



### Kedalaman dan elevasi


Sistem ini low shadow. Kedalaman sehari-hari adalah kontras latar (navy di samping warm off-white), border, dan kartu putih. Bayangan tidak membawa warna, kecuali denyut amber sekali pada kontrol yang memang memakai animasi `pulse-once`.

#### Shadow Vocabulary

Nilai berikut adalah bayangan bawaan Tailwind yang dipakai komponen. Proyek tidak mendefinisikan ulang `boxShadow`.

- **Resting** (`box-shadow: 0 1px 2px 0 rgb(0 0 0 / 0.05)`): kartu primitif dan input.
- **Button** (`box-shadow: 0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)`): tombol primary. Destructive, outline, dan secondary memakai resting shadow.
- **Overlay** (`box-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)`): hover kartu dan overlay yang terangkat.
- **Popover** (`box-shadow: 0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)`): popover notifikasi. Kartu seret kanban memakai bayangan lebih berat hanya saat diangkat.

**The Low Shadow Rule.** Permukaan istirahat memakai shadow-sm. Shadow lebih kuat hanya untuk hover, overlay, atau benda yang sedang diangkat. Jangan memakai bayangan berwarna atau kaca tebal pada layar kerja.



### Bentuk dan radius


Sudut mengikuti `--radius: 0.5rem`. `sm` adalah radius itu minus `4px` (`0.25rem`), `md` minus `2px` (`0.375rem`), `lg` sama dengan radius (`0.5rem`). Kartu memakai `0.75rem`. Badge status, avatar, dan batang progres memakai radius penuh (`9999px`).

- **md (`0.375rem`):** tombol, input, popover, badge primitif.
- **lg (`0.5rem`):** wadah ikon, daftar tab, item sidebar.
- **xl (`0.75rem`):** kartu.
- **full:** badge status, avatar, progres.
- **Indikator nav:** bilah `3px` di tepi kiri, sudut kanan saja, warna amber-600.

Stroke field dan kartu primitif `1px` warna border. Kartu metrik memakai border warm-200. Tidak ada potongan sudut atau bentuk geometris khusus.

**The Familiar Radius Rule.** Kontrol biasa memakai `0.375rem`. Kartu memakai `0.75rem`. Radius penuh hanya untuk badge status, avatar, dan progres, bukan untuk tombol biasa.

## Komponen

### Buttons

Tombol merasa ringkas dan stabil: teks `0.875rem`, berat 500, tinggi `36px`, radius `0.375rem`, jarak ikon `8px`. Transisi hanya warna. Ikon `16px`.

- **Shape:** sudut kontrol (`0.375rem`).
- **Primary:** latar primary, teks primary-foreground, padding `8px 16px`, bayangan button. Hover menurunkan opasitas latar ke 90%.
- **Hover / Focus:** `focus-visible` menghapus outline lalu memakai ring `1px` warna ring (primary). Disabled: opasitas 50% dan tidak menerima pointer.
- **Secondary:** isi secondary, teks secondary-foreground, shadow-sm. Hover menurunkan opasitas latar ke 80%.
- **Outline:** border input, latar background, shadow-sm. Hover dan ghost memakai accent amber dengan teks accent-foreground.
- **Destructive:** latar destructive, teks terang, shadow-sm. Hover opasitas 90%.
- **Link:** teks primary, garis bawah saat hover, tanpa isi.
- **Ukuran lain:** `sm` tinggi `32px`, padding horizontal `12px`, teks `0.75rem`; `lg` tinggi `40px`, padding horizontal `32px`; `icon` `36px` persegi. Tombol ikon wajib punya tooltip atau nama aksesibel.

### Chips

Badge primitif: radius `0.375rem`, padding `2px 10px`, teks `0.75rem` semibold, border. Varian default memakai primary; secondary dan destructive mengikuti token yang sama; outline hanya warna teks foreground. Fokus primitif memakai ring `2px` plus offset `2px`, bukan ring `1px` tombol.

StatusBadge menimpa primitif menjadi radius penuh, `11px`, berat 500, padding `2px 10px`, plus teks yang bisa dibaca. Warna status memakai palet bawaan Tailwind, bukan token Kinara. Draft memakai navy-100 / navy-700 / navy-200. Penilaian memakai amber-50 / amber-700 / amber-200. Pasangan lain yang ada di kode: Aktif dan Disetujui emerald-50 / emerald-700 / emerald-200; Selesai dan Final blue-50 / blue-700 / blue-200; Locked gray-100 / gray-700 / gray-200; Diajukan purple-50 / purple-700 / purple-200; Revisi orange-50 / orange-700 / orange-200; Berjalan sky-50 / sky-700 / sky-200; Dibatalkan dan Blocked red-50 / red-700 / red-200; To-do gray-100 / gray-600 tanpa border; In Progress blue-100 / blue-700 tanpa border; Review violet-50 / violet-700 / violet-200; Sudah Direview indigo-50 / indigo-700 / indigo-200; Done emerald-100 / emerald-700 tanpa border. Status tak dikenal jatuh ke gray-100 / gray-700 / gray-200.

### Cards / Containers

- **Corner Style:** `0.75rem`.
- **Background:** putih (`card`). Kartu metrik juga putih, dengan border warm-200.
- **Shadow Strategy:** shadow-sm saat diam. Lihat bagian Layout (kedalaman dan elevasi).
- **Border:** `1px` token border pada primitif. Jangan menyarangkan kartu.
- **Internal Padding:** header, konten, dan footer primitif `24px` (konten dan footer tanpa padding atas). Kartu metrik padat memakai `20px`. Judul kartu semibold, tracking ketat, leading none. Deskripsi `0.875rem` muted-foreground. Angka metrik memakai peran metric.

### Inputs / Fields

- **Style:** tinggi `36px`, lebar penuh, radius `0.375rem`, border input, latar transparan, padding `4px 12px`, teks body, shadow-sm. Placeholder memakai muted-foreground.
- **Focus:** outline hilang, ring `1px` warna ring.
- **Error / Disabled:** disabled opasitas 50% dan kursor not-allowed. Kesalahan tampil sebagai teks validasi yang terlihat, bukan hanya warna.

### Navigation

Sidebar lebar `260px`, latar navy-950. Item: radius `0.5rem`, padding `10px 16px`, teks `0.875rem` berat 500, jarak ikon `12px`, ikon `18px`.

- **Default:** teks navy-300.
- **Hover:** teks navy-100, latar putih pada opasitas 6%.
- **Active:** teks putih, latar putih pada opasitas 10%, bilah kiri amber-600 setebal `3px`. Bukan isi navy-900 penuh.
- **Label grup:** overline navy-600.
- **Mobile:** sheet yang sama, bukan sidebar kedua yang bergaya lain.
- **Header:** judul page-title navy-900. Pemicu cari desktop adalah pill hangat (warm-100, radius `0.5rem`), bukan tombol primary.

## Motion

Transisi warna kontrol sekitar 150 ms. `globals.css` menonaktifkan fade-up, aurora dan grid-pan/grid-sweep ketika `prefers-reduced-motion: reduce`; jangan menambah animasi yang mengabaikan preferensi ini.

## Aksesibilitas

Target WCAG 2.2 AA. Fokus keyboard harus terlihat; tombol ikon punya nama aksesibel; field memakai label nyata; dialog memakai fokus/keyboard primitive; status selalu disertai teks. Tabel pada layar kecil menggulir lokal, bukan menghimpit kolom. Target ini panduan desain, bukan klaim hasil audit aksesibilitas.


### Praktik wajib

- jaga deep navy structure, warm off-white workspace, amber accents, white cards, dan low shadow.
- pakai `0.875rem` sebagai teks UI default dan `1.25rem` untuk judul halaman.
- pakai ring `1px` warna ring pada `focus-visible` untuk kontrol interaktif.
- sertakan teks pada badge status. Warna saja tidak cukup.
- pakai `transition-colors` sekitar `150ms`. Hormati `prefers-reduced-motion` untuk fade-up, aurora, dan animasi grid.
- biarkan tabel, daftar tugas, dan filter menjadi isi utama. Grafik hanya pelengkap.

## Anti-referensi

- membuat landing page pemasaran, hero besar, blob, atau gradien dekoratif untuk layar aplikasi.
- memakai pill besar untuk tombol biasa, atau menyarangkan kartu.
- menggelapkan bidang kerja di luar sidebar, atau mendominasi layar dengan ungu-biru.
- menyamakan hex `navy` / `warm` dengan kanal HSL semantik.
- memakai Fraunces di shell kerja, atau bayangan berwarna sebagai elevasi default.
- mengirim status tanpa label, atau menjelaskan UI dengan kalimat yang seharusnya menjadi label kontrol.

## Catatan pemakaian

Pola layar padat dari dokumen desain lama tetap berlaku: header berisi judul/deskripsi/action, filter dekat toolbar, tabel atau daftar sebagai isi utama, pagination server untuk resource besar, empty state hanya ketika data benar-benar kosong. Grafik mendukung pekerjaan, bukan mengambil alih halaman. State loading/error/disabled harus terlihat dan field memakai React Hook Form/Zod.

Primitif berada di `src/presentation/components/ui/`; komponen bersama di `src/presentation/components/shared/` meliputi PageHeader, StatCard, StatusBadge, ProgressBar dan EmptyState. Utility `cn` di `src/shared/utils/cn.ts` menggabungkan clsx dan tailwind-merge. Lucide untuk ikon; tombol ikon tetap punya nama aksesibel. Hindari hardcode warna yang mengabaikan layer HSL dan palette Tailwind.

Jika pola dipakai di repo lain, adaptasikan Link/layout dan font loader sesuai framework target sambil menjaga token, state keyboard dan hierarki; jangan menyalin akun, data, atau klaim produk Kinara. Target lain memverifikasi dependency/versinya sendiri, bukan memakai daftar versi historis docs/design.
