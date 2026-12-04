<div align="center">

# INATrace v2

**English** · [Español](README.es.md)

**A new web interface for [INATrace](https://github.com/agstack/inatrace-backend), the open-source traceability platform for agricultural supply chains. It is built on the existing backend and leaves it unchanged.**

[![CI](https://github.com/reiterstahl/inatrace-v2/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/reiterstahl/inatrace-v2/actions/workflows/ci.yml)
![License: MPL 2.0](https://img.shields.io/badge/license-MPL%202.0-brightgreen)
![Status](https://img.shields.io/badge/screens-100%25%20migrated-1f6f4a)

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![TanStack](https://img.shields.io/badge/TanStack-Router%20%2B%20Query-FF4154?logo=reactquery&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![MapLibre](https://img.shields.io/badge/MapLibre%20GL-6-396CB2?logo=maplibre&logoColor=white)
![i18next](https://img.shields.io/badge/i18next-ES%20%C2%B7%20EN%20%C2%B7%20DE%20%C2%B7%20RW-26A69A?logo=i18next&logoColor=white)

![Vitest](https://img.shields.io/badge/Vitest-163%20tests-6E9F18?logo=vitest&logoColor=white)
![Playwright](https://img.shields.io/badge/Playwright-desktop%20%2B%20mobile-2EAD33?logo=playwright&logoColor=white)
![MSW](https://img.shields.io/badge/MSW-mock%20mode-FF6A33?logo=mockserviceworker&logoColor=white)
![OpenAPI](https://img.shields.io/badge/client-generated%20from%20OpenAPI-6BA539?logo=openapiinitiative&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-unprivileged%20nginx-2496ED?logo=docker&logoColor=white)
![pnpm](https://img.shields.io/badge/pnpm-9-F69220?logo=pnpm&logoColor=white)

<img src="docs/capturas/en/inicio.png" alt="INATrace v2 home: greeting and modules" width="860">

</div>

---

## Contents

- [What it is](#what-it-is)
- [Previews](#previews)
- [What changes from the current interface](#what-changes-from-the-current-interface) · [before and after, with screenshots](docs/BEFORE-AND-AFTER.md)
- [Status by module](#status-by-module)
- [Features](#features)
- [Architecture](#architecture)
- [Technology](#technology)
- [Repository layout](#repository-layout)
- [Getting started](#getting-started)
- [Configuration](#configuration)
- [Scripts](#scripts)
- [Tests](#tests)
- [Deployment](#deployment)
- [Security](#security)
- [Contributions to the original project](#contributions-to-the-original-project)
- [Technical decisions](#technical-decisions)
- [Documentation](#documentation)
- [License and credits](#license-and-credits)

---

## What it is

INATrace v2 is a new web interface for INATrace, built in React, that covers **every screen** of the
current one (the Angular one). It talks to the **same Java/Spring backend without modifying it**, so
it goes in front of an existing instance with no data migration.

The switch can be gradual: a proxy splits the routes on a single domain, both interfaces share one
session and they can **run side by side** for as long as needed. When the time comes, the proxy
retires the current interface and every old link (including QR codes already printed) leads to its
v2 equivalent.

It began as an independent initiative by Rolando QR. The full plan is
in [docs/PLAN.md](docs/PLAN.md) and the detailed status of each phase is in
[docs/AVANCE.md](docs/AVANCE.md) (in Spanish). Current version: **2.0.18**.

## Previews

> Screenshots of **mock mode** (fictitious data, no backend). Regenerate them with
> `CAPTURAS_IDIOMA=en pnpm capturas`.

<table>
  <tr>
    <td width="50%"><img src="docs/capturas/en/productores-mapa.png" alt="Farmers on the map"><br><sub><b>Farmers on the map</b>: list or map view with catalog layers, no Mapbox token needed.</sub></td>
    <td width="50%"><img src="docs/capturas/en/productor-parcelas.png" alt="Farmer profile"><br><sub><b>Farmer profile</b>: personal details, farm, plots, QR card, deliveries and payments.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/capturas/en/entregas.png" alt="Deliveries list"><br><sub><b>Deliveries</b>: filters, outstanding balance, bulk delivery and Excel export.</sub></td>
    <td><img src="docs/capturas/en/trazabilidad.png" alt="Batch traceability"><br><sub><b>Traceability</b>: where a batch comes from, with its processes and source deliveries.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/capturas/en/tablero.png" alt="Stock dashboard"><br><sub><b>Dashboard</b>: deliveries and processing yield by period, with a table view and export.</sub></td>
    <td><img src="docs/capturas/en/tablero-oscuro.png" alt="Dashboard in dark mode"><br><sub><b>Dark mode</b>: across the whole interface, with chart colors validated in both themes.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/capturas/en/etiqueta.png" alt="Label editor"><br><sub><b>Labels</b>: what the public page shows, field by field, plus preview, batches, feedback and statistics.</sub></td>
    <td><img src="docs/capturas/en/administracion.png" alt="Company administration"><br><sub><b>Administration</b>: the instance's companies, users and value chains, depending on the role.</sub></td>
  </tr>
</table>

<table>
  <tr>
    <td width="33%" align="center"><img src="docs/capturas/en/vitrina-celular.png" alt="Public product page on a phone" width="260"><br><sub><b>Public product page</b> opened by the printed QR code, on a phone.</sub></td>
    <td width="33%" align="center"><img src="docs/capturas/en/entregas-celular.png" alt="Deliveries on a phone" width="260"><br><sub><b>Deliveries on a phone</b>: tables become cards.</sub></td>
    <td width="34%" valign="top">
      <b>Built for phones</b><br><br>
      Every screen is also tested at phone width (390 px). An automated test visits <b>every</b>
      screen and fails if any of them becomes wider than the window.
    </td>
  </tr>
</table>

## What changes from the current interface

> 📸 **[Before and after](docs/BEFORE-AND-AFTER.md):** the same screens, with the same data, in the current
> interface and in v2. On a phone, the public product page downloads **81% less** (1,129 KB vs 5,909 KB) and
> **86% less JavaScript**, measured against the INATrace 3.0.0-rc.2 interface (Angular 22).

| | Current interface (v1) | INATrace v2 |
|---|---|---|
| **Technical base** | Angular 10 + Node 14 up to INATrace 2.x, out of support with no security updates. Since 3.0.0-rc.2 (19.11.2026), Angular 22 + Node 26 | React 19, Vite 8 and TypeScript 6, all currently supported |
| **API client** | Generated; in 2.x, out of date with the backend (obsolete and missing operations) | Regenerated from the running backend's OpenAPI spec: an API change breaks the build, not the screen |
| **Design** | The original design | New design system, mobile first, with light and dark modes |
| **Maps** | Mapbox (needs a token) | MapLibre, with catalog layers, plot drawing and computed area, no token |
| **Errors** | Generic messages in several cases | The cause is explained in the interface language (for example, why something cannot be deleted) |
| **Public product page (QR)** | Part of the full application | Loads on its own, without forms or editing maps, with the same URLs and the same visit tracking |
| **Permissions** | Some rules are only enforced on screen (H29) | Each role is respected in the interface, and the backend fix is now upstream ([#129](https://github.com/agstack/inatrace-backend/pull/129)) |
| **Getting started** | A first-steps checklist to set up a new company (product, facility, processing action, farmers) | An optional tour on first login that says what each thing used to be called in the previous interface, and a help mode with explanations on every screen. The first-steps checklist is not in v2 yet |

## Status by module

| Module | Status |
|---|---|
| Foundations: shared session, API client, design, languages, CI | ✅ |
| Public product page (QR) | ✅ |
| Farmers, collectors and plots | ✅ |
| Stock: deliveries, processing, payments, orders, traceability, dashboard and Beyco | ✅ (Beyco not yet tested against a real account) |
| Products, labels, batches, feedback, statistics and knowledge base | ✅ |
| Company: profile, users, facilities, processing actions and customers | ✅ |
| Administration: companies, users and value chains | ✅ |
| System catalogs and settings (types, currencies, settings, map layers, certifications, conversion factors) | ✅ |
| Account: sign-in, sign-up, email confirmation and password reset | ✅ |
| Enable the public page on an installation (phase 1b) | ✅ on the local demo installation |
| Retire the Angular interface (phase 6) | ✅ on the local demo installation |

## Features

<details>
<summary><b>Guided mode (for people coming from the previous interface)</b></summary>

- **First-login tour**, optional (“Show me” or “Not now”): a few steps that highlight the menu, the
  home-page modules, the account and the help button. Each step says what that part used to be called
  in the previous interface (for example “My stock”, “Farmers”, “Configuration”), with the names as they
  appear in INATrace 3.0. Administrators also see what used to be under “System”.
- At the end, people choose whether to turn on **help mode**: “?” points on the key parts of Stock,
  Deliveries, Farmers, Products, Company and Administration. Each opens a card with what it is, what it
  is for, the previous name and, on some, a short animation.
- Also **“i”** points next to the title of every screen and every form section (about 120): what it
  is, what it is for and the key things to use it, text only (with bold and lists). The texts live in
  the translation files (`guia.info.*`), so they can be reviewed and translated without touching code.
- Cards open on hover (and stay open with a click); on a phone, with a tap, as a bottom sheet. Also
  with the keyboard (Enter, and Esc to close). Both kinds of point appear and disappear with help mode.
- The **“Help mode”** button in the top bar turns it on and off; it is the same size either way.
- **My profile → Guided mode** turns it off completely (no button, no points and no tour) or replays the
  tour.
- Animations are CSS only (no GIFs or video) and stand still with “reduce motion”. The tour is
  downloaded separately, only when it is used.
- Choices are saved per account in the browser, like the avatar and the theme (v2 does not change the
  backend): another browser offers the tour again.

</details>

<details open>
<summary><b>Public product page (what people see when they scan the QR code)</b></summary>

- Product home, journey on the map, fair prices, farmers, quality and certificates.
- Feedback form with explicit consent.
- Terms and privacy policy.
- Same URLs as the current version (`/q-cd/{label}/{qr}`), and every visit is counted in the label
  statistics.
- Four languages and a mobile design.

</details>

<details>
<summary><b>Farmers, collectors and plots</b></summary>

- List with search, sorting and paging, or a map view with counts and catalog layers.
- Full profile: personal details, farm, crops, organizations, bank details and certifications.
- Plots drawn on the map (Terra Draw) with computed area, and a warning when the drawn area differs a
  lot from the declared one.
- **Get from the institution's system**: a new farmer is found by member code and the profile is filled in
  with their data and plots, to be reviewed before saving. Only where the installation has that system connected.
- **Get from GIS**: adds the plots the institution already has in its geographic system. They are
  reviewed and saved with the profile. Only shown if the backend has that connection turned on.
- **Whisp**: opens the FAO's deforestation risk check for plots with a GeoID. The result is not saved in
  INATrace.
- Printable farmer card with a QR code.
- Import from an Excel spreadsheet and data export.
- Collectors (aggregators) use the same profile, without farm or plots.

</details>

<details>
<summary><b>Stock</b></summary>

- **Deliveries**: single and bulk, with filters (facility, farmer, semi-product, women's coffee,
  outstanding balance) and export.
- **All stock**: flat or grouped by facility.
- **Processing**: processes with evidence, fields and a QR code for the resulting batch.
- **Payments**: single and bulk, for deliveries and orders, with receipts.
- **Orders between companies and customer orders**: placed, received and approval.
- **Traceability**: where each batch comes from, back to the farmers' deliveries.
- **Dashboard**: deliveries and processing yield by period, drawn as our own SVG charts with tooltip,
  legend and table; export to Excel, CSV and PDF.
- **Beyco**: market offers from batches (optional integration).

</details>

<details>
<summary><b>Products and labels</b></summary>

- Product profile, public page and journey, supply chain companies and final products.
- Labels with field-by-field visibility, publishing, preview without saving, and QR codes.
- Batches, consumer feedback (with export) and visit statistics.
- Knowledge base per product, with topics, documents and videos.

</details>

<details>
<summary><b>Company</b></summary>

- Company profile: details, logo, certifications, videos, currency and value chains.
- Company users with their roles; a company is never left without an administrator.
- Facilities with type, location on the map, value chains and semi-products.
- Processing actions with their evidence and fields.
- Company customers.

</details>

<details>
<summary><b>System administration</b> (system and regional administrators only)</summary>

- **Companies**: search, create, activate, deactivate, merge, and open any company to work in it.
- **Users**: confirm email, activate, deactivate and change role, plus a profile for each person
  listing their companies.
- **Value chains**: create and edit with their configuration (facility types, units, evidence types,
  fields and semi-products), activate, deactivate and delete.
- **Catalogs**: semi-products, product, facility and evidence types, measuring units, evidence fields (with
  translations), map layers, certification types and conversion factors.
- Active **currencies** and instance **settings** (the text shown when a QR code points to an unpublished
  label, and a help link for labels).
- Regional administrators only see their own companies and can only do what their role allows.

</details>

<details>
<summary><b>Account</b></summary>

- Sign-in, sign-up with acceptance of the conditions, email confirmation through the link received, and
  password reset.
- Email links use the same routes as the current version (`/confirm-email/…`, `/reset-password/…`), under `/v2`.
- Asking for a reset link does not reveal whether the email has an account.

</details>

## Architecture

```mermaid
flowchart LR
  U["Browser<br/>(desktop or phone)"] --> P["nginx proxy<br/>(one domain)"]
  P -- "/v2/" --> V2["INATrace v2<br/>React + Vite<br/>(unprivileged nginx)"]
  P -- "/api/" --> B["INATrace backend<br/>Java · Spring Boot · MySQL<br/>(unchanged)"]
  P -. "everything else, while both run" .-> A["Current interface<br/>Angular (optional)"]
  V2 -. "client generated<br/>from OpenAPI" .-> B
  A --> B
```

- **Side by side:** the proxy (`deploy/convivencia/`) sends `/v2/` to this interface, `/api/` to the
  backend and everything else to the current interface. Both share the same session cookie. While
  both run, `URL_ANTERIOR` shows links to the current interface; without it, v2 shows none.
- **QR codes already printed:** with `QR_A_V2=si` the proxy redirects `/{language}/q-cd/…` to the v2 public
  page; with `no` they stay on the current interface. Switching is changing the variable and restarting the proxy.
- **Retiring Angular:** with `ANGULAR=no` the proxy stops sending traffic to the current interface and every
  old route redirects to its v2 equivalent (74 rules, with or without the language prefix).
- **Data:** TanStack Query handles caching and refetching. Forms always edit the complete, fresh
  record from the backend, because the backend replaces every field on save.
- **Routing:** TanStack Router defines routes in code, with validated search parameters in the URL
  and screens loaded on demand.
- **Language:** every request sends the `language` header, like the current interface, and the
  backend translates with it.

## Technology

| Area | Technology |
|---|---|
| UI | React 19, TypeScript 6 |
| Build | Vite 8 |
| Routing and data | TanStack Router, TanStack Query |
| Forms | React Hook Form + Zod |
| Styling | Tailwind CSS 4 with our own tokens (light and dark); Inter and Fraunces typefaces |
| Maps | MapLibre GL 6 and Terra Draw (plot drawing) |
| Languages | i18next: Spanish, English, German and Kinyarwanda |
| API client | `@hey-api/openapi-ts`, generated from the backend's OpenAPI spec |
| QR codes | `uqr` |
| Safe HTML | DOMPurify |
| Mock mode | MSW (Mock Service Worker) |
| Tests | Vitest + Testing Library; Playwright |
| Delivery | Docker: Node 24 build stage and unprivileged nginx; image on GHCR |
| Packages | pnpm 9 |

## Repository layout

Folder and file names are in Spanish, like the rest of the code.

```text
inatrace-v2/
├── src/
│   ├── api/            # queries and mutations by area (TanStack Query) + gen/ (generated client)
│   ├── componentes/    # shared UI: ui/, mapa/ (maps), graficos/ (charts), selectors
│   ├── paginas/        # screens by module: vitrina (public page), productores (farmers), stock,
│   │                   #   productos (products), empresa (company), administracion, portal, acceso (sign-in)
│   ├── util/           # pure logic with unit tests (building records, validation, permissions)
│   ├── i18n/           # setup and texts (es, en, de, rw)
│   ├── mocks/          # mock mode: MSW handlers and fictitious data
│   ├── estilos/        # design tokens and base styles
│   └── rutas.tsx       # route tree
├── e2e/                # end-to-end tests with mock data (desktop and mobile)
├── e2e-real/           # tests against a real installation (see e2e-real/README.md)
├── deploy/
│   ├── nginx/          # container configuration (CSP, runtime config)
│   └── convivencia/    # proxy + compose to run next to the current interface
├── scripts/            # update the API client, import translations, seed demos, screenshots, comparison
├── docs/               # PLAN.md, AVANCE.md, before and after, credits and screenshots
└── public/config.js    # configuration read at runtime (not at build time)
```

## Getting started

**Requirements:** Node 24 and pnpm 9. For end-to-end tests, Playwright's Chromium.

```bash
pnpm install

# No backend: MSW answers with sample data
pnpm dev:simulado
#   → http://localhost:5173/v2/          (sign in: demo@inatrace.local / demo1234)
#   → http://localhost:5173/v2/p-cd/demo/QR-DEMO-2026   (public product page)

# Against a real backend (see .env.ejemplo)
cp .env.ejemplo .env
pnpm dev
```

In mock mode you can try the interface with another role by setting `simulado.rol` in
`sessionStorage` to `SYSTEM_ADMIN` or `REGIONAL_ADMIN` from the browser console.

## Configuration

**Development** (`.env`):

| Variable | Purpose |
|---|---|
| `INATRACE_API` | Backend that Vite proxies `/api` to (default `http://localhost:8081`) |
| `VITE_URL_ANTERIOR` | URL of the current interface, for the "Current version" links (empty: hidden) |

**Container** (environment variables read **at startup**, so one image serves any installation):

| Variable | Purpose |
|---|---|
| `TOKEN_REGISTRO_PUBLICO` | Must match the backend's `INATrace.requestLog.token`; records QR visits |
| `APP_BASE_URL` | Public root of the QR codes (empty: the page's origin) |
| `QR_CODE_BASE_PATH` | Path of the printed QR codes (default `q-cd`) |
| `URL_ANTERIOR` | Root of the current interface while both run side by side; empty (the default) hides the links to it |
| `BEYCO_AUTH_URL`, `BEYCO_CLIENT_ID` | Beyco integration (empty: no Beyco) |
| `MARCA_NOMBRE`, `MARCA_LOGO`, `MARCA_LOGO_OSCURO` | The institution's logo on the sign-in page and the header, and its name as alternative text. The logo is an `https` address or a file mounted in `/usr/share/nginx/html/v2/marca` (`/v2/marca/logo.svg`). The dark theme version is optional. Empty, or if the image does not load: INATrace's |

## Scripts

| Script | What it does |
|---|---|
| `pnpm dev` | Development server against a real backend |
| `pnpm dev:simulado` | Development server with mock data (MSW) |
| `pnpm build` | Type-check and production build |
| `pnpm lint` | Type check (`tsc -b`) |
| `pnpm test` | Unit tests (Vitest) |
| `pnpm e2e` | End-to-end tests in mock mode (Playwright) |
| `pnpm api:actualizar` | Download the backend's OpenAPI spec (`INATRACE_API`) and regenerate the typed client |
| `pnpm i18n:importar` | Reuse the current interface's translations (German and Kinyarwanda) |
| `pnpm capturas` | Regenerate the README screenshots (with `pnpm dev:simulado --port 5199` running; `CAPTURAS_IDIOMA=en` for English) |

## Tests

Three levels, from fastest to closest to production (figures as of 29 November 2026):

| Level | Tool | Count | What it covers |
|---|---|---|---|
| Unit | Vitest | 172 | Pure logic: building records on top of the original, validation, role permissions, grouping |
| End-to-end, mocked | Playwright + MSW | 232 | Every flow on **desktop and phone**, plus tests that visit every screen, and the top bar at ten widths, looking for overflow |
| Against a real backend | Playwright | 44 | The same flows against an isolated copy of INATrace, checking what was saved through the API |

```bash
pnpm lint && pnpm test && pnpm e2e

# Against a real installation (see e2e-real/README.md for the variables)
INATRACE_URL=http://localhost:5181 INATRACE_USUARIO=… INATRACE_CLAVE=… \
  pnpm exec playwright test -c playwright.real.config.ts
```

The tests mark their browser (`inatrace.pruebas.sin-recorrido`) so the first-login tour does not cover
the screens; `e2e/guia.spec.ts` tests guided mode without that mark.

CI (GitHub Actions) runs the type check, unit tests and end-to-end tests on every push to `main`, on
every version tag and on every pull request. From `main` and the tags it also publishes the image.

## Deployment

- **Image:** `ghcr.io/reiterstahl/inatrace-v2`, published by CI when every test passes: a `vX.Y.Z` tag
  publishes version `X.Y.Z` (and `latest`, if it is a stable release), `main` publishes `latest`, and
  both publish the commit SHA. It is unprivileged nginx on port **8080**, with security headers and a
  strict CSP.
- **Side by side and retirement:** `deploy/convivencia/` provides the proxy and a `docker-compose.yml`
  to put v2 in front of an existing installation without touching it. `QR_A_V2` and `ANGULAR` decide,
  each with a proxy restart, whether printed QR codes open v2 and whether the current interface stays.
  The image can also run as that proxy, with no files to mount: start a second container with
  `NGINX_ENVSUBST_TEMPLATE_DIR=/opt/convivencia/templates` and the same variables.
- **Demo data** (test instances only):
  - `scripts/sembrar-demo.mjs`: a "generate QR" action, a batch with a QR code and a published label.
  - `scripts/sembrar-medios.mjs`: openly licensed photos and a video; credits are in
    [docs/DEMO-CREDITS.md](docs/DEMO-CREDITS.md).
  - Other `scripts/sembrar-*.mjs` seed processing, orders, currencies and products.

## Security

- **Strict CSP** (`script-src 'self'`) and security headers in the container's nginx, which runs
  unprivileged.
- **User-supplied HTML is sanitized** with DOMPurify before it is shown.
- **No secrets in the build:** each installation's configuration is injected at startup.
- **Role permissions in the interface:** v2 does not offer actions a role should not have, even when
  the backend accepts them.
- **Private documents and images** are fetched through authenticated routes, not public links.

## Contributions to the original project

Building v2 against the real backend surfaced bugs in the INATrace backend. They were fixed and sent
as pull requests to [agstack/inatrace-backend](https://github.com/agstack/inatrace-backend), each with
a regression test:

| PR | What it fixes | Status |
|---|---|---|
| [#112](https://github.com/agstack/inatrace-backend/pull/112), [#113](https://github.com/agstack/inatrace-backend/pull/113) | Payment receipts, and the transaction when deleting a delivery | ✅ merged |
| [#116](https://github.com/agstack/inatrace-backend/pull/116) | Copying a product to a label lost labor policies and origin locations | ✅ merged |
| [#117](https://github.com/agstack/inatrace-backend/pull/117) | A product with a knowledge base could not be deleted | ✅ merged |
| [#118](https://github.com/agstack/inatrace-backend/pull/118) | The company manager was never saved | ✅ merged |
| [#119](https://github.com/agstack/inatrace-backend/pull/119) + [frontend #33](https://github.com/agstack/inatrace-frontend/pull/33) | The public feedback list exposed consumers' personal data | ✅ merged |
| [#122](https://github.com/agstack/inatrace-backend/pull/122), [#123](https://github.com/agstack/inatrace-backend/pull/123) | 500 errors when deleting processing actions or customers in use | ✅ merged |
| [#129](https://github.com/agstack/inatrace-backend/pull/129) | Regional administrators could grant the system administrator role | ✅ merged |
| [#132](https://github.com/agstack/inatrace-backend/pull/132) | 500 error when deleting a value chain in use | ✅ merged |
| [#137](https://github.com/agstack/inatrace-backend/pull/137) | 500 error when deleting codebook entries in use | ✅ merged |
| [#143](https://github.com/agstack/inatrace-backend/pull/143) | A farmer with an incomplete address broke the list and the export | ✅ merged |
| [#198](https://github.com/agstack/inatrace-backend/pull/198), [#199](https://github.com/agstack/inatrace-backend/pull/199) | 500 errors when searching farmers without a criterion and when saving a facility without a country | ✅ merged |

## Technical decisions

- **TypeScript 6, not 7:** the client generator uses the compiler's JavaScript API.
- **MapLibre 6 needs its worker URL set explicitly** (`setWorkerUrl`); without it the map stays blank.
- **Public page URLs are the same** as in the current version, under `/v2`, so printed QR codes keep
  working.
- **Records are saved on top of the original:** the backend replaces every field on update, so each
  screen edits the complete, freshly read record and sends complete catalog objects.
- **Our own SVG charts,** with no charting library: bars with tooltip, legend, table view and colors
  validated for color blindness in both themes.

## Documentation

- [docs/BEFORE-AND-AFTER.md](docs/BEFORE-AND-AFTER.md): the current interface and v2, screen by screen,
  with the same data.
- [docs/PLAN.md](docs/PLAN.md): the original plan: what v2 is and is not, principles, architecture,
  inventory of the current interface, phases and risks.
- [e2e-real/README.md](e2e-real/README.md): how to run the tests against a real installation.
- [docs/AVANCE.md](docs/AVANCE.md) (in Spanish): what was done in each phase, with its tests, findings and open items.
- [deploy/convivencia/](deploy/convivencia/): the proxy, its variables and the redirect rules (comments in Spanish).

## License and credits

**Mozilla Public License 2.0** ([LICENSE](LICENSE)), the same as INATrace. INATrace v2 reinterprets
its interface: the code is new, but some parts derive from the original frontend (the "Fair prices"
calculation and the German and Kinyarwanda translations, imported from its language files) and are
distributed under the same terms. INATrace is a project of GIZ and its contributors, now maintained
at [AgStack](https://github.com/agstack).

The demo photos have their own licenses: see [docs/DEMO-CREDITS.md](docs/DEMO-CREDITS.md).
