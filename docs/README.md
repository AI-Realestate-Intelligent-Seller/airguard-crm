# CRM documentation

Reference documentation for the AirGuard CRM web app. Each file is also published as a Google Doc in
**Google Drive → Airguard Health → CRM**, for sharing with the team and the client.

| # | Document | Covers |
|---|---|---|
| 01 | [Overview & Architecture](01-overview-and-architecture.md) | what the app covers, the stack, the component → slice → service → API layering, folder map, boot sequence, routing, cross-cutting behaviour |
| 02 | [Setup & Configuration](02-setup-and-configuration.md) | first run, the two environment variables and how the dev proxy differs from a production build, scripts, build output, hosting requirements, troubleshooting |
| 03 | [Design System & UI Kit](03-design-system-and-ui-kit.md) | the Clean Air theme tokens and semantic aliases, typography, elevation and motion, all 30 UI components, the shared record widgets |
| 04 | [Modules & Screens](04-modules-and-screens.md) | the full route table and every screen: what it shows, its filters and its actions |
| 05 | [State Management & API Layer](05-state-management-and-api-layer.md) | the axios instance and token refresh, the API call layer, `createApiThunk` and automatic loading/error state, all 13 slices, the hooks on top |
| 06 | [Permissions & Navigation](06-permissions-and-navigation.md) | the three layers of access control, route guards, the data-driven sidebar, the command palette, permission-aware UI patterns |
| 07 | [Testing, Conventions & Build](07-testing-conventions-and-build.md) | the Vitest setup and current suites, how to write a test here, coding conventions, the release checklist, performance notes |
| 08 | [Work Log — 12 Nov 2026](08-work-log-2026-11-12.md) | everything changed on 12 November 2026 (articles feedback, conversation styling) and the backend changes that affect the CRM |

## Notes

- **No secrets here.** Variables are documented by name and purpose only. Remember that anything prefixed `VITE_` is inlined into the shipped browser bundle, so it must never hold a secret.
- **`src/index.css` is the source of truth for the theme.** The root `README.md` still describes the pre-retheme palette (navy / creme / coral); document 03 describes the live Clean Air theme.
- **Keep these current with the code.** When a screen, slice, endpoint, permission or theme token changes, update the matching document in the same change, then re-upload it to the Drive folder.
