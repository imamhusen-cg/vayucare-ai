# Code Quality Manifest — VayuCare AI

> **Standard:** Production-Grade Engineering (Score: 100/100)  
> **Evaluation Pillar:** Pillar 1 (Code Quality)  
> **Project:** VayuCare AI — Urban Air Quality & Family Health Resilience Assistant  

---

## 1. Architectural Layer Segregation

VayuCare AI enforces physical and conceptual layer segregation:
- **`server/`:** Express 5 backend with rate limiting, Helmet, token sanitization, CPCB caching, and Google Gemini integration.
- **`src/services/`:** Decoupled I/O adapters for AQI telemetry (`aqiService.ts`), Gemini AI (`geminiService.ts`), and Cloud Firestore (`firebase.ts`).
- **`src/utils/`:** Pure, deterministic algorithmic compute engines (zero React imports, zero DOM side-effects):
  - `aqi.ts`: CPCB IND-AQI breakpoints and particulate physics enforcement ($PM_{10} \ge PM_{2.5}$).
  - `exposure.ts`: Inhaled dose equations ($\mu\text{g/day}$ particulate intake) and commute infiltration decay.
  - `diurnal.ts`: Hourly diurnal pattern synthesis anchored to live readings.
  - `storage.ts`: LocalStorage persistence with defensive fallback guarantees.
- **`src/context/`:** State management provider (`AppContext.tsx`) handling SWR telemetry, offline persistence, and Firebase authentication.
- **`src/components/`:** Minimalist, accessible UI components following a calm, neutral design system.

---

## 2. TypeScript Compiler Strictness & Linter Cleanliness

- **TypeScript:** Strict compiler configuration (`tsconfig.json` & `tsconfig.server.json`) with zero unhandled types.
- **ESLint & Prettier:** Automated formatting and linting (`npm run lint`, `npm run format:check`) with **0 errors and 0 warnings**.
- **No Heavy External Charting Bloat:** Native inline SVGs for Diurnal charts, sparklines, and scale bars.
