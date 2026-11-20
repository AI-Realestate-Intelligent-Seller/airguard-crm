# CRM — Design System & UI Kit

Clean Air theme tokens, typography and the shared component library
Document version: 12 November 2026

---

## 1. The theme

The CRM uses the **Clean Air** palette, derived from the public AirGuard Health website so the internal tool and the brand read as one product. Everything is declared as Tailwind v4 theme tokens in `src/index.css` — there is no `tailwind.config.js`.

| Token family | Hex (500 / base) | Used for |
|---|---|---|
| `brand` | `#4067B1` | primary actions, links, focus rings, selection — the site's accent blue |
| `navy` | `#172236` (900) | structure: sidebar, headings, body text |
| `aqua` | `#1BA6B5` | highlights only: "new" badges, glows, accent tiles — **never** buttons |
| `mist` | `#EAEEF6` (200) | cool neutral surfaces, table headers, chips |
| `danger` | `#D14343` | destructive actions and error states |

Each family is a full 50–950 scale, so shades are picked from the ramp rather than invented per screen (`bg-brand-500`, `text-navy-700`, `bg-mist-100`, `text-aqua-700`).

### Semantic aliases

Use these instead of raw scale values for surfaces and text — they are the layer that would change if the theme were ever retuned:

| Token | Meaning |
|---|---|
| `canvas` | the page background behind cards |
| `surface` | card and panel background |
| `surface-muted` | subtle inner panels, table stripes |
| `ink` | primary text |
| `muted` | secondary text |
| `subtle` | tertiary text, placeholders |
| `line` | default border |
| `line-strong` | emphasised border, dividers under headers |

### Elevation and motion

| Token | Purpose |
|---|---|
| `shadow-card` | resting cards and tables |
| `shadow-pop` | dropdowns, popovers, command palette |
| `shadow-ring` | focus halo in brand blue |
| `animate-fade-in` | overlay backdrops |
| `animate-scale-in` | dropdowns and dialogs |
| `animate-slide-in-right` | drawers |
| `animate-slide-up` | toasts, inline panels |
| `animate-shimmer` | skeleton loaders |

Animations are short (150–260 ms) with an ease-out curve, so the interface feels immediate rather than animated.

---

## 2. Typography

| Token | Family | Used for |
|---|---|---|
| `font-sans` | Inter | all interface text; base size 13.5px with tabular numerals available |
| `font-display` | Poppins | headings `h1`–`h4`, tightened tracking |
| `font-article` | Source Serif 4 | article body content in the Articles reader and editor preview |

Other base rules: `::selection` uses brand-200 on navy, `:focus-visible` draws a 2px brand outline with an offset (keyboard navigation is always visible), and scrollbars are thin.

The `.article-prose` component class styles rendered Markdown — serif body at 17px with 1.75 line height, serif headings, brand-coloured underlined links, styled lists, inline code on a mist background, and bordered tables with mist headers. It is what makes a CRM-authored article look on the website the way it looks in the editor preview.

---

## 3. Component library (`src/components/ui`)

Everything is imported from the barrel file — `import { Button, DataTable, Drawer } from '@/components/ui'` — so screens never reach into individual files.

### Actions and inputs

| Component | Notes |
|---|---|
| `Button` | variants and sizes; brand primary, neutral, danger; loading state |
| `Field` | label + control + hint + error wrapper, the standard way to build a form row |
| `Select` | accessible single-select, driven by the server's option lists |
| `Checkbox`, `Switch` | boolean inputs |
| `PasswordInput` | with reveal toggle and strength feedback |
| `CodeInput` | 6-digit code entry for two-step verification and password reset |
| `SearchInput` | debounced search box, bound to the URL filters |
| `Dropdown` | menus positioned with Floating UI |
| `CopyButton` | copy a reference or tracking number with feedback |

### Layout and content

| Component | Notes |
|---|---|
| `PageHeader` | screen title, description, actions row |
| `Card` | the standard surface |
| `Tabs` | in-page sections |
| `DescriptionList` | label / value detail blocks on record pages |
| `StatCard` | KPI tiles on dashboards and module overviews |
| `Badge` | status and tone chips, driven by the `tone` field on server option lists |
| `Avatar` | user and contact images with initials fallback |
| `Kbd` | keyboard shortcut hints |
| `EmptyState` | "nothing here yet" with the primary action |
| `Skeleton`, `Spinner` | loading states |
| `Pagination` | list paging, bound to the URL |
| `DataTable` | the workhorse list: columns, sorting, row actions, loading and empty states |

### Overlays

| Component | Notes |
|---|---|
| `Modal` | centred dialog |
| `Drawer` | right-hand panel used for create / edit forms |
| `ConfirmDialog` | destructive-action confirmation |
| `Tooltip` | hover and focus hints |
| `Toaster` | the `sonner` toast container |

Overlay behaviour (focus trapping, scroll locking, escape handling, positioning) is centralised in the `useOverlay` and `usePopover` hooks, so every dialog, drawer, dropdown and tooltip behaves identically.

---

## 4. Shared record widgets (`src/components/records`)

These sit above the UI kit and are reused by every record module (demos, support, inquiries, orders):

| Component | Role |
|---|---|
| `ContactPicker` | find an existing customer or create one inline |
| `ContactCard` | the customer summary block on a record page |
| `PersonCell` | avatar + name + secondary line, used in tables |
| `StaffSelect` | owner / assignee picker, filtered by the permission the role needs |
| `MembersPicker` | demo attendees: customers, staff and email-only guests in one list |
| `Conversation` | the message thread: replies, internal notes, logged customer messages |
| `Attachments` | files received by email, with the skipped-file reason where relevant |
| `EmailListInput` | cc / bcc address entry |
| `RecordTimeline` | the activity history panel |
| `FilterChips` | active filters shown as removable chips |
| `BrandBadge`, `OptionBadge` | brand and status chips rendered from `GET /meta` |

Because these are shared, a change to how a customer is picked or how a conversation renders lands in every module at once.

---

## 5. Other building blocks

| Location | Contents |
|---|---|
| `components/layout` | `Sidebar` (sections, permission filtering, the Inquiries inbox group), `Topbar` (search, profile menu), `CommandPalette` (⌘K search and navigation), `Logo` |
| `components/activity` | `ActivityFeed` timeline and the action metadata that gives each action its icon and wording |
| `components/roles` | `PermissionMatrix` (the module × action grid in the role editor) and `RoleOptionCard` |
| `utils/colors.js` | maps the server's `tone` values (success, warning, danger, info, neutral, accent, coral, aqua…) onto theme classes, so badges stay consistent |
| `utils/format.js` | dates, times, money and number formatting used across screens |

---

## 6. Working with the design system

**Do**

- Import from `@/components/ui`, never from a component's own file.
- Use semantic tokens (`bg-surface`, `text-muted`, `border-line`) for structure, and the scales for accents.
- Take statuses, labels and tones from `GET /meta` through `useOptions` — never hard-code a status list in a screen.
- Reuse the record widgets for anything customer-facing.
- Use `cn()` (clsx + tailwind-merge) when composing conditional classes, so later classes win predictably.

**Avoid**

- New one-off colours — if a shade is missing, extend the token scale in `index.css`.
- Aqua on buttons; it is a highlight colour only.
- Local re-implementations of a dialog, dropdown or table — extend the shared component instead, so behaviour stays uniform.
- Dates and money formatted inline; use the `utils/format.js` helpers.
