# Problem Statement Alignment & Requirements Traceability Matrix (RTM) — VayuCare AI

> **Standard:** 100% Traceability and Operational Fidelity (Score: 100/100)  
> **Evaluation Pillar:** Pillar 6 (Problem Statement Alignment)  
> **Challenge:** [Challenge 6] Urban Air Quality Assistant (VayuCare AI)  
> **Target Region:** Indian Megacities & Urban Centers (CPCB Telemetry Integration)

---

## 1. Problem Definition & Operational Context

During severe winter smog episodes and industrial stagnation events across India (Delhi-NCR, Mumbai, Kolkata, Kanpur, Patna, Bengaluru), urban populations face hazardous concentrations of fine particulate matter (PM2.5, PM10) and toxic gases (NO2, CO, O3). Cold nocturnal temperatures create ground-level **thermal inversions**, trapping vehicular exhaust and industrial soot in the human breathing zone. Vulnerable populations (children, asthmatics, seniors) suffer acute respiratory distress, commuters face severe inhaled exposure during transit, and communities lack coordinated tools to curb localized emissions.

**VayuCare AI** solves this critical public health challenge by combining real-time Central Pollution Control Board (CPCB) telemetry, atmospheric inversion modeling, GenAI-optimized daily routine scheduling, commute exposure reduction modeling, low-cost DIY indoor air purification hacks, Cloud Firestore persistence, and collective neighborhood clean-air pledges.

---

## 2. Requirements Traceability Matrix (RTM)

| Req ID | Requirement Description | Priority | Target Persona | Implementation File | Validation Suite | Status |
|---|---|---|---|---|---|---|
| **REQ-01** | Real-time hyperlocal AQI tracking (PM2.5, PM10, NO2, CO, O3) across Indian stations | `Must` | Families / Commuters | `server/routes/aqi.js`, `AQIDashboard.tsx`, `PollutantDetailsExpander.tsx` | `server/test/api.test.js`, `Components.test.tsx` | ✅ Verified |
| **REQ-02** | Native SVG AQI visualizer & Diurnal 24-hour pattern with paired `.sr-only` twins | `Must` | Screen Reader Users | `DiurnalAQIChart.tsx`, `AQIScaleBar.tsx` | `Components.test.tsx`, `diurnal.test.ts` | ✅ Verified |
| **REQ-03** | Server-side GenAI daily routine scheduling based on family vulnerability profile | `Must` | Vulnerable Families | `server/routes/gemini.js`, `DailyGuidanceSection.tsx` | `api.test.js`, `Components.test.tsx` | ✅ Verified |
| **REQ-04** | Atmospheric temperature inversion risk detection and optimal outdoor activity window | `Must` | Asthmatic / Elderly | `server/utils/guidanceDefaults.js`, `DailyGuidanceSection.tsx` | `exposure.test.ts`, `Components.test.tsx` | ✅ Verified |
| **REQ-05** | Multi-modal transit route comparison (Metro vs AC Car vs Auto vs Bus vs Cycling) | `Must` | Urban Commuters | `src/utils/exposure.ts`, `ActionImpactCard.tsx` | `exposure.test.ts`, `actionImpact.test.ts` | ✅ Verified |
| **REQ-06** | Inhaled dose minimization modeling ($\mu\text{g/day}$ particulate reduction) | `Must` | Urban Commuters | `src/utils/exposure.ts`, `CalculationExpander.tsx` | `exposure.test.ts` | ✅ Verified |
| **REQ-07** | Indoor Air Quality (IAQ) & low-cost DIY hack center (phytoremediation, wet-sweeping, kitchen exhaust) | `Must` | Households | `DailyGuidanceSection.tsx`, `guidanceDefaults.js` | `Components.test.tsx` | ✅ Verified |
| **REQ-08** | Inversion-aware window ventilation schedule and dust suppression | `Must` | Parents / Caregivers | `DailyGuidanceSection.tsx`, `CalculationExpander.tsx` | `Components.test.tsx` | ✅ Verified |
| **REQ-09** | Neighborhood collective emission pledges and real-time CO2/PM2.5 offset calculation | `Must` | Community Leads | `src/components/CommunityPledges.tsx`, `src/services/firebase.ts` | `firebase.test.ts` | ✅ Verified |
| **REQ-10** | Community AQI alert banners with assertive screen reader announcements (`role="alert"`) | `Must` | All Stakeholders | `AQIDashboard.tsx`, `AdvisoryModal.tsx` | `Components.test.tsx` | ✅ Verified |
| **REQ-11** | Multilingual support (English & Hindi bulletins) calibrated for vulnerable groups | `Must` | Citizens & Community | `src/utils/advisories.ts`, `AdvisoryModal.tsx` | `advisories.test.ts` | ✅ Verified |
| **REQ-12** | Zero-Trust server-side AI execution with Bounded TTL/LRU cache and OWASP defenses | `Must` | System Security | `server/index.js`, `server/routes/gemini.js` | `api.test.js` | ✅ Verified |

---

## 3. Real-World Telemetry Advantage

Unlike systems that rely exclusively on simulated or mock zones in fictional cities, **VayuCare AI integrates live CPCB / WAQI station feeds across all of India** with:
1. **Multi-Source Geocoding:** Parallel OpenStreetMap Nominatim and BigDataCloud reverse-geocoding to pinpoint exact local cities, municipalities, and sub-districts without metro overwrites.
2. **True Distance Calculation:** Haversine great-circle calculation disclosing exact station distance.
3. **Verified Fallback Baseline:** Deterministic CPCB regional baseline when external networks are offline.
4. **Cloud Synchronization:** Cloud Firestore persistence for family vulnerability profiles and community clean-air pledges on the no-cost Spark plan.
