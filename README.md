# AirGuard CRM — Frontend

React 19 + Vite + Redux Toolkit + Tailwind v4.

Design system: navy `#172236` · creme `#f4ede0` · coral `#ff6b5b` (tokens in `src/index.css`),
components in `src/components/ui` (import everything from `@/components/ui`).

Keyboard: `⌘K`/`Ctrl+K` command palette · `/` focus search · `N` add user (on Users).

## Quick start

```bash
cp .env.example .env
npm install
npm run dev        # http://localhost:5173 (backend must be running on :4000)
npm test           # Vitest + Testing Library
npm run build
```

In dev, the app calls `/api/v1` on its own origin and Vite proxies it to `VITE_API_PROXY_TARGET`
(no CORS setup needed). For production builds set `VITE_API_BASE_URL` to the full API URL and add the
CRM's origin to the backend's `CORS_ORIGINS`.

## Structure

```
src/
├── main.jsx                # providers: Redux, Router, Toasts
├── App.jsx                 # routes + session restore on boot
├── index.css               # Tailwind + brand theme (bg-brand-500, bg-navy, …)
├── config/navigation.js    # sidebar items (+ required permission)
├── service/
│   ├── constants.js        # base URL + endpoint paths
│   ├── index.js            # axios instance: bearer token + auto-refresh on 401
│   └── ApiRequests.js      # every API call, grouped by module
├── redux/
│   ├── store.js, rootReducer.js
│   └── pagesSlices/        # one slice per module (auth, users, …)
├── helpers/
│   ├── asyncThunk.js       # createApiThunk + automatic loadings/errors per thunk
│   └── apiError.js
├── layouts/                # Authenticated / UnAuthenticated guards, DashboardLayout
├── components/
│   ├── ui/                 # design system (Button, Field, Select, DataTable, Modal, Drawer, …) — import from '@/components/ui'
│   ├── activity/           # ActivityFeed timeline
│   ├── roles/              # PermissionMatrix, RoleOptionCard
│   ├── records/            # shared by record modules: ContactPicker, StaffSelect, OptionBadge, BrandBadge, RecordTimeline…
│   └── layout/             # Sidebar, Topbar, CommandPalette
├── pages/                  # auth, dashboard, users, roles, activity, profile, demos, support, newsletter, books, products, sales (pipeline board + deal page), leads
├── hooks/                  # usePermission (mirrors backend RBAC), useUrlFilters, useOptions (GET /meta lists), useStaff
└── utils/                  # cn, storage (tokens), format
```

Every slice gets `state.<slice>.loadings.<thunkName>` and `state.<slice>.errors.<thunkName>` for free
(`addThunkStatusMatchers`), e.g. `useSelector(s => s.users.loadings.getUsers)`.

## Adding a module (e.g. leads)

1. Endpoints in `service/constants.js` + calls in `service/ApiRequests.js`
2. `redux/pagesSlices/leadSlice.js` (use `createApiThunk`) → register in `rootReducer.js`
3. `pages/leads/LeadsPage.jsx` → route in `App.jsx` (wrap in `<Authenticated permission="leads:read" />`)
4. Sidebar entry in `config/navigation.js`
5. Option lists (statuses, types…) come from `GET /meta` → `useOptions('bookingStatuses')`; list filters live in the URL via `useUrlFilters`
