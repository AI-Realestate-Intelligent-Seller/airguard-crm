# CRM — State Management & API Layer

Redux slices, thunks, the axios instance and how data reaches a screen
Document version: 12 November 2026

---

## 1. The path a request takes

```
component
   │ dispatch(getOrdersAsyncThunk(filters))
   ▼
redux/pagesSlices/orderSlice.js       slice + thunks
   │ calls
   ▼
service/ApiRequests.js                one function per endpoint
   │ uses
   ▼
service/index.js                      axios instance (token, refresh-and-replay)
   │
   ▼
/api/v1/orders?...                    CRM REST API
```

A component never imports axios, never builds a URL and never writes its own loading flag.

---

## 2. The axios instance (`service/index.js`)

One configured instance is used by every call.

| Behaviour | Detail |
|---|---|
| Base URL | `VITE_API_BASE_URL`, falling back to `/api/v1` on the app's own origin (which Vite proxies in development) |
| Timeout | 30 seconds |
| Default headers | `Accept: application/json`, `Content-Type: application/json` |
| Request interceptor | attaches `Authorization: Bearer <access token>` from storage when one exists |
| Response interceptor | on a `401`, refreshes the token **once** and replays the original request |

### Token refresh in detail

- The refresh call uses plain axios, not the instance, so it cannot recurse through the interceptor.
- Concurrent 401s share a single in-flight refresh promise — ten parallel requests after an expiry produce one refresh call, not ten.
- Each request is replayed at most once (`_retry`), so a persistent 401 cannot loop.
- Authentication endpoints (login, verify, send-code, refresh, logout, the three forgot-password steps) are excluded: a wrong password must surface as a wrong password, not trigger a refresh.
- If the refresh fails, tokens are cleared and the registered session-expired handler runs, which clears `state.auth` and lets the route guard redirect to `/login`.

Tokens are read and written through `utils/storage.js` (`tokenStorage`), so storage is touched in exactly one place.

`service/constants.js` holds the base path, the endpoint map (`APIurls`) and `mediaUrl()`, which turns a media id into the API's public image URL.

---

## 3. API call layer (`service/ApiRequests.js`)

Every server call is a named function, grouped by module: auth and profile, meta and staff, users, roles, activity, contacts, bookings, tickets, newsletter, books, articles, inquiries, orders and media. Each one takes plain arguments, builds its query string from the filter object, and returns the response body.

This single file is where a changed endpoint, a renamed query parameter or a new filter gets handled — slices and screens are unaffected.

---

## 4. Thunks (`helpers/asyncThunk.js`)

Every slice builds its thunks with `createApiThunk`, a thin wrapper around Redux Toolkit's `createAsyncThunk`:

```js
export const getOrdersAsyncThunk = createApiThunk(
  'orders/getOrders',
  (filters) => ApiRequests.getOrders(filters)
);
```

What the wrapper adds:

- **Uniform error handling** — a failure is turned into a readable message by `helpers/apiError.js`, shown as a toast, and rejected with `{ message, status }`. `{ silent: true }` opts out of the toast for background calls.
- **Optional `condition`** — skips a duplicate fetch when the data is already loading or present.
- **No boilerplate in the payload creator** — it returns plain data.

### Automatic loading and error state

`addThunkStatusMatchers(builder, sliceName)` is called last in every slice's `extraReducers`. It watches that slice's own pending / fulfilled / rejected actions and maintains:

```js
state.loadings.getOrders   // true while the call is running
state.errors.getOrders     // the message if it failed, else null
```

So a screen reads status directly, for any thunk, without the slice declaring a flag:

```js
const loading = useSelector((s) => s.orders.loadings.getOrders);
const error   = useSelector((s) => s.orders.errors.getOrders);
```

Both objects start from the shared `thunkStatusState` base, so every slice has the same shape.

---

## 5. The slices

Thirteen slices in `redux/pagesSlices/`, registered in `rootReducer.js`:

| Slice | Holds |
|---|---|
| `auth` | the signed-in user with role and permissions, session state, sign-in / 2FA challenge flow |
| `meta` | the server's option lists, departments, role colours and the permission catalogue (loaded once) |
| `users` | team list, stats, the selected user and their activity |
| `roles` | roles with user counts and the permission catalogue for the editor |
| `staff` | active staff for owner / assignee pickers, cached per required permission |
| `activity` | the workspace audit trail |
| `booking` | demos, stats, agenda, the selected demo and its members |
| `support` | ticket queue, stats, the selected ticket and its conversation |
| `inquiry` | inboxes, inquiries, stats, the selected inquiry, conversation and attachments |
| `order` | orders, stats, the selected order with items and shipments |
| `newsletter` | subscribers and growth stats |
| `book` | the bookstore catalogue |
| `article` | articles, tags and the selected article |

Each slice keeps lists with their pagination envelope, a `selected`/detail object where the module has a detail screen, plus `loadings` and `errors`. Mutating thunks write the server's returned record straight back into the store, so the screen reflects exactly what was saved rather than an optimistic guess.

---

## 6. Hooks that sit on top

| Hook | Role |
|---|---|
| `usePermission(permission)` | mirror of the backend permission check, for showing and hiding UI |
| `useOptions(name)` | one option list from `state.meta` — e.g. `useOptions('orderStatuses')`; `optionMap()` and `optionLabel()` resolve values to labels |
| `useStaff(permission)` | staff list for a picker, filtered by the permission that role needs |
| `useUrlFilters(defaults)` | keeps filters, search and page in the query string; values equal to their default are dropped from the URL, and changing a filter resets the page |
| `useDebouncedValue` | debounced search input |
| `useHotkey` | keyboard shortcuts (⌘K, `/`, `N`) |
| `useOverlay`, `usePopover` | focus trapping, scroll locking and Floating UI positioning for dialogs, drawers, dropdowns and tooltips |

Because filters live in the URL, a screen's data fetch is a function of the URL — reloading, sharing a link or using the back button all produce the same view.

---

## 7. Conventions

**Do**

- Add the endpoint to `service/constants.js` and a function to `service/ApiRequests.js` before touching a slice.
- Build thunks with `createApiThunk` and read status from `loadings` / `errors`.
- Call `addThunkStatusMatchers` last in `extraReducers`.
- Keep list state in the URL via `useUrlFilters`.
- Take labels, statuses and tones from `useOptions`, never from a local constant.
- Store server responses as they come back; derive display values in selectors or components.

**Avoid**

- Calling axios from a component.
- Hand-rolled `isLoading` state in a slice.
- Duplicating a server rule in the client beyond hiding UI — the API is the authority.
- Caching derived data in the store when it can be computed from what is already there.

---

## 8. Adding a module to the client

1. Endpoint paths in `service/constants.js`, call functions in `service/ApiRequests.js`.
2. `redux/pagesSlices/<module>Slice.js` using `createApiThunk`, registered in `rootReducer.js`.
3. `pages/<module>/<Module>Page.jsx`, with the route in `App.jsx` wrapped in `<Authenticated permission="<module>:read" />`.
4. A sidebar entry in `config/navigation.js` with its required permission.
5. Any new option lists come from `GET /meta` through `useOptions`; list filters go through `useUrlFilters`.
6. A Vitest suite for the slice and for the screen's main interactions.
