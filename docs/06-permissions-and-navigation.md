# CRM — Permissions & Navigation

Route guards, the sidebar, the command palette and how access is reflected in the UI
Document version: 12 November 2026

---

## 1. Three layers of access control

| Layer | Where | What it does |
|---|---|---|
| **Server** | the API's `auth('module:action')` guard | the only real enforcement — rejects the request with `403` |
| **Route guard** | `layouts/Authenticated.jsx` | stops a screen rendering when the role lacks the permission, including on a pasted URL |
| **UI visibility** | `usePermission` + `config/navigation.js` | hides menu items, buttons and actions people cannot use |

The client layers exist so nobody is shown a button that will fail. They are never the security boundary: removing them would change nothing about what the API allows.

---

## 2. The permission model in the client

`hooks/usePermission.js` mirrors the backend's check exactly:

```js
hasPermission(granted, 'orders:update')
// true when granted contains '*', 'orders:*' or 'orders:update'
```

Available forms:

| Helper | Use |
|---|---|
| `usePermission('orders:update')` | inside a component — `true` / `false` for the signed-in user |
| `usePermission()` | just "is anyone signed in" |
| `can(user, permission)` | outside a component, when the user object is already in hand |
| `isSuperRole(role)` | whether a role holds `*` (used to lock Super Admin editing) |

The signed-in user's effective permission list arrives from `GET /auth/me` and lives in `state.auth.user.permissions`, so a role change takes effect on the next page load rather than when a token expires.

---

## 3. Route guards

```jsx
<Route element={<UnAuthenticated />}>
  <Route path="/login" element={<LoginPage />} />
</Route>

<Route element={<Authenticated />}>
  <Route element={<DashboardLayout />}>
    <Route path="/dashboard" element={<DashboardPage />} />

    <Route element={<Authenticated permission="orders:read" />}>
      <Route path="/orders" element={<OrdersPage />} />
      <Route path="/orders/:orderId" element={<OrderPage />} />
    </Route>
  </Route>
</Route>
```

| Guard | Behaviour |
|---|---|
| `<UnAuthenticated>` | signed-out only — a signed-in user is redirected to the dashboard |
| `<Authenticated>` | requires a session; redirects to `/login` when there is none |
| `<Authenticated permission="…">` | additionally requires that permission |
| `<DashboardLayout>` | the shell: sidebar, topbar, content area |

While the boot-time session check is running the guard waits rather than bouncing to `/login`, so a page refresh on a deep link does not flash the sign-in screen.

Note how the Articles routes are split: reading uses `articles:read`, `/articles/new` requires `articles:create` and `/articles/:id/edit` requires `articles:update`. Publishing is a separate permission again (`articles:publish`) and is enforced on the action rather than the route.

---

## 4. Navigation (`config/navigation.js`)

The sidebar is data, not markup. One entry per module, with the permission that reveals it:

```js
{ label: 'Orders', to: '/orders', icon: ShoppingBag, permission: 'orders:read' }
```

| Field | Meaning |
|---|---|
| `label`, `to`, `icon` | display and destination (icons come from `lucide-react`) |
| `permission` | the item is hidden unless the user holds it |
| `submenu` | expands into a group — `'inquiries'` becomes Overview, one entry per inbox, and Customer support |
| `hiddenWhen` | hide this top-level item when the user holds another permission, because it already appears inside a group |
| `soon` | render as a roadmap placeholder |

### Sections today

**Workspace** — Dashboard · Inquiries (`inquiries:read`, expands into its inboxes) · Demo bookings (`demos:read`) · Orders (`orders:read`) · Customer support (`support:read`, shown at top level only for people without `inquiries:read`) · Sales (`sales:read`, soon) · Products (`products:read`, soon)

**Marketing** — Newsletter (`newsletter:read`) · Articles (`articles:read`) · Bookstore (`books:read`)

**Administration** — Users (`users:read`) · Roles & permissions (`roles:read`) · Activity log (`activity:read`)

A section with no visible items is not rendered, so an Analyst and a Marketing user see genuinely different, and equally complete-looking, applications.

### The Inquiries group

Inboxes are not fixed in code: the sidebar reads the inboxes the API returns, so creating an inbox in the CRM adds it to the navigation immediately, with its own icon, colour and live count. Customer support is listed inside the same group for people who can see both, because it is the same job — answering customers.

---

## 5. Command palette and shortcuts

`⌘K` / `Ctrl+K` opens the palette, which combines:

- **Global search** — `GET /search` across the records the user is allowed to read (the server filters by permission, so results can never leak a module someone cannot see);
- **Navigation** — jump to any screen their role allows.

| Shortcut | Action |
|---|---|
| `⌘K` / `Ctrl+K` | command palette |
| `/` | focus the search field on a list screen |
| `N` | add a user (on the Users screen) |
| `Esc` | close the top overlay |

Shortcuts are registered through `useHotkey`, which ignores keystrokes while a text field has focus.

---

## 6. Permission-aware UI patterns

**Hide the action, not just the result.**

```jsx
const canEdit = usePermission('orders:update');
…
{canEdit && <Button onClick={openEditor}>Edit order</Button>}
```

**Assignment is a separate permission.** `orders:update` lets someone work a record; handing it to a colleague needs `demos:assign`, `support:assign` or `inquiries:assign`. `StaffSelect` is read-only for people without the assign permission.

**Publishing is separate from editing.** `articles:publish` and `books:publish` gate the publish dialog, the schedule option and the featured toggle, while editing stays with `:update`.

**Managing an inbox is separate from working in it.** Inbox settings, the team and auto-assign need `inquiries:manage`.

**Mirror the server's account guard rails.** The Users screen does not offer actions the server would reject: changing your own role or status, deleting yourself, or managing a Super Admin without being one.

**Explain, don't just hide.** `/profile/permissions` lists what the signed-in role can do, module by module, so someone who cannot find an action can see why. The dashboard does the same for restricted panels, for example "Activity is restricted" instead of an empty box.

---

## 7. Adding a module to the navigation

1. Add the route in `App.jsx`, wrapped in `<Authenticated permission="<module>:read" />`.
2. Add the entry to the right section of `config/navigation.js` with that permission.
3. Gate in-screen actions with `usePermission('<module>:create' | ':update' | ':delete' | ':assign')`.
4. Confirm the server declares the module in its permission catalogue, so it appears in the role editor.
5. Check the screen with a low-privilege role: the sidebar entry, the route and every action should disappear together, with no empty shells left behind.
