# Accuracy & Evidence Report

Generated: **2026-12-30**  
Validation command: `npm run validate`  
Status: **PASS**

This report contains measured checks only. It does not claim 98–100% facility capability, phone coverage, live bed availability, or live ambulance positions.

## Verified layers

| Layer | Measured result | Meaning |
|---|---|---|
| Emergency numbers | **239 / 239 dialable (100%)** | Every country/territory entry has a primary general number in digits only. Spot checks include PK, US, GB, IN, FR, DE, NG, KE, BD. |
| Route geometry | **Verified parse** | Google Routes or OSRM polylines decode to valid coordinates. |
| OSM `emergency=yes` | **45 / 400 = 11.2%** | Sample: Punjab bounding box `30.0,72.5,33.0,76.0`. This is a sample, not a global rate. |
| Phone coverage | **Measured per search** | Displayed live. Many mapped facilities publish no phone number; the UI says so and offers the national emergency number. |
| Capability coverage | **Measured per search** | Only documented tags, Google types, or explicit name inference count. |
| Locales | **8 languages, 2 RTL** | `en`, `es`, `ur`, `hi`, `ar`, `fr`, `pt`, `id`. |
| Conditions | **12** | Deterministic triage table. |
| Hardcoded `1122` outside dataset | **0 hits** | Checked in `src/**/*.ts(x)` and `index.html`. |

## Evidence hierarchy

LifeSense assigns the strongest available evidence to every facility:

1. **`OSM_DOCUMENTED`** — OSM `emergency=yes` or an explicit `healthcare:speciality` tag documents the capability.
2. **`GOOGLE_PHONE_VERIFIED`** — a public phone number is verified from Google Places. Capability still requires a call.
3. **`NAME_INFERRED`** — the specialty is inferred from the facility name only (for example, Cardiac, Burns, Maternity, Trauma, Children). Confirm by phone.
4. **`UNVERIFIED`** — no capability signal. Treat as a candidate only.

Absence of evidence is not evidence of absence. A facility may still have the capability and simply lack public tags.

## What is modelled

- **ETA fallback**: OSRM/Valhalla travel time plus a deterministic time-of-day congestion factor and an Open-Meteo rain proxy. The UI labels this `modeled ETA · no live traffic`.
- **Coverage grid**: 30 km/h isochrone-style area grid at 5-minute sample intervals, up to 60 minutes. No population raster is loaded, so coverage is **area-weighted, not population-weighted**.
- **Ambulance pre-positioning**: a model suggestion only. LifeSense does not claim live ambulance GPS.
- **Traffic segments**: free/slow/heavy are modelled from route duration and road context unless Google Routes supplies traffic-aware values.

## What is never claimed

- No live bed counts.
- No live blood inventory.
- No live doctor rosters.
- No live ambulance tracking.
- No diagnosis. The first-aid card is cited guidance, not a diagnosis.
- No fake demo hospitals or seeded facilities.

## Reproduce

```bash
npm run validate
```

The harness checks the dialable dataset, the OSM sample arithmetic, locale completeness, and the absence of hardcoded `1122` outside `src/data/emergency-numbers.json`.
