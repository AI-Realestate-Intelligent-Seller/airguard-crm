# CRM — Modules & Screens

Every route in the CRM, what it shows and what can be done there
Document version: 12 November 2026

---

## 1. Route table

| Route | Screen | Required permission |
|---|---|---|
| `/login` | sign in (password, then 2FA challenge if enabled) | signed out |
| `/forgot-password` | request a code, verify it, set a new password | signed out |
| `/dashboard` | workspace overview | signed in |
| `/profile` | my profile, password, two-step verification | signed in |
| `/profile/permissions` | what my role can do | signed in |
| `/inquiries` | inbox overview across all queues | `inquiries:read` |
| `/inquiries/:inboxKey` | one inbox's queue | `inquiries:read` |
| `/inquiries/:inboxKey/:inquiryId` | inquiry detail and conversation | `inquiries:read` |
| `/demos` | demo bookings list and week agenda | `demos:read` |
| `/orders` | orders and deliveries list | `orders:read` |
| `/orders/:orderId` | order detail, payments, shipments | `orders:read` |
| `/support` | ticket queue | `support:read` |
| `/support/:ticketId` | ticket detail and conversation | `support:read` |
| `/newsletter` | subscribers and growth | `newsletter:read` |
| `/articles` | article list | `articles:read` |
| `/articles/new` | article editor (new) | `articles:create` |
| `/articles/:articleId` | article reader | `articles:read` |
| `/articles/:articleId/edit` | article editor | `articles:update` |
| `/books` | bookstore shelf | `books:read` |
| `/sales` | placeholder — Phase 4 | `sales:read` |
| `/products` | placeholder — Phase 4 | `products:read` |
| `/users` | team list | `users:read` |
| `/users/:userId` | user details and their activity | `users:read` |
| `/roles` | roles and the permission matrix | `roles:read` |
| `/activity` | workspace audit trail | `activity:read` |
| `/` | redirects to `/dashboard` | — |
| anything else | 404 page | — |

---

## 2. Authentication screens

**Sign in** (`/login`) — email and password, then, when two-step verification is on, a code step that accepts an authenticator-app code or an emailed code, with resend and "use email instead". Everything runs through the `CodeInput` component.

**Forgot password** (`/forgot-password`) — three steps in one screen: request a code, enter the 6-digit code, set a new password. The new password must differ from the current one, and completing it signs out every session.

Both screens share `AuthShell`, the centred branded layout.

---

## 3. Dashboard (`/dashboard`)

**Your workspace** — KPI tiles drawn from the modules the signed-in user can see: team members, active accounts, active today, new this month, demos awaiting a time, open support tickets, newsletter subscribers, books on the website. Tiles for modules the role cannot read are not rendered at all.

**Recent activity** — the latest audit-trail entries, or a clear "Activity is restricted" state for roles without `activity:read`.

---

## 4. Inquiries

The flagship Phase 3 module: several inboxes (general, sales, support, email…), each with its own team and round-robin assignment.

**Overview** (`/inquiries`) — every queue side by side with live counts, open inquiries, follow-ups due and average first response, plus the inbound-email status.

**Inbox** (`/inquiries/:inboxKey`) — the queue table: Inquiry, Inbox, Status, Priority, Assignee, Follow up, Updated. Filters for status, priority, channel, brand, assignee (including "Assigned to me" and unassigned) and "follow-ups due", all held in the URL. New inquiries are logged from a drawer.

**Inquiry detail** (`/inquiries/:inboxKey/:inquiryId`) — the customer card, the conversation (emailed replies with optional cc / bcc, internal notes, logged customer messages), attachments received by email, follow-up scheduling, status and assignee changes, moving the inquiry to another inbox, and the history timeline.

**Inbox settings** — a drawer for managers (`inquiries:manage`): name, description, icon, colour, public visibility as a website contact-form topic, the team, auto-assign, and a "check email now" action that polls the IMAP mailbox and reports what it imported.

The sidebar expands Inquiries into Overview, one entry per inbox, and Customer support, so the whole customer-conversation surface sits in one group.

---

## 5. Demo bookings (`/demos`)

Table of demos — Demo, Product, When, Status, Owner, Received — with KPI tiles for awaiting scheduling, next 7 days, completed and no-show rate, and filters for status, owner and brand.

- **Week agenda** — scheduled demos laid out by day.
- **Booking drawer** — details, members, outcome and notes.
- **Members** — customers, CRM staff and email-only guests in one picker; at least one customer, the first of whom is the main contact. People added later receive the invite without re-emailing everyone.
- **Schedule dialog** — set or move the slot, with duration and location; the customer and every member with an email are notified unless notification is turned off.
- **Transitions** — complete, no-show, cancel (with reason) and reopen.

---

## 6. Orders & deliveries

**List** (`/orders`) — Order, Items, Status, Total, Owner, Placed. KPI tiles: to confirm, to ship, in transit, delivered, balance due. Saved views ("Order views") plus filters for status, payment status, brand, source and owner, and a free-text search. Website orders are badged as such.

**Detail** (`/orders/:orderId`) — order progress, the customer, items, money (subtotal, discount, shipping, tax, total, paid, balance due), the shipping address, linked inquiry or demo, recorded-by, and the history timeline.

Actions on the detail screen:

| Action | What it does |
|---|---|
| **Status** | moves the order along `pending → confirmed → processing → shipped → delivered` within the transitions the server allows; confirming or cancelling can email the customer |
| **Payment** | record amount paid, method, or a refund |
| **Items editor** | add, edit and reorder lines; existing lines keep their identity, and a shipped line cannot be removed |
| **Shipments** | add a shipment with carrier and tracking number (the tracking link is filled in automatically for carriers that have a stable public tracking page), choose which lines and quantities it covers, update its status, notify the customer, copy the tracking number |

---

## 7. Customer support

**Queue** (`/support`) — Ticket, Status, Priority, Assignee, Updated, with KPI tiles for open tickets, unassigned, resolved this week and average first response, and filters for status, priority, topic and brand. Priority sorting is server-ranked, so urgent genuinely comes first.

**Ticket** (`/support/:ticketId`) — subject, customer, brand, product, topic, priority, the conversation (emailed replies, internal notes, logged customer messages), status and assignee changes, and the history timeline. New tickets are opened from a drawer, optionally emailing the customer.

---

## 8. Newsletter (`/newsletter`)

Subscriber table — Subscriber, Status, Source, Subscribed, Unsubscribed — with a growth chart over 7 / 30 / 90 days, tiles for subscribers, new sign-ups, unsubscribed and net growth, a "where subscribers come from" breakdown, filters for status and source, search, CSV export, adding a subscriber by hand, and unsubscribe / resubscribe with a reason.

---

## 9. Articles

**List** (`/articles`) — Article, Status, Category, Published, Read time, Edited; filters for status (including scheduled), category and tag.

**Editor** (`/articles/new`, `/articles/:articleId/edit`) — title, web address (slug) with copy, excerpt, Markdown content with a live preview, cover image upload and alt text, category, tags, and SEO title and description.

**Reader** (`/articles/:articleId`) — the article as the website renders it, using the serif article styles, plus Details and History panels.

**Publishing** — a dialog to publish now, schedule for a future date (the article stays invisible on the website until then), unpublish or archive. Requires `articles:publish`.

---

## 10. Bookstore (`/books`)

The shelf view of published books with search and a status filter, an editor drawer for all book fields (title, subtitle, author, description, language, ISBN, pages, price, buy link, spine colour), cover upload, drag-to-reorder for the website's display order, and publish / unpublish / archive.

---

## 11. Administration

**Users** (`/users`) — Member, Role, Position, Status, Joined, Last active; tiles for team members, active, inactive and joined this month; filters for role, department and status; search; and `N` as the shortcut to add someone.

- **Add user wizard** — personal details, role and access in steps.
- **Edit drawer**, **change role**, **reset password**, **revoke sessions**, **reset two-step verification**, activate / deactivate, delete.
- **Team composition** — role and department distribution.
- **User details** (`/users/:userId`) — profile, last sign-in, signed-in sessions, added-by, and their activity with a scope switch (all / performed / received).

The screen mirrors the server's guard rails: you cannot change your own role or status or delete yourself, and only a Super Admin can manage another Super Admin.

**Roles & permissions** (`/roles`) — the role list with user counts, an access overview, and a drawer to create or edit a role: name, description, colour and the permission matrix (module × action, with wildcards). Built-in roles can be re-tuned but not renamed or deleted; Super Admin is locked; a role in use cannot be deleted.

**Activity log** (`/activity`) — the workspace audit trail with search, activity type and time-range filters, rendered as a timeline with field-level before/after detail.

---

## 12. Personal

**My profile** (`/profile`) — at a glance, personal details (first and last name, email, phone, job title), profile picture upload and removal, password change, and two-step verification: authenticator app (QR plus the key, with copy) and email codes, each with its own setup dialog and a password-confirmed disable.

**My permissions** (`/profile/permissions`) — exactly what the signed-in role can do, module by module, so people can see why an action is unavailable without asking an admin.

---

## 13. Phase 4 placeholders

`/sales` and `/products` are real, permission-guarded routes rendering `ModulePlaceholderPage`, and their sidebar entries are marked "soon". The permissions (`sales:*`, `products:*`) already exist and are already granted to the built-in roles, so when the modules land, access control needs no migration — only the screens and the API endpoints.
