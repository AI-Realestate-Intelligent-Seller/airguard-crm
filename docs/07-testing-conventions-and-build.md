# CRM — Testing, Conventions & Build

Vitest setup, coding conventions and the release checklist
Document version: 12 November 2026

---

## 1. Test setup

| Piece | Detail |
|---|---|
| Runner | Vitest 4, configured inside `vite.config.js` (no separate config file) |
| Environment | jsdom, globals enabled, CSS processing off |
| Library | Testing Library (`@testing-library/react`, `user-event`) with `jest-dom` matchers |
| Setup file | `src/test/setup.js` |
| Fixtures | `src/test/fixtures.js` — users, roles and records shared by the suites |
| Commands | `npm test` (single run) · `npm run test:watch` |

`src/test/setup.js` registers the `jest-dom` matchers, cleans the DOM after every test, and fills the jsdom gaps the UI kit depends on: `scrollIntoView`, `matchMedia` and `ResizeObserver`. Without those stubs, dropdowns, drawers and responsive components would throw in tests for reasons that have nothing to do with the code under test.

## 2. Current suites

| Suite | Covers |
|---|---|
| `components/ui/ui.test.jsx` | the design-system components |
| `components/records/records.test.jsx` | shared record widgets (pickers, badges, timeline) |
| `components/records/attachments.test.jsx` | email attachments, including skipped files |
| `components/records/copies.test.jsx` | cc / bcc entry on replies |
| `pages/auth/ForgotPasswordPage.test.jsx` | the three-step password reset |
| `pages/users/components/AddUserWizard.test.jsx` | the add-user wizard |
| `pages/users/components/userAccess.test.js` | the account guard rails mirrored in the UI |
| `pages/demos/members.test.jsx` | demo members: customers, staff and email guests |
| `pages/inquiries/inquiries.test.jsx` | inbox queue and inquiry screens |
| `pages/orders/orders.test.jsx` | order list, items, payments and shipments |
| `pages/articles/articles.test.jsx` | article list, editor and publishing |
| `redux/slices.test.js` | Phase 1 slices |
| `redux/phase2Slices.test.js` | Phase 2+ slices |
| `utils/utils.test.js` | formatting, permissions, validation and other helpers |

## 3. How to write a test here

- **Test behaviour through the UI.** Render the screen or component, act with `user-event`, assert what a person would see — not internal state.
- **Query the way a user would** — by role, label or text, which keeps the tests honest about accessibility.
- **Mock at the API-call layer**, not inside axios: stub the functions in `service/ApiRequests.js` so the slice, the thunk wrapper and the component all run for real.
- **Cover the permission paths.** Render with a role that holds the permission and one that does not, and assert the action appears and disappears.
- **Assert the error path** for forms: a rejected call should surface a readable message, not an empty state.
- Use the shared fixtures rather than building users and roles inline.

### What to add with a new feature

1. The slice: a reducer test for the thunk's fulfilled and rejected cases.
2. The screen: render, interact, assert the result.
3. The permission case: hidden for a role without it.
4. Any new shared component: its own case in the relevant suite.

---

## 4. Coding conventions

**Imports** use the `@` alias (`@/components/ui`, `@/redux/pagesSlices/orderSlice`), and UI components come from the barrel file, never from an individual file.

**Component shape** — one screen per route file in `pages/<module>/`, with its drawers, dialogs and helpers in `pages/<module>/components/`. Anything used by two modules moves to `components/records` or `components/ui`.

**Data flow** — components dispatch thunks and read from the store; they never call axios or build a URL.

**Status** comes from `loadings.<thunkName>` / `errors.<thunkName>`, never from hand-written flags.

**Lists** keep filters, search and page in the URL through `useUrlFilters`.

**Option lists** come from `useOptions` (`GET /meta`), so statuses and labels are never hard-coded.

**Permissions** gate actions through `usePermission`, and routes through `<Authenticated permission="…">`.

**Styling** uses theme tokens and semantic aliases from `index.css`, composed with `cn()`. No new one-off colours, no inline hex values.

**Formatting of values** — dates, times, money and numbers go through `utils/format.js`.

**Markdown** is rendered with `marked` and sanitised with `dompurify` before it reaches the DOM.

**Lazy loading** — a new screen is added to the lazy imports in `App.jsx`, so it ships as its own chunk.

---

## 5. Build and release

```bash
npm ci
npm test
npm run build        # → dist/
npm run preview      # check the production bundle locally
```

Hosting needs a static host with a single-page-app fallback to `index.html`; the project targets Vercel, which provides that for a Vite build.

### Release checklist

1. `npm test` is green.
2. `npm run build` succeeds with no new warnings.
3. `VITE_API_BASE_URL` is set for the target environment **at build time** (the value is inlined into the bundle).
4. The CRM's origin is in the backend's `CORS_ORIGINS` for that environment.
5. Sign-in works end to end against that API, including the token refresh (leave a tab open past the access-token lifetime, or clear the access token and keep the refresh token).
6. Spot-check one screen per module, and check one low-privilege role to confirm the navigation and actions hide correctly.
7. A deep link such as `/orders/<id>` loads after a hard refresh (SPA fallback is working).
8. New option lists or statuses are present in the deployed API's `GET /meta`, since the UI renders from it.

### Performance notes

- Every screen except the dashboard, login and the 404 page is lazily loaded, so the initial download is the shell plus the landing page.
- `GET /meta` is fetched once per session and cached in the store.
- Staff lists are cached per required permission, so repeated owner / assignee pickers do not refetch.
- Search inputs are debounced before they hit the API.
- Pagination is server-side; no screen pulls a whole table into the browser.

---

## 6. Known boundaries

- **Sales and Products** are permission-guarded placeholders until Phase 4, which also brings the full Customers screens (the `/contacts` endpoints are already in use by demos, support, inquiries and orders).
- **In-app notifications are Phase 5.** Today the app surfaces outcomes through toasts and the activity timeline; email is the notification channel.
- **`crm/README.md` still describes the pre-retheme palette** (navy / creme / coral). The live theme is the Clean Air set documented in **CRM — Design System & UI Kit**; treat `src/index.css` as the source of truth.
