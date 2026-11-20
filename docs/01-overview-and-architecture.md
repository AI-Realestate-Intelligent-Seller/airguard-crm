# CRM — Overview & Architecture

AirGuard CRM web app · React 19 + Vite + Redux Toolkit + Tailwind v4
Document version: 12 November 2026

---

## 1. What this app is

The CRM is the internal workspace the AirGuard Health team signs in to. It is a single-page application that talks only to the CRM REST API (`backend/`) — there is no second data source and no business logic duplicated on the client beyond what the UI needs to show or hide.

Development URL: `http://localhost:5173` (the API must be running on port 4000).

What it covers today:

| Area | Screens |
|---|---|
| Workspace | Dashboard, Inquiries (overview, per-inbox, inquiry detail), Demo bookings, Orders (list + detail), Customer support (queue + ticket) |
| Marketing | Newsletter, Articles (list, reader, editor), Bookstore |
| Administration | Users (list + details), Roles & permissions, Activity log |
| Personal | Profile, my permissions, two-step verification |
| Coming in Phase 4 | Sales and Products (routed, permission-guarded placeholders today) |

---

## 2. Technology

| Concern | Choice |
|---|---|
| UI library | React 19 |
| Build tool | Vite 8 |
| Routing | React Router 7 |
| State | Redux Toolkit 2 + React Redux 9 |
| HTTP | Axios (one configured instance) |
| Styling | Tailwind CSS v4 via `@tailwindcss/vite`, theme tokens in `src/index.css` |
| Icons | `lucide-react` |
| Toasts | `sonner` |
| Markdown | `marked` + `dompurify` (article content is rendered sanitised) |
| Positioning | `@floating-ui/react-dom` (dropdowns, popovers, tooltips) |
| Class names | `clsx` + `tailwind-merge` (the `cn()` helper) |
| Country data | `i18n-iso-countries` (addresses) |
| Tests | Vitest 4 + Testing Library + jsdom |

---

## 3. Architecture at a glance

```
         ┌────────────────────────────────────────────┐
         │  pages/ + components/   (React, presentational + screen logic)
         └───────────────┬────────────────────────────┘
                         │ useSelector / dispatch
         ┌───────────────▼────────────────────────────┐
         │  redux/pagesSlices/*    one slice per module
         │  helpers/asyncThunk     createApiThunk + automatic loading/error state
         └───────────────┬────────────────────────────┘
                         │ calls
         ┌───────────────▼────────────────────────────┐
         │  service/ApiRequests.js  every API call, grouped by module
         │  service/index.js        axios instance: bearer token + auto-refresh
         │  service/constants.js    base URL + endpoint paths
         └───────────────┬────────────────────────────┘
                         ▼
                   CRM REST API  /api/v1
```

Rules that keep the layers clean:

- **Components never call axios.** They dispatch a thunk or read from the store.
- **Every endpoint is declared once** in `service/constants.js` and called from one function in `service/ApiRequests.js`.
- **Loading and error state is never hand-written.** Each thunk automatically gets `state.<slice>.loadings.<thunkName>` and `state.<slice>.errors.<thunkName>`.
- **List filters live in the URL**, not in component state, so a filtered view is a shareable link and the back button works.
- **Option lists come from the server** (`GET /meta`). Statuses, brands, categories and carriers are never hard-coded in the UI.
- **Permissions are mirrored, not invented.** `usePermission` reimplements the backend's permission check for showing and hiding UI only — the server remains the authority.

---

## 4. Folder map

```
src/
├── main.jsx                providers: Redux store, Router, Toaster
├── App.jsx                 route table + session restore on boot
├── index.css               Tailwind v4 theme: brand tokens, fonts, animations, article styles
├── config/
│   └── navigation.js       sidebar sections and items (+ required permission)
├── service/
│   ├── constants.js        base URL, endpoint paths, media URL helper
│   ├── index.js            axios instance — bearer token, 401 refresh-and-replay
│   └── ApiRequests.js      every API call, grouped by module
├── redux/
│   ├── store.js            configureStore
│   ├── rootReducer.js      slice registry
│   └── pagesSlices/        13 slices: auth, meta, users, roles, staff, activity,
│                           booking, support, newsletter, book, article, inquiry, order
├── helpers/
│   ├── asyncThunk.js       createApiThunk, thunkStatusState, addThunkStatusMatchers
│   └── apiError.js         server error → readable message
├── layouts/
│   ├── Authenticated.jsx   route guard: signed in (+ optional permission)
│   ├── UnAuthenticated.jsx route guard: signed out only
│   └── DashboardLayout.jsx sidebar + topbar shell
├── components/
│   ├── ui/                 30 design-system components — import from '@/components/ui'
│   ├── records/            shared record widgets: ContactPicker, StaffSelect, Conversation,
│   │                       RecordTimeline, MembersPicker, Attachments, FilterChips, badges
│   ├── activity/           ActivityFeed timeline + action metadata
│   ├── roles/              PermissionMatrix, RoleOptionCard
│   └── layout/             Sidebar, Topbar, CommandPalette, Logo
├── pages/                  one folder per module (see "CRM — Modules & Screens")
├── hooks/                  usePermission, useOptions, useStaff, useUrlFilters,
│                           useDebouncedValue, useHotkey, useOverlay, usePopover
├── utils/                  cn, storage (tokens), format, colors, countries,
│                           password, permissions, validation
└── test/                   Vitest setup + shared fixtures
```

`@` is an alias for `src/`, so imports read `@/components/ui`, `@/redux/pagesSlices/orderSlice`.

---

## 5. Boot sequence

1. `main.jsx` mounts the app inside the Redux `Provider`, the router and the toast container.
2. `App.jsx` registers a session-expired handler on the axios instance, then dispatches the "authenticate" thunk.
3. That thunk calls `GET /auth/me` with whatever token is in storage:
   - **valid** → the user, their role and their permissions land in `state.auth`, and the requested route renders;
   - **expired** → the axios interceptor refreshes the token once and replays the call;
   - **refresh fails** → tokens are cleared, `sessionExpired()` runs, and the `<Authenticated>` guard redirects to `/login`.
4. The dashboard shell loads `GET /meta` once, so every screen can render pickers and badges from the server's option lists.

---

## 6. Routing

Routes are declared in one place (`App.jsx`) and wrapped in guards:

```jsx
<Route element={<Authenticated permission="orders:read" />}>
  <Route path="/orders" element={<OrdersPage />} />
  <Route path="/orders/:orderId" element={<OrderPage />} />
</Route>
```

- `<UnAuthenticated>` wraps `/login` and `/forgot-password` — a signed-in user is redirected away.
- `<Authenticated>` requires a session; with a `permission` prop it also requires that permission.
- Every screen except the dashboard, login and profile is **lazily loaded**, so the first paint downloads only the shell and the landing page.
- `/` redirects to `/dashboard`; anything unknown renders the 404 page.

Full route table: see **CRM — Modules & Screens**.

---

## 7. Cross-cutting behaviour

**Keyboard.** `⌘K` / `Ctrl+K` opens the command palette (global search plus navigation), `/` focuses the search field, `N` adds a user on the Users screen.

**Toasts.** Any failed request raises one readable toast through the shared thunk wrapper — no screen writes its own error handling for the common case.

**Filters.** `useUrlFilters` keeps list filters, search text and the page number in the query string, omitting values that equal their default so URLs stay short.

**Permissions in the UI.** `usePermission('orders:update')` hides actions people cannot perform, the sidebar hides whole sections, and route guards stop direct URL access. The server still enforces every rule.

**Images.** Uploaded images are referenced by media id and rendered through the API's public media URL, so no file hosting is needed on the client side.

---

## 8. Related documents

- **CRM — Setup & Configuration** — environment variables, dev proxy, scripts
- **CRM — Design System & UI Kit** — theme tokens and the component library
- **CRM — Modules & Screens** — every route and what it does
- **CRM — State Management & API Layer** — slices, thunks, axios behaviour
- **CRM — Permissions & Navigation** — guards, sidebar, command palette
- **CRM — Testing, Conventions & Build**
