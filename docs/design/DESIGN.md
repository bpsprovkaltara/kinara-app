# Kinara Design System

Kinara's UI is built on the BPS design system, distributed as the shadcn registry `@bps` (`https://design.kaltarastats.id/r/{name}.json`). This file describes how Kinara uses it. Tokens, palette and primitives live upstream in the design-system repository, not here.

## Agent Brief

Build a calm, dense, professional government productivity interface for performance planning and task management. The UI should feel operational rather than promotional: compact headers, clear tables, restrained cards, obvious navigation, and minimal decoration.

Do not create a marketing landing page when implementing an app screen. The first screen should be the actual dashboard or work surface. The exceptions are the two signed-out pages, `/` (`src/presentation/components/landing/`) and `/login`, which share the palette in `src/styles/landing.css` and the woven cloth (`landing/cloth.tsx`). Do not reuse those colors in app screens.

## Source Files

- BPS tokens (registry copy, do not edit): `src/styles/bps-tokens.css`
- Kinara CSS layer (fonts, Kinara-only animations, base resets): `src/app/globals.css`
- Primitives (registry copies, do not edit): `src/presentation/components/registry-ui/`
- Patterns (registry copies, do not edit): `src/presentation/components/patterns/`
- Kinara components: `src/presentation/components/shared/`, `layout/`, `ui/` and the module folders
- Class merger: `src/shared/utils/cn.ts` (re-exports the registry copy in `src/shared/lib/utils.ts`)
- Icons: `lucide-react`
- Fonts: Geist Sans (`geist/font/sans`) for UI, Fraunces (`next/font/google`, `font-display`) for display headings
- Logo: `KinaraWordmark` (`shared/kinara-wordmark.tsx`) wherever the name fits, sized by height; its K is `KinaraMark` (`shared/kinara-mark.tsx`), which stands alone only where just an icon fits (collapsed sidebar, favicon, installed app icon)

There is no `tailwind.config.ts`. Tailwind 4 reads the theme from `@theme` blocks in `bps-tokens.css` and `globals.css`.

## Registry Rules

- Never edit the registry copies. Override styles at the call site through `className`; `cn` (tailwind-merge) resolves conflicting utilities.
- A gap in a registry item (missing variant, failing contrast, wrong behavior) is fixed in the design-system repository and pulled again. Workarounds stay at the call site with a comment explaining the gap.
- Kinara-specific components are written outside the registry folders.
- `bun run registry:check` fails if any copy differs from the hash recorded in `bps-ui.lock.json`. See [registry-ui](../registry-ui.md).

## Tokens

Use semantic tokens from `bps-tokens.css`, not raw palette shades, wherever a semantic token exists.

| Need | Use |
| --- | --- |
| Body text | `text-content-primary` (or `text-foreground`) |
| Secondary text, table headers, descriptions | `text-content-secondary` |
| Brand surfaces and text | `bg-primary`, `text-content-brand`, `border-border-brand` |
| Page and card surfaces | `bg-background`, `bg-card`, `bg-surface-raised`, `bg-muted` |
| Borders | `border-border`, `border-border-subtle`, `border-border-default`, `border-border-strong` |
| Errors and destructive actions | `text-feedback-danger`, `bg-feedback-danger-bg` |
| Success, warning, info | `feedback-success*`, `feedback-warning*`, `feedback-info*`, or `success`, `warning`, `info` with their `-bg` variants |
| Charts | `chart-1` to `chart-10` |
| Sidebar | `bg-sidebar`, `text-sidebar-foreground`, `sidebar-active`, `sidebar-hover` |

The accent color is orange: `accent` / `brand-accent` (amber-500). Use it for active and selected states. `bps-tokens.css` sets `--sidebar-active` to BPS blue; `globals.css` overrides it with `--brand-accent`. Do not use blue for these states; it marks the info status, data series (`chart-*`) and categories.

Raw palettes (`navy-*`, `amber-*`, `emerald-*`, `crimson-*`, `warm-*`, `slate-*`) come from the same file and are acceptable for decoration that has no semantic token.

Text on tinted backgrounds must reach WCAG AA (4.5:1). `text-muted-foreground` and `text-success` fail on several tinted surfaces (for example inactive tabs on `bg-muted`, or success text on `success-bg`); use `text-content-secondary` or `text-content-primary` there. Danger text on `bg-card` (warm-100) uses `text-crimson-700`, because `text-feedback-danger` reaches only 4.24:1 on it. The E2E suite runs axe with `color-contrast` enabled.

Dark mode is not enabled (epic #59, decision M7). The `dark` variant is bound to the `.dark` class by `bps-tokens.css`, so OS dark mode does not change the UI.

## Design Personality

Kinara is designed for an information-dense ASN performance management system. Users repeatedly scan plans, teams, indicators, assignments, and task statuses. The interface should optimize for daily operational use.

The personality:

- Professional and institutional.
- Quiet, structured, and utilitarian.
- Information-dense without looking cramped.
- Warm enough for long sessions.
- Clear hierarchy through spacing, borders, and color, not decoration.
- Minimal animation and minimal shadow.

Avoid:

- Oversized hero sections.
- Decorative gradients, blobs, or abstract illustrations.
- Marketing-style cards for every section.
- Large rounded pills for ordinary controls.
- Text that explains the UI instead of letting controls speak for themselves.

## Application Layout

The shell is the registry `AppShell` (`app-shell`, `app-sidebar`, `app-topbar`, `sidebar-account`), composed in `src/presentation/components/layout/`. Desktop navigation is a fixed sidebar from `lg`; mobile navigation is a sheet.

## Data-Dense Screen Patterns

List pages:

- Header row with title, description, primary action.
- Filters directly under the header or in a toolbar, not hidden in decorative cards.
- Counts go in one line of text (`shared/stat-strip.tsx`), never in a row of cards. Leave out a count the pagination footer already shows. A count that covers only the loaded rows says so through `note`.
- Table or compact grid as primary content, starting in the upper half of a laptop screen.
- Server-side pagination for large resources.
- Empty state only when the list is truly empty.

Dashboard:

- One summary, no row of metric cards: Kepala and Auditor see `RingkasanCapaianSection`, which pairs each percentage with the count behind it; other roles see a `StatStrip`.
- Use charts sparingly; tables and task lists are more important.

Forms:

- Use registry `Label`, `Input`, `Select`, `Textarea`, and visible validation errors (`FormError`).
- Dates never use native `date` or `datetime-local` inputs. Use registry `DatePicker`/`DateRangePicker`; for forms that hold `yyyy-MM-dd` strings use `shared/date-field.tsx`, and for a date with a time use `shared/date-time-picker.tsx`.
- Keep submit actions right-aligned in dialogs.
- Use destructive confirmation dialogs (`confirm-action-dialog`) for delete actions.
- Use `disabled` states while submitting.

Form containers and sizes follow the design system's [form containers](https://github.com/bpsprovkaltara/design-system/blob/main/docs/form-containers.md), which holds the full rules and wins if this summary differs:

| Fields | Container | `className` |
| --- | --- | --- |
| 1–3 | Modal (`registry-ui/dialog`) | `sm:max-w-md max-h-[85vh] overflow-y-auto` |
| 4–6, or a picker | Modal | `sm:max-w-lg max-h-[85vh] overflow-y-auto` |
| 7–10 | Drawer (`shared/form-sheet.tsx`) | `sm:max-w-xl lg:max-w-xl` |
| 11–15, or rows the user can add | Drawer | `sm:max-w-xl lg:max-w-2xl` |
| More than 15, or any form with steps, tabs, a searchable table or another form inside | Page of the record, like `/proyek/[id]` | none |

- Every input counts, optional ones too; a date range is two.
- The same record uses one form component, one container and one size everywhere, for create and edit.
- Always pass the drawer size: the local `FormSheet` defaults to 512px, narrower than the standard. Always write the `sm:` prefix: `max-w-2xl` alone leaves a modal at 512px.
- Ask before closing a form with unsaved input; a click outside closes modals and drawers alike. Copy the pattern in `kegiatan/kegiatan-form-sheet.tsx`.
- Older forms do not all follow this yet. Do not copy the container of a neighboring form: count the fields. Not yet moved: Proyek, Pegawai, Aktivitas inside a project, Buat Tim, and Kelola Anggota Tim.

Task views:

- Table for precision, kanban for status flow, calendar for due dates, timeline for scheduling.
- View-switch controls are tabs or segmented icon+text buttons.

## Interaction Rules

- Icon-only buttons must have tooltips or accessible labels.
- Use Lucide icons for common actions.
- Overlays animate with `animate-in`/`animate-out` from `tw-animate-css`. The Kinara-only `animate-pulse-once` is defined in `globals.css`.
- Do not animate table rows in ways that shift content.

## Motion

Follows the BPS Kaltara motion standard (tiers T1–T7) on DS tokens: fast 120ms, base 200ms, slow 320ms, DS ease-out (Tailwind `ease-out` is remapped in `bps-tokens.css`). Animate only opacity and transform on enter; exits are instant or shorter than enters; no bounce. The global reduced-motion rule in `bps-tokens.css` covers CSS; JS animation reads `usePrefersReducedMotion()`.

- T1 micro: interactive elements use explicit properties, e.g. `transition-colors duration-fast ease-out` or `transition-[color,border-color,box-shadow]`, never `transition-all`.
- T5 disclosure: `ui/collapsible.tsx` animates height (`animate-collapsible-down/up`, 200ms); chevrons are one icon rotated with `transition-transform duration-200`. Table rows cannot animate height, so expanded rows only fade in.
- T6 navigation: `src/app/(dashboard)/template.tsx` (keyed by pathname) and `src/app/(mobile)/m/template.tsx` wrap page content in the DS `animate-page-in` utility; sidebar, topbar and mobile tab bar do not animate. View switchers fade the new view in; calendar month changes fade the day grid (150ms).
- T7 feedback: use the class constants in `components/shared/motion.ts` (`FADE_IN`, `FADE_IN_DOWN`, `FADE_IN_UP`, `POP_IN`) for loaded content, new list items, banners and badges. Stagger lists with `staggerStyle(index)` plus `fill-mode-backwards` (40ms per item, at most 6 items).
- Kanban drag: the source card stays in place as a dimmed placeholder while `DragOverlay` follows the pointer; the drop animation uses 200ms DS ease-out and is off under reduced motion.
- Registry overlays (dialog, sheet, popover, select, dropdown) take their timing from the design system; fix them upstream, not at call sites.
- Signed-out landing (`/`) is the one exception to the app timings: it uses Motion (`motion` package, `m` components under `LazyMotion` with `domAnimation` loaded after hydration) through `landing/motion.tsx`. Entrances run once per section (0.6–1s, curve `0.2, 0.8, 0.2, 1`, no bounce); the threads in the activity section are drawn with `clip-path`, so they are skipped by hand under reduced motion, while `MotionConfig reducedMotion="user"` turns the other moves into fades. Do not use Motion in app screens. The first screen is the exception inside the exception: the landing hero and the login page (the SSO-first card with its "Akses admin darurat" link, and the local form behind it) enter with plain CSS (`.enter` and `.enter-fade` in `src/styles/landing.css`, ordered with `step()` from `landing/enter.ts`), so their text is in the first HTML and visible without waiting for Motion; still cloth images fade in once loaded (`.still`). Both are off under reduced motion.
- Landing sections never meet in a straight line. The hero cloth is taller than the first screen and hangs into the next section (`spill` in `landing/weave.tsx`); a navy section begins as loose warp threads and is followed by a knotted fringe (`Fringe`, `.woven` and `.hem`, tiles `public/landing/benang.svg` and `rumbai.svg`). Put the fringe inside the light section below, not in the navy one: Chrome can paint its layer navy there. The sway, the lengthening on scroll and the receding of the section being left are CSS, transform and opacity only, and off under reduced motion.
- The cloth itself moves: folds travel across it in every view, slowly enough to read the motif. Still images are the same scene at `STILL` (6 s), so the switch from image to canvas does not jump; record them again when the scene changes.
- Preserve stable dimensions for toolbars, icon buttons, cards, and table cells.

## Accessibility Rules

- Interactive controls keep the registry focus styles; do not remove them through `className`.
- Do not rely only on color for status; badges include readable text.
- Use semantic buttons and labels.
- Long labels in controls line-clamp or truncate safely.

## Responsive Rules

- Page headers stack on small screens and align horizontally from `sm` upward.
- List tables use `shared/list-table.tsx` and never scroll sideways. Cell text wraps; when the container is narrower than 52rem each row becomes a stacked block (rules under `.list-table` in `globals.css`). Give every cell except the name and the actions a `data-label` with its column title. A row with a checkbox or chevron first takes `data-stack="lead"`; a full-width detail row takes `data-stack="bare"`; a row of inputs takes `data-stack="form"`. A cell whose value needs the full width when stacked takes `data-span="full"`. Tables must fit a 1280px laptop with the sidebar open, which leaves about 934px.
- Names, descriptions and other long text in a cell use `shared/clamped-text.tsx`: up to three lines, then a "Selengkapnya" button that works by touch and keyboard. Put the name and its description in one `ClampedText`, so a cell has one button, and show the code as plain text under them rather than in a column of its own. Do not truncate with a `title` tooltip. Set the column's minimum width (`min-w-*`) on the cell's inner element.
- Avoid viewport-based font scaling.
- Do not let button text overflow; use icons or shorter labels.
