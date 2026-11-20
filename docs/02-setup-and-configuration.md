# CRM — Setup & Configuration

Local development, environment variables, scripts and build output
Document version: 12 November 2026

> **No secrets in this document.** Only variable *names* and their purpose are listed. The CRM is a browser application, so **anything in its environment ends up readable in the shipped bundle** — never put a secret, token or password in a `VITE_*` variable.

---

## 1. Prerequisites

- Node.js 20 or newer
- The CRM API running and reachable (locally: `http://localhost:4000`)
- A CRM account to sign in with (the backend seeds the first Super Admin)

---

## 2. First run

```bash
cp .env.example .env
npm install
npm run dev          # http://localhost:5173
```

Sign in with the admin account created by the backend's seeder. If sign-in fails, check that the API is running and that `GET /api/v1/health` answers.

---

## 3. Environment variables

| Variable | Purpose |
|---|---|
| `VITE_API_PROXY_TARGET` | **development only** — where Vite forwards `/api` requests. Defaults to `http://localhost:4000` when unset. Because the browser then calls the API on its own origin, no CORS configuration is needed while developing. |
| `VITE_API_BASE_URL` | **production builds** — the full base URL of the API, for example the deployed API's `/api/v1` path. When it is unset the app calls `/api/v1` on its own origin. |

### How the two fit together

```
development      browser → http://localhost:5173/api/v1/...  → Vite proxy → VITE_API_PROXY_TARGET
production       browser → VITE_API_BASE_URL/...             → API directly (CORS applies)
```

For a production build, set `VITE_API_BASE_URL` **and** add the CRM's own origin to the backend's `CORS_ORIGINS`, or the browser will block the calls.

Vite inlines `VITE_*` values at build time, so changing one requires a rebuild — not just a restart of the server that hosts the files.

---

## 4. Scripts

| Script | What it does |
|---|---|
| `npm run dev` | Vite dev server on port 5173 with hot module replacement and the `/api` proxy |
| `npm run build` | production build into `dist/` |
| `npm run preview` | serve the built `dist/` locally to check the production bundle |
| `npm test` | Vitest run (jsdom + Testing Library), single pass |
| `npm run test:watch` | Vitest in watch mode |

---

## 5. Build configuration (`vite.config.js`)

| Setting | Value / effect |
|---|---|
| Plugins | `@vitejs/plugin-react`, `@tailwindcss/vite` (Tailwind v4 runs as a Vite plugin — there is no `tailwind.config.js`; the theme lives in `src/index.css`) |
| Alias | `@` → `src/`, so imports are absolute and move-safe |
| Dev server | port 5173, `/api` proxied to `VITE_API_PROXY_TARGET` with origin rewriting |
| Test environment | jsdom, globals enabled, `src/test/setup.js` as the setup file, CSS processing off for speed |

---

## 6. Build output and hosting

`npm run build` produces a static bundle in `dist/`:

- `dist/index.html` plus hashed assets in `dist/assets/`
- route-level code splitting means each screen is its own chunk, downloaded on first visit

Hosting requirements:

1. **Serve the files statically** (any static host or CDN).
2. **Single-page-app fallback** — unknown paths must return `index.html`, otherwise a refresh on `/orders/123` 404s.
3. **`VITE_API_BASE_URL` set at build time** for the environment being built.
4. **The CRM origin listed in the backend's `CORS_ORIGINS`.**

The project targets Vercel, per the delivery plan, which satisfies points 1 and 2 by default for a Vite project.

---

## 7. Troubleshooting

| Symptom | Likely cause |
|---|---|
| Sign-in fails with a network error in development | the API is not running, or `VITE_API_PROXY_TARGET` points at the wrong port |
| Everything 401s and bounces to `/login` | the access token expired and the refresh call failed — the refresh token is gone or revoked; sign in again |
| CORS errors in a deployed environment | the CRM's origin is missing from the backend's `CORS_ORIGINS`, or `VITE_API_BASE_URL` was not set at build time |
| A refresh on a deep link 404s | the host is missing the SPA fallback to `index.html` |
| Dropdowns show raw values instead of labels | `GET /meta` did not load; the option lists come from the server |
| A new environment variable has no effect | `VITE_*` values are inlined at build time — rebuild |
