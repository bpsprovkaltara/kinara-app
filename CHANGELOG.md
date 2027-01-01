# Changelog

All notable changes to Kinara are documented here.

Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Versions follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added
- A Google Drive account serves one pegawai at a time: connecting an account that another pegawai already uses is refused without naming them, and neither connection changes. Accounts already shared keep the newest connection; the others must connect another account
- Google Drive access is revoked and the stored token deleted when a pegawai is deactivated, moved, retired or deleted, on the Pegawai page or through Menara sync; existing files and links stay, and reactivated pegawai connect Drive again
- `bun run accounts:inactive` lists, read-only, the inactive accounts of `AKTIF` and `CUTI` pegawai linked to Menara, for review and activation on the Pegawai page
- Optional Kotak Masuk at `/kotak-masuk`: pegawai connect their office mailbox (IMAP over TLS, e.g. Zimbra BPS) to read INBOX in Kinara, with search, unread filter, sanitized HTML in a sandboxed iframe, remote images hidden until allowed, and attachment downloads; the password is verified then stored encrypted, message content is not stored, replying stays in webmail (off until `MAIL_IMAP_HOST`/`MAIL_CRED_ENC_KEY` are set; ADR 0011)
- WhatsApp through new-reminder for returned activities, new assignments and activities due tomorrow, only for pegawai without Android push; failures are listed for Super Admin at `/integrasi/whatsapp` (off until the three `NEW_REMINDER_*` variables are set; ADR 0014)
- Bukti dukung in the `/m` mobile app: each activity card opens a panel to take a photo or pick a file, which uploads right away; it also lists status and rejection notes and deletes what the server allows. A failed upload stays on screen with "Coba lagi". Catat aktivitas can include one photo or file, uploaded after the activity is saved
- Bukti dukung can be deleted: the uploader deletes a pending one, the uploader or an RK member deletes a rejected one; the record is kept, the file is permanently removed from Google Drive or Kinara and its quota is freed (ADR 0012)
- Super Admin role: all Kepala and Bagian Umum rights in every satker (including IKU), appointed and revoked only by another Super Admin, with the last active one protected from deletion, deactivation and role change; `bun run super-admin:create` creates the first account from the production terminal (ADR 0013)
- Halaman depan di `/` untuk tamu. Pengguna yang sudah masuk tetap diarahkan ke halaman sesuai perannya. Tenunannya memakai gambar diam bila peramban tidak dapat menjalankan WebGL.
- Weekly assignment cycles run themselves: `open-cycles` opens each tim's Sunday–Saturday week (WITA calendar) already released, and the delegation forms prepare the chosen week through `POST /api/v1/siklus-penugasan/ensure-weekly` when no cycle exists yet, so ketua tim no longer create or release weekly cycles
- Installable mobile PWA under `/m` (phase 1): Hari ini with Catat aktivitas, Tugas saya, manifest, icons, service worker and offline page
- Optional Google Drive storage for bukti dukung: pegawai connect their own Drive (`drive.file`), files upload into `Kinara - Bukti Dukung/<tahun>/<bulan>/<proyek>/<kegiatan>` with a `YYYY-MM - <aktivitas> - <judul>` name, are shared view-only, and the Drive link is saved on the lampiran (off until Google env vars are set; ADR 0009)
- Multi-view task UI: table, Kanban, Gantt, calendar views
- Inline task creation on task page with enhanced dropdown
- Pegawai detail page (`/pegawai/[id]`)
- IKU, RK Anggota, RK Ketua, and Tim dashboard pages
- Public privacy policy page at `/kebijakan-privasi` for the Google OAuth consent screen, linked from the login footer
- Optional "Masuk dengan Google" for existing active pegawai (no account creation, roles unchanged, password login kept; off until `AUTH_GOOGLE_ID`/`AUTH_GOOGLE_SECRET` are set)
- Optional sign-in through Accounts SSO, matched by the `menara_id` claim instead of email. While it is on, direct Google sign-in is off and web sessions last 12 hours; mobile login and Bearer tokens are unchanged (off until `ACCOUNTS_SSO_ENABLED=true`)
- While Accounts SSO is on, a visitor without a Kinara session is signed in automatically when already signed in to Accounts, and "Keluar" signs out of Kinara and Accounts. Turning SSO on signs every web user out once
- While Accounts SSO is on, `/login` shows the SSO-first button that opens Accounts in a new tab and closes it automatically via `/auth/sso/complete` and `BroadcastChannel('bps-sso-auth')`, shows Indonesian SSO error messages, and moves local password login behind "Akses admin darurat" (`/login?local=1`) with `ACCOUNTS_ALLOW_PASSWORD_LOGIN` (`true` or `emergency_only`) and `emergency_local_login` entries in `activity_logs`

### Changed
- Halaman depan dan login: judul pembuka, kartu masuk SSO (judul, tombol SSO, tautan akses admin darurat) dan formulir lokal naik masuk lewat CSS, jadi teksnya langsung terlihat tanpa menunggu skrip animasi; gambar kain memudar masuk setelah terunduh. Mati bila pengguna meminta gerak dikurangi.
- Halaman depan: kain tenun kini berayun dan lipatannya berjalan di semua bagian, dan antarbagian tidak lagi terpotong garis lurus. Kain pembuka menjuntai ke bagian berikutnya, bagian gelap berawal dari benang lungsin dan berakhir dengan rumbai. Mati bila pengguna meminta gerak dikurangi. Garis penghubung aktivitas ke sasaran kini juga tampil pada mode itu; sebelumnya tidak pernah muncul.
- List pages (IKU, RK Ketua, RK Anggota, Kegiatan, Bahan, Tim, Pegawai) share one toolbar and table card: filters sit behind a **Filter** button, active ones show as removable badges, and Reset clears them
- Logo Kinara kini menyatu dengan namanya: K dari simbol langsung disambung "inara" setebal batang K. Dipakai di halaman depan, login, sidebar, dan aplikasi ponsel `/m`; simbolnya saja tetap dipakai di sidebar terlipat dan ikon aplikasi
- Pegawai on leave (`CUTI`) can sign in and keep their session, on the web and with a mobile Bearer token. The Menara sync creates new accounts active, and a sync conflict no longer delays revoking access from a `CUTI` pegawai who leaves
- "Buka & Login KIPAPP" closes the KIPAPP tab by itself once the account matches and brings the user back to Kinara
- Kirim to KIPAPP is hidden, with an explanation, while the installed extension cannot send; employees are no longer told to install the extension when this Kinara has no extension ID
- Halaman depan kini bergerak: judul hero naik per baris, benang di bagian aktivitas ditarik dari pekerjaan sampai IKU dan ditarik ulang saat pilihan berganti, tiap bagian muncul pelan saat digulir, tahap bukti terisi garis emas, dan baris laporan bulanan muncul satu per satu. Memakai Motion; pengunjung yang meminta gerak dikurangi hanya melihat pudar
- Bahan of a kegiatan moved from a tab in the edit drawer to its own page, `/kegiatan/[id]/bahan`, opened from a "Bahan" link under each kegiatan on `/kegiatan` and in project detail. Going back restores the list's search, filter and page, or the project's Kegiatan tab. AUDITOR can read the page
- The RK Anggota picker on the `/kegiatan` forms is gone, because its choice was never stored and edit showed every RK of the proyek as chosen. Editing a kegiatan now lists the RK Anggota its aktivitas use, with the number of aktivitas each, read-only
- Count cards at the top of pages are gone. Ringkasan merges them into Ringkasan Capaian, where each percentage shows the count behind it; Proyek, Tim, IKU, RK Ketua, RK Anggota, Rencana Kinerja, monthly reports and Kelola Anggota Tim show them as one line of text; Kegiatan and Pegawai drop them because the list footer has the total. The fixed "On track" text under the IKI average is removed. Employee grade, position type and length of service moved into the header of the employee page, and the Menara sync card is now one line
- List tables no longer scroll sideways: long names wrap to three lines with a "Selengkapnya" button, and on phones or narrow cards each row stacks its columns. Codes of IKU, RK and Kegiatan sit under the name instead of in their own column. Output and target share one column on Aktivitas Saya
- JPEG photos uploaded as bukti dukung, on web and `/m`, are resized to at most 1920 px and lose their GPS location and other metadata before leaving the browser. `.mov` is no longer offered because the server always refused it
- Uploading a file as bukti dukung requires a connected Google Drive while the integration is on; a failed Drive upload can be retried and is no longer stored in Kinara (ADR 0009)
- Kirim verifikasi is refused while a rejected bukti dukung remains
- The four Kegiatan forms (add and edit, on `/kegiatan` and in project detail) are now one 576px drawer that asks before unsaved input is discarded. Lokasi, Output, Metode and Catatan typed in project detail are now saved, and a cleared description or date is cleared on the server
- Aktivitas Saya drops the four count cards. The status filter in the toolbar now shows all six statuses as buttons with their counts; tapping one filters the table, board and calendar. Counts cover the whole list under the other filters instead of the 20 rows on screen (`GET /api/v1/aktivitas?includeStatusCounts=true`). The toolbar takes three rows instead of four, and on phones Kirim semua and Tambah are no longer cut off
- Aktivitas Saya shows the KIPAPP extension and session status as one small button beside the Tertaut/Belum tertaut toggle instead of a full-width card, so the activity list starts higher. The explanation and actions (install, update, login, recheck) open from that button, and it is hidden when the extension is ready
- `docs/design/DESIGN.md` now says when a form opens in a modal, a drawer or its own page, and at which size, following the design system standard; existing forms are unchanged
- Global search moved from a dialog behind the top-right button to an inline box on the left of the top bar (registry `command-search`, same as Menara). The page title now sits above the content. Results now include Kegiatan, open the specific item (project or employee detail, or the list page filtered with `?q=`), and only point to pages in the actor's menu; `/` and Ctrl/⌘+K focus the box
- Halaman login serasi dengan halaman depan: warna, huruf, tombol, posisi logo, dan kain tenun yang sama. "Ingat saya", "Lupa password?", dan "Ketentuan Penggunaan" dihapus karena belum berfungsi.
- Delegasi Tugas has one "Bagikan tugas" form instead of the per-member and "Delegasi Massal" forms: Untuk kapan (Minggu ini, Minggu depan, Bulan ini, Tanpa siklus), Untuk siapa (tap one or more anggota), Kegiatan apa (searchable by name; the server reuses or creates the RK Anggota), and the tasks with the tenggat picked as a day of the chosen week (Friday by default). Period and last kegiatan are remembered, Output, Kategori and target sit under "Detail lain", and text and buttons are larger
- Delegasi Tugas shows one status line per tim and each anggota's task count for this week; manual cycle controls moved under "Atur siklus"
- `close-cycles` also closes ended DRAFT cycles and reads "today" in WITA
- Motion pass (BPS Kaltara motion standard T1–T7): page content fades and rises on every dashboard and `/m` route change, collapsibles and expandable rows animate with rotating chevrons, view switches, calendar months, loaded sections, empty states, new list items, filter chips and the notification badge/list fade in, kanban drag no longer moves the source card twice, transitions use explicit properties and DS durations, and `tests/e2e/motion-recording.spec.ts` records review videos uploaded by CI
- The 15 date fields that still opened the browser's own picker (Aktivitas, Kegiatan, project detail, Catat aktivitas on `/m`, and the scheduled release time) now use the design system calendar; the release time is picked in 5-minute steps and past times are compared in local time
- Task page revamped with inline creation and enhanced dropdown UI
- Pegawai page: extracted modals into standalone components, simplified page logic
- Pegawai types strengthened to prevent runtime data mismatches

### Fixed
- IKU: "Semua Tahun" can be chosen again; it used to jump straight back to the active year
- A pegawai who may no longer sign in but still has a session cookie can open `/login` again instead of being sent back to the front page
- Stale session cookies are now actually removed over HTTPS; the browser ignored the removal of `__Secure-` cookies
- KIPAPP imports run by several people at once no longer reject each other's entries; writes now queue
- Reprocessing an old KIPAPP payload no longer restores former team names and members: it is refused with 409 when the same team has a newer import
- A KIPAPP import from a kabupaten/kota office not linked to a Unit Kerja fails with a clear message instead of creating it as BPS Provinsi
- A KIPAPP session rejected during an import shows the login button right away instead of still counting as signed in
- KIPAPP Impor and Kirim stopped with "digantikan permintaan lebih baru" when an automatic identity check, such as on returning to the tab, started right after the click; they now wait for the newest check
- Links to a project's Kegiatan tab (`/proyek/[id]?tab=kegiatan`) opened the Anggota Proyek tab
- The first visit to `/m` reloaded the page once the service worker was installed, discarding a form being filled in
- An aktivitas with a rejected bukti dukung could never be verified as Selesai
- Pegawai who never connected Google Drive were told their permission had expired
- Date pickers open on the month of the saved date instead of the current month, and the date range picker shows one month on phones so its month buttons stay on screen (registry `calendar`, `date-picker` and `date-range-picker`, react-day-picker 10)
- Action buttons on the Aktivitas Saya table (bukti dukung, edit, delete) stay pinned to the right edge under an "Aksi" heading with full-contrast icons; on laptop screens they were cut off outside the scroll area
- Blue accents on the sidebar toggle, the active menu bar, the account avatar ring and the selected rows of "Kelola Anggota Tim" now use the orange accent token
- Creating a weekly cycle in a UTC+8 browser saved Saturday–Friday instead of Sunday–Saturday
- Delegation forms could not offer a week that started in the previous month (for example 27 Dec–2 Jan on 1 Jan)
- DatePicker string–Date conversion bridge in task UI
- Duplicate imports on task UI removed
- `handleDateChange` type errors resolved

---

## [0.1.0] — 2026-02-11

### Added
- Clean Architecture skeleton: `core/`, `infrastructure/`, `presentation/`, `shared/`
- Domain entities: User, Pegawai, UnitKerja, PeriodeKinerja, Tim, AnggotaTim, IKU, RKKetua, Proyek, RKAnggota, TaskItem
- Repository interfaces and Prisma implementations for all domains
- Use cases (Create, List, Get, Update, Delete) for all domains
- REST API v1 at `/api/v1/` covering all domains
- NextAuth v5 JWT authentication (Credentials provider, 30-day sessions)
- Role-based authorization: PPK, ADMIN_HR, ATASAN, PEGAWAI, AUDITOR
- Soft delete on all entities via `deletedAt` timestamp
- Audit trail via `ActivityLog` model with field-level change tracking
- TanStack React Query hooks for all domains
- shadcn/ui component library (Radix UI primitives + Tailwind)
- Vitest test setup with V8 coverage
- Docker Compose with PostgreSQL 16 + Redis 7
- Database seed with sample organization, users, and full performance hierarchy
- Incremental V2: composition root (`src/application/composition/`), typed errors (`src/application/errors/`), centralized HTTP error mapper (`src/interface-adapters/`)
- `Result<T, E>` primitive in `src/shared-kernel/`

[Unreleased]: https://github.com/fachriizzudin/kinara/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/fachriizzudin/kinara/releases/tag/v0.1.0
