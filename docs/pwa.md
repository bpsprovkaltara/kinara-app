# Mobile PWA (`/m`)

Kinara ships a small installable web app for phones under `/m`. It covers two jobs: recording daily activities and seeing the employee's own tasks. Everything else stays in the desktop dashboard ("Versi web" in the mobile header).

This is phase 1 of the mobile PWA plan: installable shell, service worker, and the Hari ini and Tugas saya screens. Status changes, evidence upload, push, and the offline outbox come in later phases.

## Routes and screens

| Route | Screen | API used |
|---|---|---|
| `/m` | Hari ini: Catat aktivitas, tasks in progress, tasks needing revision, latest unlinked notes | `GET /api/v1/aktivitas` (`status=IN_PROGRESS`, `status=REVISI`, `statusTautan=BELUM_TERTAUT`), `POST /api/v1/aktivitas` |
| `/m/tugas` | Tugas saya: own linked activities filtered by status, paginated | `GET /api/v1/aktivitas?pegawaiId=…&status=…&page=…` |
| `/m/notifikasi` | Notifikasi: the employee's notification list; tapping marks it read and opens it (`/task` links open Tugas saya) | `GET /api/v1/notifications`, `PATCH /api/v1/notifications/[id]/read`, `PATCH /api/v1/notifications` |

- Pages live in `src/app/(mobile)/m/`. The layout checks the session server-side (redirects to `/login`) and renders `MobileShell` from `src/presentation/components/mobile/`, not the dashboard `AppShell`.
- Catat aktivitas always creates an unlinked activity (Aktivitas belum tertaut, code `CTT-XXXX`) for one day. Linking it to an RK Anggota is done later on desktop. Auditors do not see the form; the server still enforces `auditorWriteDenial`.
- No new API or schema. All authorization stays in the existing routes and policies.

## Alerts for new assignments

Until web push lands (phase 4), new assignments reach PWA users in the app itself:

- Every new assignment (delegation via `POST /api/v1/aktivitas/bulk`, or a member added to an RK Anggota) is recorded in the notification list before the existing FCM push is sent. `resolveAssignmentPushNotifier()` returns `AssignmentNotifier`, which runs `AssignmentInAppNotifier` (through `INotificationPort`) and then `AssignmentPushNotifier`; a failure in one channel does not stop the other. Delegations link to `/task`, RK additions to `/rk-anggota`. The text is generic, like the push.
- The mobile header shows a bell with the unread count (`GET /api/v1/notifications?limit=1`, polled every 60 seconds by `useNotificationsList`).
- When the installed app returns to the foreground or reconnects, `useRefreshOnForeground` invalidates the `aktivitas` and `notifications` queries, so Tugas saya shows new delegations without a manual reload. The app-wide React Query default keeps `refetchOnWindowFocus` off.
- Nothing reaches the phone while the app is closed; that needs phase 4 push.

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
- No status buttons, evidence upload or push on mobile yet; new assignments show in the app only (see Alerts for new assignments).

## Tests

- `tests/unit/pwa/`: date and due labels, iOS detection, Catat aktivitas payload, manifest scope and icon files, proxy matcher, tab matching, service worker cache rules (run in a `node:vm` sandbox).
- `tests/component/mobile/`: Hari ini, Tugas saya and Notifikasi pages, the Catat aktivitas form, the install prompt, the mobile shell with its bell and foreground refresh.
- `tests/unit/notification/assignment-in-app-notifier.test.ts`: in-app records for new assignments and channel isolation in `AssignmentNotifier`.
