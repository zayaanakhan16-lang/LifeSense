# LifeSense

**Right hospital. Right route. Right now.**

[![CI](https://github.com/zayaanakhan16-lang/LifeSense/actions/workflows/ci.yml/badge.svg)](https://github.com/zayaanakhan16-lang/LifeSense/actions/workflows/ci.yml)
[![MIT License](https://img.shields.io/badge/license-MIT-1478E8.svg)](LICENSE)
[![React](https://img.shields.io/badge/React-18-0B2C59.svg)](https://react.dev/)
[![MapLibre](https://img.shields.io/badge/MapLibre-GL_JS-1478E8.svg)](https://maplibre.org/)
[![Locales](https://img.shields.io/badge/locales-8-0E8F4D.svg)](#languages)

A global emergency navigator for patients, families, and dispatch teams. LifeSense turns a plain-language symptom or condition into a capability-aware hospital shortlist, a traffic-aware route, in-app turn-by-turn navigation, and a one-tap emergency call.

Built for **HackTheCure 2026 — Healthcare Access & Equity**.

## Why it exists

In an emergency, the nearest hospital is not always the right hospital. A clinic without a cath lab, stroke unit, trauma team, or blood bank can waste the golden hour. Public coverage is uneven, phone numbers are scattered, and "live bed availability" is rarely public data.

LifeSense makes capability, distance, and evidence visible in one place. It never invents beds, blood, doctors, or live ambulance positions.

## Screens

![Global globe view](docs/screenshots/01-globe.png)
![Best hospital and route](docs/screenshots/02-best-hospital-route.png)
![Agency command center](docs/screenshots/03-agency-command.png)
![SOS share sheet](docs/screenshots/04-sos-share.png)
![In-app navigation](docs/screenshots/06-in-app-navigation.png)
![Accuracy and evidence](docs/screenshots/05-accuracy.png)
![Arabic RTL interface](docs/screenshots/07-rtl-arabic.png)

## Features

### Emergency map
- Full-screen **MapLibre GL JS** canvas with a tokenless cream Carto basemap and optional Esri satellite layer.
- Global world view on first load. Search any city or use GPS; no blocking modal.
- FireSight-style floating pills: search, My location, condition chips, legend, map controls, and a primary CTA.
- Animated glowing beacons only on real facilities, with an ambulance-station layer and a glowing route.
- Evidence badge on every facility: `OSM_DOCUMENTED`, `GOOGLE_PHONE_VERIFIED`, `NAME_INFERRED`, or `UNVERIFIED`.

### Autonomous triage and ranking
- Deterministic condition-to-capability table covering cardiac, stroke, trauma, burns, maternity, paediatric, snakebite, respiratory, poisoning, dialysis, bleeding, and general emergencies.
- Google Places (New) + Google Routes when a restricted key is present.
- Full fallback to OpenStreetMap Overpass/Nominatim + OSRM when no key exists.
- Transparent rank: required capability, speed horizon, proximity, and open-now bonus. Closed facilities are excluded.
- Top three are labelled `BEST MATCH`, `BACKUP`, and `NEAREST`. A nearest facility without the required capability gets a dashed warning instead of a silent promotion.

### In-app navigation
- Directions start navigation on MapLibre, not a redirect.
- Turn banner, remaining time/distance, step list, Start/Exit, and simulated route when GPS is denied.
- Live GPS follows the route and advances maneuvers.
- `Open in Google Maps` exists only as a secondary link inside Details.

### Agency and patient modes
- **Patient SOS**: structured local report, QR/link sharing, WhatsApp/SMS/email, live location, PDF, and a direct emergency call.
- **Agency · Dispatch**: coverage analysis, SOS queue, status changes, dispatch routing, hospital/ambulance evidence tiers, and gap cells.
- SOS reports are stored in this browser until the user shares the link or opens the queue.

### Honest data and safety
- Dynamic country emergency number from a bundled 239-entry dialable dataset. No hardcoded `1122` outside the dataset.
- ETA label is explicit: `Google traffic-aware ETA` or `modeled ETA · no live traffic`.
- Weather/rain proxy and time-of-day congestion are modelled, not live traffic.
- No live beds, blood, doctors, or ambulance GPS claims. Call to verify.
- Optional Groq key only rewrites summaries/reasoning. Numeric values are guardrail-checked and never changed. Missing/expired/rate-limited keys produce a clear notice and deterministic ranking continues.

### Languages and accessibility {#languages}
- English, Spanish, Urdu, Hindi, Arabic, French, Portuguese, Indonesian.
- RTL for Urdu and Arabic.
- 44px touch targets, keyboard focus styles, SVG icons only (no emoji glyphs), reduced-motion CSS, and PWA metadata.

## Quick start

```bash
npm install
npm run dev
```

Open the printed local URL. No API key is required.

Optional keys go in `.env.local`:

```bash
VITE_GOOGLE_MAPS_API_KEY=...
VITE_GOOGLE_PROXY_URL=...
VITE_GROQ_API_KEY=...
```

Restrict Google keys by HTTP referrer and API. Phone fields are requested only on Place Details/call, not on bulk nearby search.

## Verification

```bash
npm run typecheck
npm test
npm run i18n:check
npm run build
npm run validate
```

See [TESTING.md](TESTING.md) and [ACCURACY_REPORT.md](ACCURACY_REPORT.md) for the measured results and limitations.

## Stack

React 18 · TypeScript · Vite · TailwindCSS · MapLibre GL JS · Turf.js · jsPDF · Vitest · Browser-verified flows

## Data sources and attribution

- OpenStreetMap contributors (ODbL) via Overpass and Nominatim.
- CARTO Positron basemap; Esri World Imagery when satellite is enabled.
- OSRM demo routing for the keyless fallback.
- Open-Meteo for the weather proxy.
- Google Places (New) and Google Routes when a key is configured.
- Wikipedia national emergency-number list, normalized to dialable digits.

## License

MIT — see [LICENSE](LICENSE).
