// @ts-check
const { getCPCBScaleCategory, enforceParticulatePhysics, isMetroCity } = require('./cpcb');

const ALLOWED_COMMUTE_MODES = new Set([
  'Cycle',
  'Auto/Open Transit',
  'Car with AC',
  'Metro',
  'Work From Home',
  'Car',
  'Two-Wheeler',
  'Public Transit',
]);

/**
 * Truncates and strips angle brackets in linear O(n) time.
 * @param {unknown} str
 * @param {number} [maxLen]
 * @returns {string}
 */
function sanitizeString(str, maxLen = 200) {
  if (!str || typeof str !== 'string') return '';
  return str.slice(0, maxLen).replace(/[<>]/g, '').trim();
}

/**
 * Normalizes user household and commute preferences with strict allowlists.
 * @param {Record<string, any> | null | undefined} profile
 * @returns {{ city: string, hasKids: boolean, hasSenior: boolean, hasRespiratoryIssues: boolean, commuteMode: string, hasAirPurifier: boolean }}
 */
function sanitizeProfile(profile) {
  const rawMode = sanitizeString(profile?.commuteMode || 'Car with AC', 50);
  return {
    city: sanitizeString(profile?.city || 'Delhi', 50),
    hasKids: Boolean(profile?.hasKids),
    hasSenior: Boolean(profile?.hasSenior),
    hasRespiratoryIssues: Boolean(profile?.hasRespiratoryIssues),
    commuteMode: ALLOWED_COMMUTE_MODES.has(rawMode) ? rawMode : 'Car with AC',
    hasAirPurifier: Boolean(profile?.hasAirPurifier),
  };
}

/**
 * Clamps incoming telemetry values and preserves estimation transparency flags.
 * @param {Record<string, any> | null | undefined} aqiData
 * @returns {Record<string, any>}
 */
function sanitizeAQIData(aqiData) {
  const rawAqi = Number(aqiData?.aqi);
  const aqi = Number.isFinite(rawAqi) ? Math.min(1000, Math.max(0, Math.round(rawAqi))) : 0;
  const rawPm25 = aqiData?.pm25 != null ? Number(aqiData.pm25) : null;
  const rawPm10 = aqiData?.pm10 != null ? Number(aqiData.pm10) : null;
  const { pm25, pm10, pm25Estimated, pm10Estimated } = enforceParticulatePhysics(
    aqi,
    rawPm25,
    rawPm10
  );

  const rawNo2 = Number(aqiData?.no2);
  const rawO3 = Number(aqiData?.o3);

  return {
    city: sanitizeString(aqiData?.city || 'Delhi', 50),
    aqi,
    pm25,
    pm10,
    pm25Estimated: Boolean(aqiData?.pm25Estimated ?? pm25Estimated),
    pm10Estimated: Boolean(aqiData?.pm10Estimated ?? pm10Estimated),
    no2: Number.isFinite(rawNo2) && rawNo2 >= 0 ? Math.min(1000, rawNo2) : 0,
    o3: Number.isFinite(rawO3) && rawO3 >= 0 ? Math.min(1000, rawO3) : 0,
    aqiCategory: sanitizeString(aqiData?.aqiCategory || getCPCBScaleCategory(aqi), 50),
    lastUpdated: sanitizeString(aqiData?.lastUpdated || '', 50),
    stationName: sanitizeString(aqiData?.stationName || '', 100),
    isDemoData: Boolean(aqiData?.isDemoData),
  };
}

/**
 * Filters and caps multi-turn conversation history for Gemini chat grounding.
 * @param {unknown} rawHistory
 * @returns {Array<{ role: 'user' | 'assistant', text: string }>}
 */
function sanitizeHistory(rawHistory) {
  if (!Array.isArray(rawHistory)) return [];
  return rawHistory
    .slice(-6)
    .filter(
      (turn) =>
        turn &&
        (turn.role === 'user' || turn.role === 'assistant') &&
        typeof turn.text === 'string' &&
        turn.text.trim()
    )
    .map((turn) => ({
      role: turn.role,
      text: sanitizeString(turn.text, 300),
    }));
}

/**
 * Builds the structured JSON guidance prompt grounded in CPCB telemetry and transit infrastructure.
 * @param {Record<string, any>} profile
 * @param {Record<string, any>} aqiData
 * @returns {string}
 */
function buildGuidancePrompt(profile, aqiData) {
  const city = aqiData.city || profile.city || 'Indian City';
  const hasMetro = isMetroCity(city);

  return `You are VayuCare AI, an expert air quality health advisor for Indian urban families.

REAL-TIME AIR QUALITY DATA (fetched live — DO NOT modify or fabricate these numbers):
${JSON.stringify(aqiData, null, 2)}

HOUSEHOLD PROFILE:
${JSON.stringify(profile, null, 2)}

TRANSIT INFRASTRUCTURE CONSTRAINTS FOR "${city}":
${
  hasMetro
    ? `The city of ${city} has an operational Metro rapid transit system. Metro recommendations are appropriate.`
    : `The city of ${city} does NOT have an operational Metro rapid rail system. NEVER recommend "Metro", "subway", or rail transit. Instead, recommend AC electric or city buses, organized carpools with cabin recirculation on, or off-peak travel timing.`
}

Based STRICTLY on the above AQI data, transit constraints, and household profile, generate personalized air quality guidance using the official Indian CPCB National Air Quality Index (IND-AQI) breakpoints (0–50 Good, 51–100 Satisfactory, 101–200 Moderate, 201–300 Poor, 301–400 Very Poor, 401–500 Severe).

STRICT SCHEMA CONSTRAINT:
Every recommendation and strategy field (recommendation, commuteAdvice, errandBundling, windowStrategy, purifierAdvice, healthImpact, envImpact) MUST contain EXACTLY TWO concise, actionable sentences. NEVER return a single word like "open", "closed", or "partial".

Return a JSON object with this EXACT structure:
{
  "summary": {
    "alertLevel": "good|satisfactory|moderate|poor|veryPoor|severe",
    "headline": "one sharp sentence describing today's air quality situation",
    "mainRisk": "primary health risk in one sentence referencing actual PM2.5 value"
  },
  "routinePlanner": {
    "morning": {
      "timeWindow": "6:00 AM – 9:00 AM",
      "recommendation": "EXACTLY 2 concise, actionable sentences with morning timing and protective advice",
      "actions": ["action1", "action2", "action3"],
      "maskRequired": true,
      "outdoorSafe": false
    },
    "afternoon": {
      "timeWindow": "12:00 PM – 4:00 PM",
      "recommendation": "EXACTLY 2 concise, actionable sentences explaining midday safe window and movement timing",
      "actions": ["action1", "action2"],
      "maskRequired": true,
      "outdoorSafe": false
    },
    "evening": {
      "timeWindow": "5:00 PM – 9:00 PM",
      "recommendation": "EXACTLY 2 concise, actionable sentences for evening traffic rush and bedtime prep",
      "actions": ["action1", "action2", "action3"],
      "maskRequired": true,
      "outdoorSafe": false
    },
    "commuteAdvice": "EXACTLY 2 concise, actionable sentences based on user's commute mode and AQI",
    "errandBundling": "EXACTLY 2 concise, actionable sentences on batching outdoor errands to minimize exposure"
  },
  "indoorAQ": {
    "windowStrategy": "EXACTLY 2 concise, actionable sentences detailing optimal window opening/closing schedule (NEVER return a single word like 'open' or 'closed')",
    "purifierAdvice": "EXACTLY 2 concise, actionable sentences tailored to whether user has purifier or not",
    "zeroCostTips": ["tip1", "tip2", "tip3"],
    "kitchenTips": ["tip1", "tip2"],
    "plantSuggestions": ["plant1 (note)", "plant2 (note)"]
  },
  "sustainableAlternatives": [
    {
      "action": "action name",
      "category": "transport|indoor|lifestyle|diet",
      "healthImpact": "EXACTLY 2 concise, actionable sentences explaining PM2.5 exposure reduction benefit",
      "envImpact": "EXACTLY 2 concise, actionable sentences explaining environmental emissions benefit",
      "difficulty": "easy|medium|hard",
      "urgency": "today|this-week|long-term"
    }
  ],
  "vulnerableGroupAlerts": {
    "children": "specific advice if hasKids=true, otherwise null",
    "seniors": "specific advice if hasSenior=true, otherwise null",
    "respiratory": "specific advice if hasRespiratoryIssues=true, otherwise null"
  }
}`;
}

/**
 * Builds the conversational Copilot prompt grounded in station readings and history.
 * @param {string} question
 * @param {Record<string, any>} profile
 * @param {Record<string, any>} aqiData
 * @param {Array<{ role: 'user' | 'assistant', text: string }>} history
 * @returns {string}
 */
function buildChatPrompt(question, profile, aqiData, history) {
  const city = aqiData.city || profile.city || 'your area';
  const aqi = aqiData.aqi;
  const pm25 = aqiData.pm25;
  const pm10 = aqiData.pm10;
  const cpcbCategory = aqiData.aqiCategory || getCPCBScaleCategory(aqi);
  const hasMetro = isMetroCity(city);
  const historyBlock =
    history.length > 0
      ? `\nRECENT CONVERSATION CONTEXT (last ${history.length} turns):\n${history.map((h) => `${h.role === 'user' ? 'User' : 'Copilot'}: ${h.text}`).join('\n')}\n`
      : '';

  return `You are VayuCare Copilot, an elite real-time atmospheric intelligence and air quality health advisor for citizens in India.${historyBlock}

STRICT GROUNDED TELEMETRY (LIVE CPCB SENSORS — CITE ACCURATELY):
- Active City: ${city} (Sensor Station: "${aqiData.stationName}")
- National Air Quality Index (IND-AQI): ${aqi} (${cpcbCategory})
- Fine Particulate (PM2.5): ${pm25} µg/m³${aqiData.pm25Estimated ? ' (estimated from AQI)' : ''} (WHO 24h Guideline: 15 µg/m³)
- Coarse Particulate (PM10): ${pm10} µg/m³${aqiData.pm10Estimated ? ' (estimated from AQI)' : ''}
- Photochemical Smog: NO2 ${aqiData.no2} µg/m³, O3 ${aqiData.o3} µg/m³
- City Metro Rail Available: ${hasMetro ? 'YES (Operational Metro rail available)' : 'NO (No Metro rail in this city — recommend AC electric buses, carpool with recirculation, or off-peak travel instead)'}

USER HOUSEHOLD RISK PROFILE:
- Daily Commute Mode: ${profile.commuteMode}
- Young Children at Home: ${profile.hasKids ? 'YES (higher minute ventilation rate, +25% lung dose factor per kg)' : 'NO'}
- Senior Citizens at Home: ${profile.hasSenior ? 'YES (elevated cardiovascular and stroke susceptibility)' : 'NO'}
- Asthma / COPD / Respiratory Condition: ${profile.hasRespiratoryIssues ? 'YES (airway hyper-reactivity to PM2.5 and nitrogen dioxide)' : 'NO'}
- HEPA Air Purifier: ${profile.hasAirPurifier ? 'YES (HEPA filtration active indoors)' : 'NO (No purifier, rely on damp-mopping and room sealing)'}

USER QUESTION: "${question}"

RESPONSE GUIDELINES:
Format your response using clean, scannable Markdown with clear bold section headings and scannable bullet points:
1. **Direct Verdict** (Bold, direct, unequivocal answer to their specific query)
2. **CPCB Telemetry Grounding** (Explicitly cite the active city "${city}", AQI ${aqi} (${cpcbCategory}), PM2.5 ${pm25} µg/m³, and PM10 ${pm10} µg/m³)
3. **Household & Commute Safeguards** (2-3 concise bullet points tailored directly to their commute: "${profile.commuteMode}" and active household vulnerabilities)
4. **Protective Alternative / Reassurance** (One positive, actionable indoor or scheduling adaptation)

Keep response under 160 words, authoritative, compassionate, and highly practical.`;
}

/**
 * Builds the bilingual WhatsApp community bulletin prompt for RWA, families, or schools.
 * @param {Record<string, any>} aqiData
 * @param {'rwa' | 'family' | 'school'} audience
 * @param {'en' | 'hi'} language
 * @returns {string}
 */
function buildAdvisoryPrompt(aqiData, audience, language) {
  const audienceDirectives = {
    school: `TARGET AUDIENCE: School Administration, Teachers, and Parents.
Key Focus: Morning student bus and van commute exposure, mandatory N95 masking, suspension of outdoor morning assemblies and physical education (PT) drills, classroom window closures during inversion hours, sports day postponement, and notifying parents of child respiratory vulnerability (+25% higher minute ventilation per kg).`,
    family: `TARGET AUDIENCE: Household, Families, and Senior Citizens.
Key Focus: Postponing elder morning walks until after 12:00 PM, keeping prescription inhalers/bronchodilators accessible, running bedroom HEPA air purifiers, damp mopping floors to bind fine particulate dust, avoiding incense/dhoop, and sealing drafty doors and windows facing roads.`,
    rwa: `TARGET AUDIENCE: Neighborhood Resident Welfare Association (RWA) and Society Residents.
Key Focus: Society-wide community safeguards, equipping security guards and maintenance staff with N95 masks, strictly banning dry sweeping of society driveways (mandate wet-sprinkling), banning leaf and waste burning, creating clean-air community rooms in the clubhouse, and restricting exterior diesel generator idling.`,
  };

  const languageDirective =
    language === 'hi'
      ? 'LANGUAGE: Write the entire bulletin in fluent, natural Hindi (Devanagari script) with WhatsApp formatting (*bold* headings and clean bullets). Use accessible words that Indian residents and parents understand easily.'
      : 'LANGUAGE: Write in clear, crisp Indian English with WhatsApp formatting (*bold* headings and clean bullets).';

  return `You are VayuCare AI, generating a WhatsApp Community Advisory Bulletin for Indian citizens.

ACTIVE CPCB TELEMETRY (Grounded in live station readings):
- City: ${aqiData.city} (Station: ${aqiData.stationName})
- IND-AQI: ${aqiData.aqi} (${aqiData.aqiCategory})
- Fine Particulate (PM2.5): ${aqiData.pm25} µg/m³
- Coarse Particulate (PM10): ${aqiData.pm10} µg/m³

${audienceDirectives[audience]}
${languageDirective}

WHATSAPP FORMATTING GUIDELINES:
- Use *bold* for headings and section titles
- Start with a clear header including the city name, active AQI, and CPCB category
- Provide 3-4 distinct, high-impact, audience-tailored action items with bullet points (•)
- Close with a brief community sign-off line: "— *VayuCare Atmospheric Intelligence*"
- Keep total message length between 100 and 160 words.

Return a JSON object: {"advisory": "the WhatsApp formatted text"}`;
}

module.exports = {
  sanitizeString,
  sanitizeProfile,
  sanitizeAQIData,
  sanitizeHistory,
  buildGuidancePrompt,
  buildChatPrompt,
  buildAdvisoryPrompt,
};
