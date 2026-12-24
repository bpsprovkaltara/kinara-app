# Mobile PWA (`/m`)

Kinara ships a small installable web app for phones under `/m`. It covers two jobs: recording daily activities and seeing the employee's own tasks. Everything else stays in the desktop dashboard ("Versi web" in the mobile header).

This is phase 1 of the mobile PWA plan: installable shell, service worker, and the Hari ini and Tugas saya screens. Status changes, evidence upload, push, and the offline outbox come in later phases.

## Routes and screens

| Route | Screen | API used |
|---|---|---|
| `/m` | Hari ini: Catat aktivitas, tasks in progress, tasks needing revision, latest unlinked notes | `GET /api/v1/aktivitas` (`status=IN_PROGRESS`, `status=REVISI`, `statusTautan=BELUM_TERTAUT`), `POST /api/v1/aktivitas` |
| `/m/tugas` | Tugas saya: own linked activities filtered by status, paginated | `GET /api/v1/aktivitas?pegawaiId=…&status=…&page=…` |

- Pages live in `src/app/(mobile)/m/`. The layout checks the session server-side (redirects to `/login`) and renders `MobileShell` from `src/presentation/components/mobile/`, not the dashboard `AppShell`.
- Catat aktivitas always creates an unlinked activity (Aktivitas belum tertaut, code `CTT-XXXX`) for one day. Linking it to an RK Anggota is done later on desktop. Auditors do not see the form; the server still enforces `auditorWriteDenial`.
- No new API or schema. All authorization stays in the existing routes and policies.

## Install pieces

| Piece | File | Notes |
|---|---|---|
| Manifest | `src/app/manifest.ts` → `/manifest.webmanifest` | `id`, `start_url` and `scope` are `/m`, so desktop links open in the browser |
| Icons | `public/icons/` | 192, 512, maskable 512 and 180 px Apple touch icon, generated from the KinaraMark geometry by `node scripts/generate-pwa-icons.mjs` |
| Service worker | `public/sw.js` | Registered with scope `/m`, production builds only (`ServiceWorkerRegistrar`) |
| Offline page | `public/offline.html` | Static, shown when a navigation fails offline |
| iOS meta | `src/app/(mobile)/m/layout.tsx` | `appleWebApp`, Apple touch icon, `theme-color`, `viewport-fit=cover` |

`proxy.ts` skips the auth proxy for `/manifest.webmanifest`, `/sw.js`, `/offline.html` and `/icons/`, because a phone fetches them before or without a session. `next.config.ts` sends `/sw.js` with `Cache-Control: no-cache, no-store, must-revalidate` so updates are picked up.

## Service worker rules

- `/api/` requests and non-GET requests are never intercepted or cached; API data is private and `no-store`.
- Page navigations always go to the network. Page HTML is not cached, because it embeds the user's session. When the network fails, `/offline.html` is shown.
- `/_next/static/` and `/icons/` are cache-first, capped at 200 entries.
- A new worker waits until the user taps "Muat ulang" on the "Versi baru Kinara tersedia" toast (`SKIP_WAITING` message). Bump `VERSION` in `public/sw.js` when its caching rules change; old caches are deleted on activate.

## Installing

- Android (Chrome, Edge): a "Pasang Kinara" button appears on Hari ini when the browser fires `beforeinstallprompt`.
- iPhone and iPad (Safari): no install prompt exists. A one-time hint explains Share → Tambah ke Layar Utama; dismissal is stored in `localStorage`.
- Already installed (`display-mode: standalone`): nothing is shown.

The service worker only registers over HTTPS (or `localhost`). Check installability with a production build (`bun run build && bun run start`) and Chrome DevTools → Application → Manifest.

## Known limits in phase 1

- Logging in inside the installed app lands on `/dashboard`, as on desktop. Phone landing to `/m` is planned together with the role-based landing in PR #153.
- Lists are online only; there is no read cache or outbox yet.
- No status buttons, evidence upload or push on mobile yet.

## Tests

- `tests/unit/pwa/`: date and due labels, iOS detection, Catat aktivitas payload, manifest scope and icon files, proxy matcher, tab matching, service worker cache rules (run in a `node:vm` sandbox).
- `tests/component/mobile/`: Hari ini and Tugas saya pages, the Catat aktivitas form, the install prompt and the mobile shell.
