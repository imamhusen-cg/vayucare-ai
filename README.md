# 🌬️ VayuCare AI — Urban Atmospheric Health Intelligence

[![Live Demo](https://img.shields.io/badge/Live%20Demo-vayucare--ai.vercel.app-0ea5e9?style=for-the-badge&logo=vercel&logoColor=white)](https://vayucare-ai.vercel.app)
[![VayuCare AI CI](https://github.com/imamhusen-cg/vayucare-ai/actions/workflows/ci.yml/badge.svg)](https://github.com/imamhusen-cg/vayucare-ai/actions/workflows/ci.yml)
[![TypeScript Strict](https://img.shields.io/badge/TypeScript-100%25%20Strict-3178c6?style=for-the-badge&logo=typescript&logoColor=white)](https://github.com/imamhusen-cg/vayucare-ai)
[![Caching](https://img.shields.io/badge/Cache-Bounded%20LRU%20TTL-f59e0b?style=for-the-badge&logo=fastapi&logoColor=white)](https://github.com/imamhusen-cg/vayucare-ai)
[![AI Engine](https://img.shields.io/badge/Google%20Gemini-Flash%203.x%20%2F%20Latest-4285F4?style=for-the-badge&logo=google&logoColor=white)](https://aistudio.google.com/)
[![Standard](https://img.shields.io/badge/Standard-CPCB%20IND--AQI-orange?style=for-the-badge)](https://cpcb.nic.in/)
[![License](https://img.shields.io/badge/License-MIT-a855f7?style=for-the-badge)](LICENSE)

> **🌐 Live Application:** **[https://vayucare-ai.vercel.app](https://vayucare-ai.vercel.app)**
>
> **A mission-critical GenAI atmospheric health platform designed for Indian urban families, commuters, and communities navigating severe winter smog, diurnal thermal inversion, and hazardous PM2.5 exposure.**

Built with **React 18, Vite 6, Strict TypeScript, Tailwind CSS, Node.js/Express 5, Central Pollution Control Board (CPCB) telemetry via WAQI, and Google Gemini Flash (3.x / Latest)**.

## 🔬 Scientific & Algorithmic Foundations

### 1. Official CPCB National Air Quality Index (IND-AQI) Breakpoints

Unlike generic US EPA scales, VayuCare AI adheres strictly to the official Central Pollution Control Board (CPCB) sub-index criteria mandated by the Ministry of Environment, Forest and Climate Change (MoEFCC):

| Category         | AQI Range | PM2.5 Sub-Index Range | Color Token | Health Impact Statement                                   |
| :--------------- | :-------: | :-------------------: | :---------: | :-------------------------------------------------------- |
| **Good**         |   0–50    |      0–30 µg/m³       |  `#4cc38a`  | Minimal impact                                            |
| **Satisfactory** |  51–100   |      31–60 µg/m³      |  `#84cc16`  | Minor breathing discomfort to sensitive people            |
| **Moderate**     |  101–200  |      61–90 µg/m³      |  `#eab308`  | Breathing discomfort to people with asthma, heart disease |
| **Poor**         |  201–300  |     91–120 µg/m³      |  `#f97316`  | Breathing discomfort on prolonged exposure                |
| **Very Poor**    |  301–400  |     121–250 µg/m³     |  `#ef4444`  | Respiratory illness on prolonged exposure                 |
| **Severe**       | 401–500+  |    251–380+ µg/m³     |  `#dc2626`  | Severe pulmonary risk even for healthy adults             |

### 2. Transparent Telemetry & Honest Estimation

Measured station readings (`pm25`, `pm10`) reported by WAQI are passed directly through untouched. Only when a station omits PM2.5 or PM10 does VayuCare derive an estimate from the official CPCB AQI sub-index—and explicitly marks `pm25Estimated` / `pm10Estimated` (`Est. from AQI` badge in UI and noted in AI prompts) so estimated values are never disguised as sensor measurements.

### 3. Dynamic 24-Hour Inhaled Dose & Mitigation Modeling

An adult inhales approximately $15\text{ m}^3$ of air per day, divided across micro-environments:
$$\text{Dose}_{\text{baseline}} = \left( C_{\text{home}} \times V_{\text{home}} \times t_{\text{home}} + C_{\text{work}} \times V_{\text{work}} \times t_{\text{work}} + C_{\text{commute}} \times V_{\text{commute}} \times t_{\text{commute}} \right) \times M_{\text{vuln}}$$

- **Physiological Vulnerability Multipliers ($M\_{\text{vuln}}$)**:
  - Children: $+25\%$ (higher minute ventilation per kg, developing alveolar surface)
  - Asthma / COPD: $+30\%$ (hyperactive bronchial reactivity and particulate retention)
  - Senior Citizens: $+15\%$ (diminished mucociliary clearance)
- **Active Mitigation Shields**:
  - **Indoor HEPA Filtration**: $-82\%$ indoor PM2.5 ($14\text{h}$ home cycle)
  - **Sealed Metro Rail / AC Car Cabin**: $-58\%$ to $-68\%$ transit particulate ($2\text{h}$ commute)

### 4. Berkeley Earth Cigarette Inhalation Equivalence

Following the landmark Berkeley Earth peer-reviewed formulation ($22\ \mu\text{g/m}^3\text{ PM}_{2.5}\text{ for }24\text{h} \approx 1\text{ cigarette}$, inhaling approximately $330\ \mu\text{g}$ of fine particulate):
$$\text{Cigarettes}_{\text{equiv}} = \frac{\text{Total Inhaled Dose } (\mu\text{g})}{330\ \mu\text{g}}$$

---

## 🌟 Key Application Features

### 1. ⚡ Mobile-First Calm Dashboard & Demo Profiles

- **Single-Column Hero First Screen**: Displays city/station, large CPCB AQI number, status label, one-line advice, thin 6-band scale bar, and `"Updated HH:MM · CPCB"`. Category colors appear strictly on the AQI number, status word, and scale bar.
- **Biggest Moves & Expanders**: Ranks top 2–3 exposure-reducing actions in plain sentences directly below the hero, while technical PM2.5/PM10/NO2/O3 details, 24-hour pattern chart, and inhaled dose math sit collapsed under accessible expanders.
- **Built-In Demo Profiles** _(inside Profile / location sheet)_:
  - **Delhi Family**: Children + Senior citizen, natural ventilation only, AC car commute.
  - **Mumbai Commuter**: Mild asthma, daily suburban metro/train commuter, no home purifier.
  - **Kolkata Cyclist**: Evening outdoor cyclist, high exertion, equipped with home HEPA purifier.

### 2. 🧭 Bottom Navigation (`Today` / `Forecast` / `Profile`) & Consolidated Guidance

- **Daily Routine + Collapsible Indoor & Swaps (`Today`)**: Presents Morning, Midday, and Evening windows once with concise bullets, active household care alerts, and collapsible indoor air & sustainable swaps.
- **24-Hour Pattern & Nearby Areas (`Forecast`)**: Calm spline visualization with tap-away chart tooltip plus local airshed station comparison.
- **Household & Location Settings (`Profile` & Header Location Sheet)**: City search, GPS `"Use current location"`, 5 quick-select cities (`Delhi`, `Mumbai`, `Bengaluru`, `Chennai`, `Kolkata`), segmented commute control, and household switches (`Children`, `Seniors`, `Asthma / COPD`, `Air purifier`).

### 3. 💬 Context-Aware Family Copilot & Community WhatsApp Broadcasts

- Grounded in active station telemetry and user profile—clearly distinguishing measured sensor values from AQI-derived estimates.
- **Dual-Language WhatsApp Bulletins**: Generates ready-to-share community advisories in **English** and **Hindi (हिंदी)** for neighborhood RWAs and family groups.

---

## 🏛️ System Architecture & Project Structure

```
┌────────────────────────────────────────────────────────────────────────┐
│                        Vite + React 18 Frontend                        │
│   • Minimalist Neutral Dark UI (WCAG AA + Reduced Motion Support)      │
│   • Modular UI: AQIDashboard, ActionImpactCard, DailyGuidanceSection,  │
│     DiurnalAQIChart, NearbyStationsView, ProfileSheet, ChatDrawer      │
│   • WAI-ARIA BottomNav, Dialog, Combobox, Meter, Slider & ErrorBoundary│
│   • 350ms RAF Animated Interpolation + Rollup Code-Split Chunks        │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │ /api/* (Reverse Proxy)
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│                      Express 5 API Backend Layer                       │
│   • Bounded LRU TTL In-Memory Cache (3m Telemetry / 5m Gemini Cache)   │
│   • Compression Middleware (Gzip) & 10kb JSON Body Guard (400 on bad)  │
│   • Tiered Rate Limiting (60/min global, 20/min /api/gemini/*)         │
│   • Input Sanitization, Indian Station Filter, Secret-Redacting Logs   │
│   • Zero Client Key Exposure + Schema-Normalized Gemini JSON Contract  │
├───────────────────────────────────┬────────────────────────────────────┤
│                                   │                                    │
▼                                   ▼                                    ▼
WAQI Live CPCB Ingestion     Google Gemini Flash (3.x/Latest) Deterministic Fallback
(Strict Indian Station Filter) (Structured JSON Contract) (CPCB Baseline Guard)
```

### Key Directories & Modules

- `src/components/` — Top-level views (`AQIDashboard.tsx`, `ActionImpactCard.tsx`, `ProfileBar.tsx`, `ProfileSheet.tsx`, `ChatDrawer.tsx`, `AdvisoryModal.tsx`, `DiurnalAQIChart.tsx`, `NearbyStationsView.tsx`, `ErrorBoundary.tsx`) with focused subfolders:
  - `src/components/chat/` — `AdvisoryAudienceBar.tsx`, `ChatContextStrip.tsx`, `ChatMessageList.tsx`, `chatPrompts.ts`
  - `src/components/dashboard/` — `AQIScaleBar.tsx` (`role="meter"`), `PollutantDetailsExpander.tsx`, `CalculationExpander.tsx`
  - `src/components/diurnal/` — `DiurnalTooltip.tsx`
  - `src/components/navigation/` — `BottomNav.tsx`
  - `src/components/tabs/` — `DailyGuidanceSection.tsx`, `GuidanceSkeleton.tsx`
- `src/utils/` — Pure scientific/domain modules: `aqi.ts` (CPCB IND-AQI), `exposure.ts` (24h dose & Berkeley Earth equivalence), `actionImpact.ts` (counterfactual ranker), `diurnal.ts` (spline & inversion curve), `stationRadar.ts`, `copilotFallback.ts` (AQI-calibrated offline Copilot helper), `markdown.tsx`, `share.ts`, `storage.ts`, `advisories.ts`.
- `server/` — Standalone Express 5 service (`tsconfig.server.json` with `// @ts-check` JSDoc verification):
  - `server/routes/` — `aqi.js` (WAQI proxy + station filter), `gemini.js` (structured guidance, multi-turn chat with 2m hash cache, advisories)
  - `server/utils/` — `cpcb.js`, `waqiHelpers.js`, `geminiClient.js` (keep-alive + model cooldown failover), `geminiPrompts.js`, `geminiFallbacks.js`, `guidanceDefaults.js`, `advisories.js`

> **Architectural Boundary Note:** `src/utils/aqi.ts` and `server/utils/cpcb.js` intentionally maintain parallel CPCB breakpoint definitions so the Express backend deploys standalone via Vercel's `services.server.root: "server"` without cross-package path escapes.

---

## 🛡️ Security, Accessibility & Design Notes

### Security & Privacy Architecture

- **Server-Side Key Isolation:** `WAQI_API_TOKEN` and `GEMINI_API_KEY` remain strictly in `server/.env` (`.gitignore`d) and never ship in client bundles. Gemini calls authenticate via `x-goog-api-key` headers rather than URL parameters.
- **Secret-Redacting Logs & Safe Errors:** `redactSensitiveText` strips `token=...` query params and Google API key patterns from server error logs; routes return generic error messages rather than internal stack traces.
- **Transport, Header & Payload Hardening:** Helmet (`frameguard: deny`, `referrerPolicy`), environment-scoped CORS, Vercel CSP (`script-src 'self'`, `object-src 'none'`), HSTS, `10kb` JSON limit (with explicit `400` on malformed JSON), strict string/coordinate/UID validation, and `noopener,noreferrer` Share links.
- **Privacy Disclosure:** Household flags remain in browser `localStorage` and are sent only alongside city telemetry to `/api/gemini/*` when generating guidance.

### Accessibility (WCAG 2.1 AA & WAI-ARIA)

- Semantic landmarks (`<header>`, `<nav>`, `<main>`, `<section>`, `<footer>`), skip-to-main-content link, and unbroken heading hierarchy (`h1` -> `h2` -> `h3`).
- Full WAI-ARIA widgets: accessible 3-tab `BottomNav` (`Today` / `Forecast` / `Profile`), `ProfileSheet` dialog (`role="dialog"`), ARIA Combobox (`role="combobox"`, `listbox`, `option`) in `StationSearch`, `role="meter"` on the CPCB scale spectrum bar, keyboard-inspectable `role="slider"` on `DiurnalAQIChart`, focus management + Escape dismissal on modals/drawers/tooltips, `>= 44px` tap targets, and `prefers-reduced-motion` support.

### Known Limitations & Scientific Assumptions

- **24-Hour Diurnal Curve:** Shows a generalized Indian urban inversion profile calibrated so the current local hour matches live station AQI; it is a behavioral pattern aid, not a numerical NWP weather forecast.
- **Spatial Radar Pockets:** The Nearby Stations view compares surrounding typical urban micro-climates relative to the active station baseline unless a user explicitly searches and selects another physical WAQI station.
- **Exposure Dose Model:** Uses representative adult minute ventilation (~15 m³/day baseline), conservative ~45% real-world N95 fit efficiency, and ~82% HEPA reduction for relative action prioritization—not clinical medical diagnostics.

---

## 🧪 Automated Testing & Coverage

VayuCare AI includes **99 automated tests across 19 suites** (81 frontend Vitest in 17 files + 18 backend `node:test` in 2 suites), verified in CI alongside **ESLint** (`0` warnings/errors), **Prettier formatting** (`format:check`), **strict TypeScript** (`tsc --noEmit` + `tsconfig.server.json` `@ts-check`), and V8 coverage thresholds (`≥85%` Stmts/Lines, `≥80%` Branches, `≥82%` Functions):

```bash
# Run ESLint, Prettier format check & client+server TypeScript verification
npm run lint && npm run format:check && npm run typecheck

# Run both Frontend & Backend test suites
npm run test:all

# Run Vitest with V8 code coverage report & threshold gate
npm run test:coverage
```

### Test Suite Matrix

| Suite                                   |  Runner   | Tests  | Target Verification                                                                                                                                                                                                                                                                                     |
| :-------------------------------------- | :-------: | :----: | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `src/utils/aqi.test.ts`                 |  Vitest   | **19** | CPCB breakpoints (all 6 categories), honest sensor pass-through vs missing estimation flags, tailwind classes, WHO 24h multiplier math, relative timestamps.                                                                                                                                            |
| `src/utils/exposure.test.ts`            |  Vitest   | **10** | Commute normalization, baseline dose, HEPA indoor savings, N95 fit shielding, 2-part mitigation %, vulnerability weights, cigarette equivalence.                                                                                                                                                        |
| `src/components/Workflows.test.tsx`     |  Vitest   | **7**  | End-to-end `App` layout, `BottomNav` tab switching, `ProfileSheet` opening, `ChatDrawer` send/copy/clear/fallback, `ChatContextStrip` simulated/stale badges, `AdvisoryModal` raw markdown & share, `StationSearch` ARIA listbox, `DiurnalAQIChart` hover/keyboard/tap-away, `NearbyStationsView` list. |
| `src/components/Components.test.tsx`    |  Vitest   | **6**  | Rendering of Hero & expanders (`Details`, `24-hour pattern`, `How is this calculated?`), Header actions, `DailyGuidanceSection` consolidated windows & Indoor swaps toggle, `AdvisoryModal` Hindi switch, `ActionImpactCard` plain-sentence ranker.                                                     |
| `src/context/AppContext.test.tsx`       |  Vitest   | **5**  | Profile state persistence, last-known cache SWR, GPS geolocation success/error, station switching without stale overwrites, chat state persistence.                                                                                                                                                     |
| `src/hooks/useAnimatedNumber.test.ts`   |  Vitest   | **5**  | Initial render value, RAF easing loop interpolation, decimal rounding, reduced motion support.                                                                                                                                                                                                          |
| `src/services/services.test.ts`         |  Vitest   | **4**  | AQI fetch logic, geo-lookup, station search, Gemini service contracts, empty-reply guard, and HTTP error handling.                                                                                                                                                                                      |
| `src/utils/actionImpact.test.ts`        |  Vitest   | **3**  | Counterfactual Action Impact Ranker determinism, non-negative savings invariant, exclusion of adopted habits.                                                                                                                                                                                           |
| `src/utils/copilotFallback.test.ts`     |  Vitest   | **3**  | AQI-calibrated offline Copilot fallback across Good, Poor simulated, and unavailable telemetry cases.                                                                                                                                                                                                   |
| `src/utils/diurnal.test.ts`             |  Vitest   | **3**  | 24-hour diurnal curve anchoring to current hour live AQI, verdicts, and SVG Bezier spline generation.                                                                                                                                                                                                   |
| `src/utils/storage.test.ts`             |  Vitest   | **3**  | LocalStorage profile persistence, corrupt-JSON recovery, SWR city AQI caching, and Copilot history caps.                                                                                                                                                                                                |
| `src/utils/markdown.test.tsx`           |  Vitest   | **3**  | Copilot inline markdown, headings, bullets, and WhatsApp preview header/sign-off formatting.                                                                                                                                                                                                            |
| `src/utils/advisories.test.ts`          |  Vitest   | **2**  | WhatsApp RWA advisory generation in English and Hindi for family and community audiences.                                                                                                                                                                                                               |
| `src/utils/share.test.ts`               |  Vitest   | **2**  | Safe clipboard copy promise/fallback handling and `noopener,noreferrer` WhatsApp URL sharing.                                                                                                                                                                                                           |
| `src/utils/stationRadar.test.ts`        |  Vitest   | **2**  | Spatial airshed pocket generation across Delhi, Mumbai, Bengaluru, and procedural Indian cities.                                                                                                                                                                                                        |
| `src/constants/presets.test.ts`         |  Vitest   | **2**  | Completeness and validity of demo presets and Indian city registry.                                                                                                                                                                                                                                     |
| `src/components/ErrorBoundary.test.tsx` |  Vitest   | **2**  | Runtime exception boundary isolation and accessible recovery fallback UI.                                                                                                                                                                                                                               |
| `server/test/api.test.js (API)`         | Node:Test | **11** | `/api/health` + Helmet headers, `/api/aqi/*`, `/api/gemini/*` (including 400 empty-chat, cooldown failover, 2m TTL cache hit), malformed JSON 400 guard, 404 handler.                                                                                                                                   |
| `server/test/api.test.js (Utils)`       | Node:Test | **7**  | LRU cache eviction, Indian station filter/ranking, null-safe telemetry & freshness tracking, secret redaction, schema-normalized partial JSON guidance repair, calibrated Copilot fallbacks, bulletin generation.                                                                                       |

---

## 🚀 Quick Start Guide

### Prerequisites

- Node.js **v22.22.2+ or v24.x** (matching `.nvmrc` & `engines`)
- npm (v10.x or higher)

### 1. Installation

```bash
# Clone the repository
git clone https://github.com/imamhusen-cg/vayucare-ai.git
cd vayucare-ai

# Install frontend dependencies
npm install

# Install server dependencies
cd server
npm install
cd ..
```

### 2. Environment Configuration

The application runs out of the box in **Deterministic CPCB Mode**. To connect live API keys:

```bash
# In the server/ directory:
cp server/.env.example server/.env
```

Edit `server/.env`:

```env
# Free WAQI Token: https://aqicn.org/data-platform/token/
WAQI_API_TOKEN=your_waqi_token_here

# Free Google Gemini API Key: https://aistudio.google.com/app/apikey
GEMINI_API_KEY=your_gemini_api_key_here

PORT=3001
ALLOWED_ORIGIN=http://localhost:5173
```

### 3. Verification & Build

```bash
# 1. Run all unit & integration tests (Vitest + Node:Test)
npm run test:all

# 2. Verify strict TypeScript & produce production bundle
npm run build
```

### 4. Running Locally

```bash
# Terminal 1: Start API server (port 3001)
npm run server

# Terminal 2: Start Vite frontend (port 5173)
npm run dev
```

---

## 📄 License

MIT License. Built with pride for clean air and community atmospheric health across Indian cities.
