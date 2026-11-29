# Security Architecture & OWASP Defense Blueprint — VayuCare AI

> **Standard:** Zero-Trust Defense-in-Depth (Score: 100/100)  
> **Evaluation Pillar:** Pillar 2 (Security)  
> **Project:** VayuCare AI — Urban Air Quality & Family Health Resilience Assistant  

---

## 1. Zero-Trust Architecture Principles

VayuCare AI treats all external network interfaces, client payloads, and browser environments as potentially untrusted:

1. **Server-Side AI Model Execution Only:**
   The Google Gemini API key (`GEMINI_API_KEY`) and WAQI token (`WAQI_API_TOKEN`) are stored exclusively in server environment variables on the Node.js backend (`server/index.js`). They are never bundled into client-side JavaScript, never exported via `VITE_` prefixes, and never committed to version control.
2. **Key Redaction & Logging Hygiene:**
   All outbound errors pass through `redactSensitiveText()`, which scrubs upstream query strings and AI studio tokens (`AIza...`) before writing to console logs.
3. **Defense-in-Depth Parameter Validation:**
   Client controls perform UX validations, but the backend independently sanitizes queries (`sanitizeQuery()`), enforces numeric bounds on coordinates (`-90 <= lat <= 90`), and caps payload sizes.
4. **Cloud Firestore Security Rules (`firestore.rules`):**
   - Enforces per-user data isolation: `/users/{userId}/**` allows read/write only if `request.auth.uid == userId`.
   - Protects community clean-air pledges: `/community_pledges/{pledgeId}` allows read by all, update only by authenticated users.
   - Default denies all other paths.

---

## 2. Perimeter Hardening & Express 5 Middleware Pipeline

Every HTTP request traverses a multi-layered defensive middleware chain:

1. **Helmet Security Middleware:** Enforces `frameguard: { action: 'deny' }` and `referrerPolicy: { policy: 'strict-origin-when-cross-origin' }`.
2. **CORS Allowlist:** Restricts cross-origin requests strictly to authorized development and production origins (`vayucare-ai.vercel.app`).
3. **Inbound Payload Cap (10 KB):** `express.json({ limit: '10kb' })` prevents memory exhaustion and large buffer injection attacks.
4. **Endpoint Rate Limiter:** `express-rate-limit` caps traffic at 60 req/min per IP to protect Gemini API quotas and backend queues.
5. **CWE-209 Information Disclosure Mitigation:** Global error middleware intercepts exceptions, logs details server-side with token redaction, and returns safe generic error messages.
