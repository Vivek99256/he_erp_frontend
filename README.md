# Scholar Clone College ERP (HE ERP frontend)

Next.js frontend for the existing Laravel `he_erp` college ERP, built from `NEXTJS_MIGRATION_SOURCE_MAP.docx`.
**Frontend only.** Nothing in the Laravel backend was changed, and no screen calls it yet: every screen runs on
clearly labelled sample data so the design, navigation and flows can be reviewed first.

```bash
npm install
npm run dev           # http://localhost:3000  (sign in with any username and a 6+ character password)
npm run typecheck && npm run build
npm run coverage      # lists menu operations that still have no module-specific screen
npm run icons         # regenerates components/navigation/icon-map.ts after adding icon names
```

## What is here

| Area | Where |
|---|---|
| Design tokens (single source) | `config/design-tokens.ts` -> CSS variables (`lib/tokens-css.ts`) -> semantic Tailwind tokens (`tailwind.config.ts`) |
| Menu: 10 modules, 3 levels, ~210 operations, each tagged with its legacy he_erp folder | `config/navigation.ts` (mirrors source map sections 4.2, 5 and 8.4) |
| Screen engine (list, report, form, wizard, cards, tabs, custom) | `features/engine/*`; builders in `features/engine/dsl.ts` |
| Screens, one folder per system/module | `features/<module>/screens.tsx` (registry: `features/registry.ts`) |
| App shell (56px header, 3-level top nav, breadcrumb, no sidebar) | `components/layout/*`, `components/navigation/*` |
| Multi-institute: switcher, group banner, group overview | `components/layout/app-header.tsx`, `group-banner.tsx`, `features/overview/group-overview.tsx` |
| Roles and permissions (10 roles, mapped to he_erp profiles) | `config/permissions.ts` |
| Auth demo + route protection | `app/(auth)/login`, `app/api/auth/*`, `proxy.ts` |
| API client skeleton (envelope, errors, list contract) | `lib/api/client.ts`, `.env.example` |

### Modules (Level 1)

Overview, Academics, Examination, Finance, HR and Faculty, Campus management, Career and placement,
Learning (proposed), Quality and accreditation (proposed), Administration (communication, front desk, reports,
roles and access, institute settings, platform services, setup, AI and insights).

## Rules followed (EduVanta)

Light mode only, no sidebar, full width. Colours only through tokens (no hex in screens, no gradients).
Status is always icon plus word. Dates `12 Aug 2026`, money `₹3,20,000`, sentence-case labels, Lucide icons.
Menu visibility is UX only: Laravel must authorise every request.

## Honest status

- **All data is sample data.** Each screen says so. No module should ship until its mock service is replaced
  with a real call (`lib/api/client.ts`).
- Screens whose backend does not exist yet carry a banner from the menu `status`: *Design preview* (platform
  services, setup), *Not built yet* (AI), *No legacy module found* (hall tickets, accounts, alumni).
- The notification bell is intentionally empty until the notification service is ported (source map 5.4).
- The role switcher in the account menu is a **demo tool** and must be removed: the role comes from the server.
- Login sets a placeholder cookie. The real flow is task F1 in the source map (token login, httpOnly cookie).
- Stack: Next 16.5.1 (Turbopack, `proxy.ts`), React 19, Tailwind 3. Decision D3 also suggests Tailwind 4; that upgrade has not been done.
- Excel export in tables writes an HTML `.xls`; swap in `exceljs` for real `.xlsx`.

## Going live, module by module

1. Build the `/api/v1` endpoints in Laravel (source map section 4 and Appendix A).
2. Replace the generated rows of a screen with a service in `services/<module>.ts` using `api.get(...)`.
   Query keys must include institute, academic year and term.
3. Delete the mock for that screen. Add feature tests for 401, 403 and cross-institute denial on the API side.

## Connecting the Laravel backend

Set `BACKEND_URL` (see `.env.example`; local dev uses `.env.local`) and restart `npm run dev`. Empty = demo mode with sample data.

- Backend: `D:\Vivek Work\laravel\he_erp_new`, `php artisan serve --host=127.0.0.1 --port=8010` (database `he_erp_new`).
- Login: `POST /api/auth/login` forwards to Laravel `POST /api/v1/auth/login`; the JWT is kept in an httpOnly cookie (`erp-token`), never in browser JS.
- Session: `/api/session` calls `GET /api/v1/auth/me` (user, institutes, academic years, menu rights).
- Data: browser code calls `/api/backend/*` (read-only, allow-listed in `app/api/backend/[...path]/route.ts`), which adds the token.
- Live today: dashboard totals (students, staff, fees collected) and Academics > Students > Student directory (server-side search and paging). Everything else still shows sample data and says so.
- Menus: in live mode the three menu rows come from Laravel (`auth/me` -> `menus`, built from `tblmenumaster` and the user's rights; see `ApiSession::menus`). Pages live at `/m/<menu id>`. A page shows its built screen when its Laravel route name is listed in `liveScreens` (`lib/live-menu.ts`), otherwise a "not built yet" page. Without a backend the built-in `config/navigation.ts` menu is used.
- Role mapping (`roleForProfile`) now only decides role labels and the dashboard quick actions. This is UX only; Laravel decides what each request may do.
- To make another list live, add `live: { path, cols, map }` to its spec and the endpoint to the proxy allow-list.

### Masters (live menu)
Like the old ERP, `menu_type = MASTER` menus are kept out of the main rows (Dashboard + modules -> submenus -> operations). They open from the **Masters** tab at the right edge of the screen: a drawer with a row of round module icons, then the selected module's menus as a list (`components/navigation/masters-drawer.tsx`, `splitMenus` in `lib/live-menu.ts`).
