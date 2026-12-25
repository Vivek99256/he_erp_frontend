# Scholar Clone College ERP (HE ERP frontend)

Next.js frontend for the Laravel `he_erp` college ERP, built from `NEXTJS_MIGRATION_SOURCE_MAP.docx`.
With a backend configured it works on **live data**: sign-in, menus and rights come from Laravel, and screens read and
**write** through the Laravel `/api/v1` API. Without a backend it runs as a demo on clearly labelled sample data.

```bash
npm install
npm run dev           # http://localhost:3000
npm run typecheck && npm run build
npm run coverage      # lists menu operations that still have no module-specific screen
npm run icons         # regenerates components/navigation/icon-map.ts after adding icon names
```

> A live backend is connected to whatever database Laravel points at. Saving, deleting, sending a message or taking a
> payment on a screen does it for real.

## Connecting the Laravel backend

Set `BACKEND_URL` (see `.env.example`; local development uses `.env.local`) and restart `npm run dev`.

- Empty = demo mode: sign in with any username and a password of 6 or more characters.
- Empty on a Vercel production deployment falls back to `https://he2.triz.co.in` (`lib/backend.ts`).
- Backend: the Laravel project `he_erp_new`, e.g. `php artisan serve --host=127.0.0.1 --port=8000`.
- Sign-in: `POST /api/auth/login` forwards to Laravel `POST /api/v1/auth/login`. The token is kept in an httpOnly
  cookie (`erp-token`), never in browser JavaScript. Only staff accounts can sign in; student login is not ported.
- Session: `/api/session` calls `GET /api/v1/auth/me` (user, institutes, academic years, terms, menu rights).
- Data: browser code calls `/api/backend/*`, which adds the token. Only paths on the allow-list in
  `app/api/backend/[...path]/route.ts` (and `lib/screen-modules/*.ts`) get through; anything else answers
  "Unknown endpoint".
- Every request carries the institute, academic year and term chosen in the header.
- Menu visibility is only for convenience: Laravel authorises every request.

## Menus and screens

In live mode the menu rows come from Laravel (`auth/me` -> `menus`, built from `tblmenumaster` and the user's rights).
Pages live at `/m/<menu id>`. A page shows its screen when its Laravel route name is mapped to an operation id
(`lib/live-menu.ts` and `lib/screen-modules/*.ts`); otherwise it says the screen is not built.
`menu_type = MASTER` menus open from the **Masters** tab at the right edge, as in the old ERP
(`components/navigation/masters-drawer.tsx`, `splitMenus` in `lib/live-menu.ts`).

Demo mode uses the built-in menu in `config/navigation.ts`.

### Adding a live screen

1. Laravel: add the route (`routes/api_v1.php` or `routes/modules/<module>.php`) and its rights rule
   (`config/api_rights.php` or `app/Support/ModuleRights/<module>.php`).
2. `services/<module>.ts`: typed calls with `liveGet` / `livePost` (`lib/api/live.ts`).
3. `features/<module>/` or `features/modules/<module>/`: the screen, registered in `screens.tsx`.
4. `lib/screen-modules/<module>.ts`: map the legacy menu link and allow the API paths.
5. Open it in a browser through the Next server. A typecheck does not catch a missing allow-list entry.

Class filters follow the header term and are always Section > Semester > Division
(`components/filters/academic-scope-selects.tsx`).

## What is here

| Area | Where |
|---|---|
| Design tokens (single source) | `config/design-tokens.ts` -> CSS variables (`lib/tokens-css.ts`) -> semantic Tailwind tokens (`tailwind.config.ts`) |
| Design system | `components/ui/*`, `components/tables/enterprise-data-table.tsx` |
| Screen engine (list, report, form, wizard, cards, tabs, custom) | `features/engine/*`; builders in `features/engine/dsl.ts` |
| Screens | `features/<module>/` and `features/modules/<module>/` (registry: `features/registry.ts`) |
| App shell (header, 3-level top nav, breadcrumb, no sidebar) | `components/layout/*`, `components/navigation/*` |
| Multi-institute switcher and group view | `components/layout/app-header.tsx`, `group-banner.tsx`, `features/overview/group-overview.tsx` |
| API services | `services/*`, client in `lib/api/live.ts` |

## Rules followed (EduVanta)

No sidebar, full width. Colours only through tokens (no hex in screens, no gradients). Status is always icon plus word.
Dates `12 Aug 2026`, money `₹3,20,000`, sentence-case labels, Lucide icons.

## Known gaps

- Student and parent login, and the pages only they use, are still on the old ERP.
- Some legacy menus have no screen yet; they say so when opened.
- Form builder: forms can be listed and viewed; designing and deleting them is still done in the old ERP.
- Menus with no built screen but a Custom module behind them (booking, asset capitalisation and others) open the Custom module page automatically.
- AI features are not built.
- The notification bell is intentionally empty until the notification service is ported.
- The "Demo role switcher" in the account menu only changes what is shown. Remove it before release.
- Excel export from tables writes an HTML `.xls`.
- Stack: Next 16 (Turbopack, `proxy.ts`), React 19, Tailwind 3.

The current state of the migration, screen by screen, is recorded in `OVERNIGHT_PROGRESS.md` in the Laravel project.
