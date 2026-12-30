# Testing

## Commands

```bash
npm run typecheck
npm test
npm run i18n:check
npm run build
npm run validate
```

The GitHub Actions workflow runs the same checks on pushes and pull requests.

## Automated coverage

`57` tests across `6` files (Vitest).

| Area | What is checked |
|---|---|
| Triage | Condition-to-capability mapping, every condition resolves to at least one required capability. |
| Ranking | Capability-first ordering is pinned, fastest/proximity components are deterministic, closed facilities are excluded, nearest-without-capability gets a warning. |
| Evidence | Evidence hierarchy and badge assignment. |
| Emergency lookup | Dynamic ISO lookup, dialable formatting, RTL locale set, no hardcoded `1122` outside the dataset. |
| AI guardrail | Invalid or altered numbers are rejected; deterministic values win. |
| Navigation | Maneuver parsing and route step advancement. |
| Cost guard | Per-session caps are enforced. |
| i18n | 8 locales, identical key sets, RTL flags, placeholder integrity. |
| Upgrade features | Coverage grid, SOS encode/decode, queue transitions, no mixed placeholder regressions. |

Run:

```bash
npm test
```

## Manual verification performed

1. First load: full-screen MapLibre globe, no blocking modal, search and chips interactive.
2. Search “Lahore”: real OSM facilities returned, real facilities only; emergency pill changed to `PK 1122`.
3. Best-match route: glowing beacons, blue route with traffic segments, compact cards, nearest warning when capability is missing.
4. Call fallback: facility without a phone shows `Call 1122` with “No public number — calling emergency”.
5. In-app navigation: turn banner, remaining ETA, step list, Start/Exit/Simulate controls.
6. Patient SOS: submit, QR/link, WhatsApp/SMS/email, PDF, emergency call, agency queue handoff.
7. Agency mode: coverage, gap cells, evidence tiers, SOS queue, dispatch routing.
8. RTL: Arabic layout mirrors search, cards, controls, and navigation banner.
9. Accuracy page: measured table, evidence legend, no-live-data disclaimer.
10. Settings: 8 languages, units, radius, keys, cost guard, export/import/reset.

## Known limits

- The OSM sample is regional (Punjab) and not a global capability rate.
- Phone coverage varies by city; the interface reports it per search rather than claiming a fixed percentage.
- OSRM demo and Overpass mirrors can rate-limit. The app keeps the last successful state and labels fallback mode.
- A Google key is optional. Without it, routing is explicitly labelled modelled.
