# Finance Dashboard

🇬🇧 **English** | [🇷🇺 Русский](README.ru.md)

An enterprise-style finance dashboard built with **Angular 22**: an Nx monorepo with an Angular
shell and two independently served micro-frontends on **Native Federation**, zoneless signals-only
UI (no NgRx observables, no Zone.js), six hand-written chart widgets, and a NestJS + Prisma API
whose OpenAPI spec generates the typed client the browsers use. The markets page adds live public
data on top: official CBR rates, downloaded history, CoinGecko candles, and a committed snapshot
for offline use. Money is integer kopecks end to end; auth is JWT access + rotating hashed refresh
tokens with role guards.

[![CI](https://github.com/ramach05/finance-dashboard/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/ramach05/finance-dashboard/actions/workflows/ci.yml)
[![Deploy to GitHub Pages](https://github.com/ramach05/finance-dashboard/actions/workflows/deploy-pages.yml/badge.svg?branch=main)](https://github.com/ramach05/finance-dashboard/actions/workflows/deploy-pages.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Live demo](https://img.shields.io/badge/demo-open-brightgreen)](https://ramach05.github.io/finance-dashboard/)
[![Live data](https://img.shields.io/badge/live%20data-CBR%20%2B%20CoinGecko-4f46e5)](#markets--live-data)
[![Node](https://img.shields.io/badge/node-%E2%89%A5%2022-3c873a)](.nvmrc)
[![pnpm](https://img.shields.io/badge/pnpm-10.15-orange)](package.json)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6)](tsconfig.base.json)
[![Tests](https://img.shields.io/badge/tests-125%20Vitest%20%2B%2020%20Playwright-brightgreen)](#testing)
[![Angular](https://img.shields.io/badge/Angular-22%20zoneless%20%2B%20signals-DD0031)](apps/shell)
[![Nx](https://img.shields.io/badge/Nx-24-143055)](nx.json)

**Live demo:** [ramach05.github.io/finance-dashboard](https://ramach05.github.io/finance-dashboard/)
The shell and both micro-frontends ship as static files, and a browser backend answers the API. Sign
in as `finance@finance.local` for full access or `viewer@finance.local` for read-only, password
`DemoPass123!`. Fixtures span 12 months and about a hundred transactions; anything you create lives
in the tab's `sessionStorage`. The rates page calls public APIs straight from the browser and falls
back to a committed snapshot when the network is blocked.

## Demo

<img src="docs/demo.gif" alt="Demo: login, dashboard, dark theme, analytics range, live currency rates, correlation matrix, BTC candles and transaction filters" width="780" loading="lazy" />

A 30-second tour recorded from the production build with Playwright. The [MP4 version](docs/demo.mp4)
is smaller and sharper than the GIF.

**Try it in the demo**

1. Sign in with the finance account and switch the theme in the sidebar. The choice survives a reload.
2. Open **Analytics**, change the window from 12 to 3 months, hover the bars.
3. Open **Markets**: toggle currencies, change the range, hover the BTC candles.
4. Filter **Transactions** by type, then open **Accounts** and run a transfer.
5. Sign out and enter as the viewer. Every write action disappears, and the API rejects it with 403.

**Contents**: [Demo](#demo) · [Screens](#screens) · [Why this project](#why-this-project) ·
[Highlights](#engineering-highlights) · [Features](#features) · [Markets & live data](#markets--live-data) ·
[Architecture](#architecture) · [Module federation runtime](#module-federation-runtime) ·
[Stack & why](#stack--why) · [Auth & security](#auth--security) · [Domain model](#domain-model) ·
[Performance](#performance) · [Testing](#testing) · [CI](#ci) · [Quick start](#quick-start) ·
[Development](#development) · [Trade-offs](#trade-offs--why-not-x) · [Known limitations](#known-limitations) ·
[Roadmap](#roadmap) · [Author](#author)

## Screens

| Dashboard | Dashboard, dark theme |
| --- | --- |
| ![Dashboard with balance cards, income and expense bars, net worth chart](docs/screenshots/dashboard.png) | ![The same dashboard in the dark theme](docs/screenshots/dashboard-dark.png) |
| **Cash flow analytics (remote)** | **Category breakdown (remote)** |
| ![Cash flow and net worth charts served by the analytics remote](docs/screenshots/analytics-cashflow.png) | ![Category pie chart and share list served by the analytics remote](docs/screenshots/analytics-categories.png) |
| **Transactions (remote)** | **Transfer dialog** |
| ![Server-side paginated transaction table with filters](docs/screenshots/transactions.png) | ![Transfer form of the accounts remote](docs/screenshots/transfer-dialog.png) |
| **Markets: rates, chart, correlation** | **Markets, dark theme** |
| ![Official currency rates, indexed chart and correlation matrix](docs/screenshots/markets.png) | ![The markets page in the dark theme](docs/screenshots/markets-dark.png) |
| **Savings goals** | **Login** |
| ![Savings goals with progress bars](docs/screenshots/goals.png) | ![Login screen with demo accounts](docs/screenshots/login.png) |
| **Dashboard on a phone** | **Transactions on a phone** |
| ![Mobile dashboard with cards, charts and transaction cards](docs/screenshots/dashboard-mobile.png) | ![Mobile transaction list rendered as cards](docs/screenshots/transactions-mobile.png) |
| **Markets on a phone** | |
| ![Mobile markets page with rate cards](docs/screenshots/markets-mobile.png) | |

Every image comes from a production build: `pnpm run docs:screenshots` runs the same Playwright
browser against the served bundles ([scripts/capture-screenshots.mjs](scripts/capture-screenshots.mjs)),
so a screenshot cannot drift from the app silently. The script supports both the API build and the
hash-routed demo (`E2E_HASH=1`), and captures desktop and mobile frames.

## Why this project

My first production-grade app on **Angular**, written after years of React and Module Federation in
production: the stack is deliberately Angular-native — standalone components, signals with
SignalStore, zoneless change detection, typed reactive forms — rather than React habits carried over.
The NestJS + Prisma API behind it keeps the fullstack bar: rotating refresh tokens, role guards, an
OpenAPI-typed client, 125 unit + 20 e2e tests gating every merge. The markets page adds a different
kind of work: public APIs without keys, caching and fallbacks that have to survive a flaky network.

## Engineering highlights

- **Three independently deployable Angular apps.** `shell` owns the router, layout, auth, dashboard
  and markets; `analytics` and `accounts` are remotes exposing a `routes` export. The shell loads
  them with `loadChildren` + `loadRemoteModule`, and each remote still boots standalone on its port.
- **Zoneless signals end to end.** No `zone.js` polyfill, no NgRx observables: state lives in
  `@ngrx/signals` SignalStores, inputs are `input()`/`model()`, templates use `@if`/`@for`, and
  every component is `OnPush` + standalone. Charts re-render from signal reads, not from change
  detection ticks.
- **Six chart widgets without a charting framework.** `libs/charts` renders SVG through
  `d3-selection` with its own pure scale helpers (`linearScale`, `niceTicks`, `bandPositions`,
  `pieLayout`) that are unit-tested independently of Angular: line, bars, pie, candlesticks,
  a heatmap and a sparkline. Series carry money in minor units; only the axis formatter turns them
  into currency.
- **Navigation that does not wait for the network.** After login the shell prefetches both remotes
  and its own lazy pages, the menu shows a pending state, and a thin progress bar marks the rare
  slow transition. On a throttled connection the first click dropped from 1.8 s to 0.10–0.27 s.
- **Public data with a fallback chain.** CBR rates, jsDelivr history and CoinGecko candles are
  requested directly from the browser, cached in memory and `localStorage`, and replaced by a
  committed snapshot when a source is down. The page stays usable offline.
- **One contract from Postgres to the table row.** Prisma schema → NestJS DTOs with `class-validator`
  → Swagger → `libs/api-client/src/openapi.json` → `openapi-typescript` generated `schema.d.ts`
  (committed). CI regenerates it and fails on any drift.
- **Boundaries are linted, not documented.** `@nx/enforce-module-boundaries` with tag constraints
  (`type:domain`, `type:util`, `type:api`, `type:ui`, `type:charts`, `type:feature`, `type:app`,
  `type:server`, plus `scope:*`) makes `ui → api-client` or `analytics → shell` imports a lint error.
- **Money is never a float.** Amounts are integer kopecks (`amountMinor`, `balanceMinor`);
  formatting happens in `libs/utils` with `Intl.NumberFormat('ru-RU')`, parsing goes through
  `parseAmountToMinor`, so `12.34`, `12,34` and `12.345` all have one defined outcome.

## Features

- **Auth**: email + password login, access token (15 min) + refresh token (14 days) with rotation
  and server-side revocation, two seeded demo users with different roles.
- **Overview dashboard**: total balance, month income/expense/delta, 12-month income vs expense
  bars, net-worth area chart, expense share by category, last transactions.
- **Analytics remote** (`/analytics/cashflow`, `/analytics/categories`): selectable 3/6/12 month
  window, cash-flow and net-worth charts, category pie chart with 30/90/365-day period.
- **Accounts remote** (`/accounts/accounts`, `/accounts/transactions`): account cards with balances,
  server-side paginated and sortable transaction table, filters by type/account/category with reset,
  add-transaction and transfer dialogs with typed reactive forms.
- **Savings goals** with progress bars.
- **Markets** (`/markets`): official CBR rates for eight currencies with the daily change and 30-day
  sparklines, an indexed multi-line chart for 1/3/12 months, an 8×8 correlation heatmap, a currency
  converter, BTC/ETH quotes and a BTC candlestick chart for 7/30 days.
- **Responsive shell**: permanent sidebar on desktop, slide-over menu on mobile, one container for
  header and content, a centered 1920px app frame on ultra-wide screens, and transaction tables that
  turn into cards on narrow screens.
- **Section tabs**: "Transactions / Accounts" and "Cash flow / Categories", so every remote page is
  reachable from the UI instead of only by URL.
- **URL as state**: filters, sorting, page and analytics periods live in query params, survive a
  reload and work with the browser back button; transaction search is debounced.
- **Loading without blank screens**: prefetched routes, a pending menu item, a route progress bar,
  skeletons that match the final composition, and busy bars over stale data while it refreshes.
- **Stores with a short memory**: dashboard and analytics keep a 60 s cache and invalidate it through
  one `DataRefreshService` counter after a mutation; markets caches for 5 minutes.
- **Light/dark theme** (PrimeNG Aura preset with the brand indigo and `darkModeSelector: '.dark'`),
  persisted choice, system preference as the default, applied before the first paint so the login
  page never flashes light.
- **Accessibility**: skip link, labelled icon buttons, table `scope`/`caption`, hidden data tables
  behind charts, visible focus, ARIA on menus, progress bars and filters.
- **Roles**: `FINANCE` can create transactions and transfers, `VIEWER` gets read-only UI (write
  actions are not rendered and the API rejects them with 403).

## Markets & live data

No keys and no backend proxy: the demo is static, so the page talks to public endpoints that allow
CORS. A small snapshot is committed as the last line of defence.

| Source | What it provides | Cadence | Cache |
| --- | --- | --- | --- |
| [`cbr-xml-daily.ru`](https://www.cbr-xml-daily.ru/) | official RUB rates for 8 currencies, nominal and previous value | once a day, around 11:30 MSK | page store 5 min, request timeout 9 s |
| [`@fawazahmed0/currency-api`](https://github.com/fawazahmed0/currency-api) on jsDelivr | daily RUB cross-rates for history, sparklines and correlation | once a day | one file per day in `localStorage` for 7 days, `latest` for 1 hour |
| [CoinGecko](https://www.coingecko.com/en/api) public API | BTC/ETH price with 24 h change, BTC OHLC candles | about once a minute | page store 5 min, quotes refresh every minute while the page is open |
| `libs/market/src/lib/fx-snapshot.ts` | committed fallback: 8 rates, 29 days, 60 candles | on demand, `pnpm run fx:snapshot` | none, it ships with the bundle |

The fallback chain is the same for every request: live fetch, then the day cache, then the snapshot.
A badge names the source and the date, so stale data is visible instead of silent. The correlation
matrix is computed from daily log returns of the downloaded series; the chart indexes every currency
to 100 at the start of the period, because comparing ruble levels of different currencies says
nothing. Transactions are not involved here: this page is about external data, not about the user's
balance.

The fixtures are honest about limits. CBR publishes fiat once a day, so there is no intraday tick
without a keyed provider. CoinGecko's free tier rate-limits bursts, and the page falls back to the
snapshot; the browser may still log a network error. One historical day can be missing on the CDN,
and the series skips it.

## Architecture

```
apps/shell      Angular standalone, zoneless, PrimeNG + Tailwind  (host, port 4200)
  ├─ login, layout, dashboard, goals, markets owned by the shell
  ├─ /analytics/**  ── loadRemoteModule ──┐   remote routes, prefetched after login
  └─ /accounts/**   ── loadRemoteModule ──┐│
apps/analytics  remote (port 4201) ◄──────┘│   exposes ./ROUTES
apps/accounts   remote (port 4202) ◄───────┘   exposes ./ROUTES
libs/           domain-models · utils · ui · charts · market · api-client
apps/api        NestJS 12 + Prisma 6 + PostgreSQL 16, Swagger at /api/docs
```

```mermaid
flowchart LR
  Shell[Angular shell] -->|prefetch after login| Analytics[analytics remote]
  Shell -->|prefetch after login| Accounts[accounts remote]
  Shell --> Markets[markets page]
  Markets -->|current rates| CBR[(cbr-xml-daily.ru)]
  Markets -->|daily history| CDN[(currency-api on jsDelivr)]
  Markets -->|quotes and candles| CG[(CoinGecko)]
  Markets -->|on failure| Snapshot[committed snapshot]
  Markets --> Cache[(localStorage day cache)]
```

Dependency direction is one-way and lint-enforced: `apps → libs`, and inside `libs` only
`ui/charts/market/api-client → utils → domain-models`. No lib imports an app, no remote imports
another remote. State is not shared: each app builds its own stores and talks to the API through
`libs/api-client`.

### Module federation runtime

Native Federation is used at runtime rather than at bundle time:

1. Each app has a `federation.config.mjs` listing shared packages (`@angular/*`, `rxjs`, `primeng`,
   `@ngrx/signals`) as singletons with `strictVersion` and `requiredVersion: 'auto'`, derived from
   `package.json`. `@angular/*` and `primeng` share secondary entry points too
   (`includeSecondaries: { keepAll: true }`). PrimeNG keeps the generated theme in module state, so a
   remote that pulled in its own copy of `primeng/*` rendered its controls without any `--p-*`
   variables, that is, without styling.
2. `nx build <app>` first runs `native-federation:build`, which emits `remoteEntry.json` and
   per-file shared metadata instead of a single webpack container.
3. The shell's `main.ts` calls `initFederation('/assets/federation.manifest.json')` before
   bootstrapping. The manifest maps `analytics → http://localhost:4201/remoteEntry.json` and
   `accounts → http://localhost:4202/remoteEntry.json`.
4. `es-module-shims` (polyfill listed in `polyfills`) provides import maps in browsers without native
   support, so a remote is resolved through an import map at runtime.
5. Because shared Angular is a strict singleton, a remote loaded into the shell reuses the shell's
   injector, change detection and theme. The same remote opened on its own port creates its own root
   context: `remoteProviders()` in `libs/ui` gives it PrimeNG, HTTP and `MessageService`.
6. The shell warms `./ROUTES` of both remotes after login, and each remote imports its two pages
   directly into that entry. One prefetched request set, no per-page round trip on the first click.

## Stack & why

| Choice | Why |
| --- | --- |
| Nx 24 + pnpm | one task graph for 11 projects, cached lint/typecheck/test/build, `--affected` ready |
| Angular 22, standalone, signals, zoneless | current major, no `NgModule` boilerplate, fine-grained reactivity without Zone.js |
| `@ngrx/signals` SignalStore | declarative stores with `withComputed`/`withMethods`, no effects/observables layer |
| Native Federation (`@angular-architects` 22) | Nx 24 removed the `@nx/angular` host/remote generators; native-federation works with the esbuild application builder and needs no bundler lock-in |
| PrimeNG 21 + Tailwind 4 | accessible components with the Aura preset and dark mode selector; Tailwind for layout utilities, `@custom-variant dark` wired to the same `.dark` class |
| own D3 charts | chart libraries own the design; typed scale math plus `d3-selection` give exact control and unit-testable pure functions |
| NestJS 12 + Prisma 6 | modular server with guards, pipes and Swagger decorators; Prisma gives a typed data layer and real migrations |
| OpenAPI → `openapi-typescript` | the committed generated `schema.d.ts` is the client's compile-time contract |
| Vitest (+ Playwright in CI) | one runner for Node libs, Nest specs and Angular specs via `@analogjs/vitest-angular` |

## Auth & security

- Passwords: `scrypt` from `node:crypto` with a per-user salt, compared in constant time.
- Access token: JWT HS256, 15 minutes, sent as `Authorization: Bearer`.
- Refresh token: 40-byte random opaque string; only its SHA-256 hash is stored. Refresh rotates the
  token and revokes the presented one; reuse of a revoked token returns 401 and the client clears its
  session. `POST /auth/logout` revokes the token server-side.
- The client (`ApiClient`) single-flights concurrent refreshes and replays the original request once
  with the new token, so a burst of parallel 401s produces exactly one refresh call.
- Roles: `JwtAuthGuard` verifies the token, `RolesGuard` + `@Roles('FINANCE')` gate every mutation;
  reads are available to both roles.
- Input validation through a global `ValidationPipe` (`whitelist`, `forbidNonWhitelisted`), DTOs use
  `class-validator` limits, Prisma parameterizes every query, and CORS is limited to the three
  frontend origins from `CORS_ORIGINS`.
- Demo passwords are hard-coded in the seed and hinted on the login page: the dataset is fully
  synthetic, so the credentials guard nothing real.

## Domain model

`User (role VIEWER | FINANCE)` → `Account (CURRENT | SAVINGS | CREDIT | INVESTMENT, balanceMinor)`
→ `Transaction (DEBIT | CREDIT | TRANSFER, amountMinor, account, counterAccount?, category?)`,
plus `Category (INCOME | EXPENSE | TRANSFER)` and `SavingsGoal`. A transfer is a single row with
`counterAccountId`, applied as a delta to both accounts in one Prisma transaction. Cash-flow analytics
exclude transfers; net worth treats them as zero-sum, so moving money never invents income. Analytics
endpoints (`/analytics/overview`, `/cash-flow`, `/categories`, `/net-worth`) run grouped SQL over the
last N months. The seed generates ~900 transactions across 12 months for two users with a
deterministic PRNG, so charts and tests are reproducible.

## Performance

Measured in Chromium with 1.2 Mbps, 150 ms latency and 4× CPU throttling against the production demo:

| Interaction | Before prefetch | Now |
| --- | --- | --- |
| First click on Analytics | 1.8 s | 0.10–0.27 s |
| First click on Transactions | 2.8 s | 0.13–0.26 s |
| Revisit within the cache window | full request set | no requests |
| Markets: rate cards / full history (local, no throttle) | | 0.22 s / 0.54 s |

The first click is fast because both remotes and their pages are already in memory: the shell warms
`./ROUTES` in idle time after login, skipping the warm-up on `saveData` and 2G. The chart pages only
pay for data, not for code, and the markets page paints rate cards before history arrives: rates are
the first request, while the 29 daily files load in the background with a concurrency limit of six.

## Testing

125 Vitest tests across 10 projects, all runnable offline with the data layer mocked:

| Project | Tests | What is covered |
| --- | --- | --- |
| `api` | 43 | password hashing, JWT guard, roles guard, DTO mapping, transaction/transfer rules, analytics pure helpers |
| `charts` | 24 | scale math, axis padding, D3 DOM output of six widgets, sparkline and candlestick geometry, heatmap cells |
| `api-client` | 12 | bearer flow, error mapping, single-flight refresh + replay, session clearing, query building, `AuthStore`, demo roles and write guard |
| `utils` | 11 | money formatting and parsing, month and date labels, edge cases |
| `shell` | 7 | dashboard and goals stores (success and failure), `authGuard`/`anonGuard` redirects |
| `domain-models` | 3 | signed amount rules |
| `analytics` | 4 | analytics store loading, range change, period window, error state |
| `accounts` | 5 | transactions store: init, page reset on filter change, category split, transfer refresh, mutation errors |
| `ui` | 3 | `StatCardComponent` rendering, theme toggle and persistence |
| `market` | 13 | CBR parsing with nominals and deltas, currency-api day parsing, history sampling, Pearson correlation, snapshot integrity |

`@fd/api-client/testing` provides `createFakeApiClient`, so specs inject the real `ApiClient` token
with stubbed methods instead of patching `fetch`.

Twenty Playwright tests in three spec files (`apps/e2e`) cover login success and failure, dashboard
charts and categories, goals, both remotes loading in the shell, range switching, a real transfer and
filter reset. `layout.spec.ts` guards the UI regressions: no horizontal scroll at 360/390/768/1280/1920/3840,
four KPI columns, the centered 1920 frame on ultra-wide, route titles, the mobile menu, theme after
reload, the viewer role, category options following the transaction type, filters in the URL,
dark-theme contrast, the markets page built from the snapshot, and a clean console. They run in CI
against production builds served by `scripts/e2e-server.mjs` with a live seeded PostgreSQL.

```bash
pnpm run test              # all unit tests, offline
pnpm exec nx run e2e:e2e   # needs: pnpm run build, postgres + API + scripts/e2e-server.mjs
```

## CI

[`ci.yml`](.github/workflows/ci.yml) runs on every push and pull request:

1. **quality** — `pnpm install --frozen-lockfile`, `prisma generate` + `prisma validate`, lint,
   typecheck, unit tests, production build, then regenerate the OpenAPI document and the generated
   client and fail on any `git diff`.
2. **e2e** (needs quality) — PostgreSQL 16 service, `prisma migrate deploy` + seed, production build,
   API and the three static servers started by `scripts/start-services.mjs`, `/health` and
   `remoteEntry.json` polled until ready, then Chromium Playwright run with the HTML report uploaded
   as an artifact.
3. Every command step runs through `scripts/run-step.mjs`, which keeps its own log file, and a failing
   job opens an issue containing those logs. CI output stays readable without Actions log access.

[`deploy-pages.yml`](.github/workflows/deploy-pages.yml) builds the three frontends on every push to
`main`, assembles them into the GitHub Pages layout and publishes the demo.

## Quick start

Requirements: Node ≥ 22, pnpm 10, Docker for PostgreSQL.

```bash
pnpm install
cp .env.example .env
docker compose up -d postgres
pnpm run api:migrate && pnpm run api:seed
pnpm exec nx serve api        # API on :3000, Swagger on /api/docs
pnpm exec nx serve shell      # shell on :4200
pnpm exec nx serve analytics  # analytics remote on :4201
pnpm exec nx serve accounts   # accounts remote on :4202
```

Open <http://localhost:4200> and sign in with `finance@finance.local` / `DemoPass123!` (full access)
or `viewer@finance.local` / `DemoPass123!` (read-only).

One `.env` at the repository root feeds the Prisma CLI, the API and the OpenAPI export. Each dev
server proxies `/api` to the API on port 3000 (`apps/*/proxy.conf.json`), so the browser only ever
talks to its own origin and the apps share the API base URL `/api` in development and production.
Hosts in scripts and configs are written as `127.0.0.1` on purpose: `localhost` can resolve to IPv6
first, and then a server bound to IPv4 only answers for one name while the real API is unreachable.
`API_PORT`, `SHELL_PORT`, `ANALYTICS_PORT` and `ACCOUNTS_PORT` move those ports when another process
already owns one; `scripts/start-services.mjs` passes them to the API, the static servers and its own
readiness checks.

## Development

```bash
pnpm run lint          # nx run-many -t lint (11 projects, boundary rules included)
pnpm run typecheck     # tsc --noEmit for every project
pnpm run test          # Vitest everywhere, no database needed
pnpm run build         # production builds for the three frontends and the API
pnpm run api:openapi   # regenerate libs/api-client/src/openapi.json from Nest decorators
pnpm run api:client    # regenerate generated/schema.d.ts from that document
pnpm run api:validate  # prisma validate
pnpm run fx:snapshot   # refresh the committed currency fallback
pnpm run docs:screenshots  # regenerate docs/screenshots from the served build
pnpm run docs:demo     # record docs/demo.gif and docs/demo.mp4
pnpm run docs:all      # both at once
```

Screenshots and the demo expect a served build. Point them at the demo with
`E2E_BASE_URL=http://127.0.0.1:8100/finance-dashboard/ E2E_HASH=1`, and set
`PLAYWRIGHT_CHROMIUM_EXECUTABLE` when the installed Playwright browser version differs from the one
`@playwright/test` expects.

Project map: `apps/shell`, `apps/analytics`, `apps/accounts`, `apps/api`, `apps/e2e`,
`libs/{domain-models,utils,ui,charts,market,api-client}`.

## Trade-offs & why not X

- **Rates straight from the browser, no proxy.** The demo is static, so the page calls
  `cbr-xml-daily.ru` for official fiat rates and `coingecko.com` for crypto; both allow CORS and need
  no key. History comes from the `currency-api` package on jsDelivr, one small file per day cached in
  `localStorage`, because the CBR archive answers one request per day and rate-limits a burst of
  thirty. A committed snapshot is the last fallback, so the page and the tests work offline.
- **Remote pages are imported eagerly inside each remote's `./ROUTES`.** A remote exposes one entry,
  so the shell can prefetch it, but a lazy `loadComponent` inside that entry still costs a network
  round trip on the first click. Each remote has two pages, so bundling them with the routes keeps
  first navigation at ~0.1 s after prefetch while the login screen stays untouched.
- **One shared Tailwind entry instead of copies per app.** `libs/ui/src/styles/app.css` is imported by
  the shell and both remotes, so a standalone remote gets the same tokens and utilities. Sources are
  listed explicitly: Tailwind's auto-detection honours `.gitignore`, and `src/app/pages` once fell out
  of a production build when the demo artifact was ignored as `pages/`.
- **System font stack instead of downloading Inter.** The CSS claimed Inter but shipped no files, so
  the browser used the system stack anyway. Declaring it removes two network requests and avoids a
  font swap on first paint.
- **Native Federation shim mode stays.** The runtime creates the import map after the first module
  loads, so the polyfill is required; the price is more requests on a cold demo load. That is the
  deliberate trade: runtime federation and SSR do not combine.
- **Native Federation instead of the modern Nx MFE API.** Nx 24 dropped the `@nx/angular:host`/`:remote`
  generators, and the replacement federation package targets React/Angular with a different setup.
  Native Federation 22 matches Angular 22 and the esbuild builder, and its `init` schematic produced
  working `build`/`serve` targets: chosen for a working, documented variant rather than an
  aspirational one.
- **CSR only, no SSR.** A federation runtime that resolves remotes through an import map in the
  browser does not compose with Angular SSR/prerendering: the server bundle would need every remote
  available at build time, which defeats independent deployment. SSR is on the roadmap behind a
  shell-only gate.
- **Custom auth instead of Passport.** Two grant types and two roles do not need Passport's strategy
  indirection; `@nestjs/jwt` with two small guards keeps the dependency surface and the failure modes
  visible.

## Known limitations

- Fiat rates are official daily values; there is no intraday tick without a keyed provider.
- CoinGecko's free tier rate-limits bursts, so crypto can fall back to the snapshot and log a network
  error in the console.
- A historical day may be missing on the CDN; the chart skips that point instead of inventing it.
- The demo stores created transactions in `sessionStorage`, so a new tab starts from the fixtures.

## Roadmap

- [ ] Intraday FX through a keyed provider behind the API, with a WebSocket channel.
- [ ] More currencies, a portfolio view and conversion of the user's balances.
- [ ] SSR for the shell route tree with remotes kept client-only.
- [ ] Budgets/categories CRUD behind the `FINANCE` role.
- [ ] Playwright component tests for the chart widgets.
- [ ] OpenTelemetry traces in the API and a slow-query budget test.

## License

MIT — see [LICENSE](LICENSE).

## Author

Roman Kovalenko — [GitHub @ramach05](https://github.com/ramach05) ·
[Telegram @ramach05](https://t.me/ramach05)
