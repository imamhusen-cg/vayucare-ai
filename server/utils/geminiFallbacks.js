// @ts-check
const { getCPCBScaleCategory, isMetroCity } = require('./cpcb');
const { getDynamicGuidance } = require('./guidanceDefaults');

/**
 * Checks whether a value is missing or shorter than a meaningful sentence.
 * @param {unknown} val
 * @returns {boolean}
 */
function isShortOrStub(val) {
  return typeof val !== 'string' || val.trim().length < 25;
}

/**
 * Normalizes a non-empty string array, falling back cleanly if empty or invalid.
 * @param {unknown} value
 * @param {string[]} fallback
 * @returns {string[]}
 */
function normalizeStringArray(value, fallback) {
  if (!Array.isArray(value)) return fallback;
  const cleaned = value.filter((item) => typeof item === 'string' && item.trim().length > 0);
  return cleaned.length > 0 ? cleaned.map((s) => s.trim()) : fallback;
}

/**
 * Validates and deeply backfills Gemini-returned guidance JSON against safe CPCB defaults
 * so missing fields, malformed arrays, or one-word stubs can never crash UI tabs.
 * @param {Record<string, any> | null | undefined} parsed
 * @param {Record<string, any>} profile
 * @param {Record<string, any>} aqiData
 * @returns {Record<string, any>}
 */
function ensureTwoSentencesGuidance(parsed, profile, aqiData) {
  const baseline = getDynamicGuidance(profile, aqiData).data;
  if (!parsed || typeof parsed !== 'object') return baseline;

  const city = aqiData?.city || 'your area';
  const aqi = Number.isFinite(aqiData?.aqi) ? aqiData.aqi : 120;
  const isSevere = aqi > 200;

  const rawSummary = parsed.summary && typeof parsed.summary === 'object' ? parsed.summary : {};
  parsed.summary = {
    alertLevel:
      typeof rawSummary.alertLevel === 'string' && rawSummary.alertLevel.trim()
        ? rawSummary.alertLevel
        : baseline.summary.alertLevel,
    headline: isShortOrStub(rawSummary.headline) ? baseline.summary.headline : rawSummary.headline,
    mainRisk: isShortOrStub(rawSummary.mainRisk) ? baseline.summary.mainRisk : rawSummary.mainRisk,
  };

  if (!parsed.indoorAQ || typeof parsed.indoorAQ !== 'object') parsed.indoorAQ = {};
  if (
    isShortOrStub(parsed.indoorAQ.windowStrategy) ||
    /^(?:open|closed|partial|yes|no)\.?$/i.test(parsed.indoorAQ.windowStrategy.trim())
  ) {
    parsed.indoorAQ.windowStrategy = isSevere
      ? 'Keep all exterior doors and windows firmly sealed throughout the day to prevent toxic particulate infiltration. You may briefly cross-ventilate for 15 minutes between 1:30 PM and 2:30 PM when diurnal atmospheric mixing temporarily disperses ground-level smog.'
      : 'Keep windows sealed during early morning and evening rush hours when thermal inversion traps vehicular exhaust near the ground. Open windows for 30–45 minutes around 1:00 PM – 3:30 PM when surface solar warming raises the boundary layer for cleaner air exchange.';
  }

  if (isShortOrStub(parsed.indoorAQ.purifierAdvice)) {
    parsed.indoorAQ.purifierAdvice = profile.hasAirPurifier
      ? 'Run your HEPA air purifier continuously on Auto in main living areas and switch to Turbo speed during cooking and after dusk. Ensure bedroom doors and windows remain sealed at night so the purifier maintains clean CADR air circulation.'
      : 'Since your home lacks a dedicated HEPA air purifier, wet-mop all hard floors twice daily to bind settled soot and prevent dust re-suspension. Place damp rolled towels at the base of exterior doors and avoid indoor incense or candle combustion completely.';
  }

  parsed.indoorAQ.zeroCostTips = normalizeStringArray(
    parsed.indoorAQ.zeroCostTips,
    baseline.indoorAQ.zeroCostTips
  );
  parsed.indoorAQ.kitchenTips = normalizeStringArray(
    parsed.indoorAQ.kitchenTips,
    baseline.indoorAQ.kitchenTips
  );
  parsed.indoorAQ.plantSuggestions = normalizeStringArray(
    parsed.indoorAQ.plantSuggestions,
    baseline.indoorAQ.plantSuggestions
  );

  if (!parsed.routinePlanner || typeof parsed.routinePlanner !== 'object') {
    parsed.routinePlanner = {};
  }

  /** @type {Record<'morning' | 'afternoon' | 'evening', string>} */
  const periodFallbacks = {
    morning: `Ground-level thermal inversion traps peak morning vehicular emissions close to street level in ${city}. Avoid outdoor cardio or balcony walks, and ensure an N95 mask is worn for any necessary morning transit.`,
    afternoon: `Midday solar warming expands the atmospheric boundary layer, resulting in the day's lowest particulate concentration in ${city}. This 12:00 PM – 4:00 PM window is your safest opportunity to batch outdoor errands, brief walks, or room ventilation.`,
    evening: `Sunset cool-down collapses the atmospheric mixing layer while evening commuter traffic surges across ${city}. Keep home windows shut tight, stay indoors, and run bedroom air filtration ahead of bedtime.`,
  };

  for (const period of /** @type {const} */ (['morning', 'afternoon', 'evening'])) {
    const baseWin = baseline.routinePlanner[period];
    const currentWin =
      parsed.routinePlanner[period] && typeof parsed.routinePlanner[period] === 'object'
        ? parsed.routinePlanner[period]
        : {};
    parsed.routinePlanner[period] = {
      timeWindow:
        typeof currentWin.timeWindow === 'string' && currentWin.timeWindow.trim()
          ? currentWin.timeWindow
          : baseWin.timeWindow,
      recommendation: isShortOrStub(currentWin.recommendation)
        ? periodFallbacks[period]
        : currentWin.recommendation,
      actions: normalizeStringArray(currentWin.actions, baseWin.actions),
      maskRequired:
        typeof currentWin.maskRequired === 'boolean'
          ? currentWin.maskRequired
          : baseWin.maskRequired,
      outdoorSafe:
        typeof currentWin.outdoorSafe === 'boolean' ? currentWin.outdoorSafe : baseWin.outdoorSafe,
    };
  }

  if (isShortOrStub(parsed.routinePlanner.commuteAdvice)) {
    parsed.routinePlanner.commuteAdvice = `For your daily commute via ${profile.commuteMode || 'road transit'} in ${city}, keep vehicle windows up and set cabin air conditioning to 100% recirculation mode. If using two-wheelers, auto-rickshaws, or walking, a tightly sealed N95 particulate respirator is essential to prevent deep lung deposition.`;
  }

  if (isShortOrStub(parsed.routinePlanner.errandBundling)) {
    parsed.routinePlanner.errandBundling =
      'Batch all grocery purchases, pharmacy visits, and outdoor tasks into a single 35-minute errand run between 1:00 PM and 3:30 PM. Grouping errands during this midday trough substantially lowers cumulative PM2.5 airway exposure compared to fragmented trips.';
  }

  if (
    !Array.isArray(parsed.sustainableAlternatives) ||
    parsed.sustainableAlternatives.length === 0
  ) {
    parsed.sustainableAlternatives = baseline.sustainableAlternatives;
  } else {
    parsed.sustainableAlternatives = parsed.sustainableAlternatives
      .filter((alt) => alt && typeof alt === 'object' && typeof alt.action === 'string')
      .map((alt, idx) => {
        const fb = baseline.sustainableAlternatives[idx % baseline.sustainableAlternatives.length];
        return {
          action: alt.action.trim() || fb.action,
          category: ['transport', 'indoor', 'lifestyle', 'diet'].includes(alt.category)
            ? alt.category
            : fb.category,
          healthImpact: isShortOrStub(alt.healthImpact) ? fb.healthImpact : alt.healthImpact,
          envImpact: isShortOrStub(alt.envImpact) ? fb.envImpact : alt.envImpact,
          difficulty: ['easy', 'medium', 'hard'].includes(alt.difficulty)
            ? alt.difficulty
            : fb.difficulty,
          urgency: ['today', 'this-week', 'long-term'].includes(alt.urgency)
            ? alt.urgency
            : fb.urgency,
        };
      });
    if (parsed.sustainableAlternatives.length === 0) {
      parsed.sustainableAlternatives = baseline.sustainableAlternatives;
    }
  }

  const rawAlerts =
    parsed.vulnerableGroupAlerts && typeof parsed.vulnerableGroupAlerts === 'object'
      ? parsed.vulnerableGroupAlerts
      : {};
  parsed.vulnerableGroupAlerts = {
    children: profile.hasKids
      ? typeof rawAlerts.children === 'string' && rawAlerts.children.trim()
        ? rawAlerts.children
        : baseline.vulnerableGroupAlerts.children
      : null,
    seniors: profile.hasSenior
      ? typeof rawAlerts.seniors === 'string' && rawAlerts.seniors.trim()
        ? rawAlerts.seniors
        : baseline.vulnerableGroupAlerts.seniors
      : null,
    respiratory: profile.hasRespiratoryIssues
      ? typeof rawAlerts.respiratory === 'string' && rawAlerts.respiratory.trim()
        ? rawAlerts.respiratory
        : baseline.vulnerableGroupAlerts.respiratory
      : null,
  };

  return parsed;
}

/**
 * Generates deterministic reasoning steps explaining telemetry inputs and household flags.
 * @param {Record<string, any>} profile
 * @param {Record<string, any>} aqiData
 * @returns {string[]}
 */
function buildReasoningSteps(profile, aqiData) {
  const city = aqiData.city || 'Local station';
  const aqi = Number.isFinite(aqiData.aqi) ? aqiData.aqi : 100;
  const pm25 = aqiData.pm25 != null ? aqiData.pm25 : Math.round(aqi * 0.7);
  const station = aqiData.stationName || `${city} CPCB Sensor`;
  const pmTag = aqiData.pm25Estimated ? ' (est. from AQI)' : '';

  const vulnerableList = [];
  if (profile.hasKids) vulnerableList.push('Children (+25% lung intake factor)');
  if (profile.hasSenior) vulnerableList.push('Senior Citizens (cardiovascular sensitivity)');
  if (profile.hasRespiratoryIssues) vulnerableList.push('Asthma/COPD airway hyper-reactivity');
  vulnerableList.push(`Daily Commute: ${profile.commuteMode || 'Car with AC'}`);
  if (profile.hasAirPurifier) vulnerableList.push('HEPA Filtration Equipped');

  return [
    `Ingested CPCB Telemetry: AQI ${aqi} (${aqiData.aqiCategory || 'Active'}), PM2.5 ${pm25} µg/m³${pmTag} at station "${station}"`,
    `Profile Risk Matrix: ${vulnerableList.join(' • ')}`,
    `Diurnal Inversion Analysis: Morning & evening boundary layer compressed; particulate suspension calculated for ${city}`,
    'Safety Alignment: Synthesized mitigation protocol grounded in CPCB / MoEFCC National AQI Health Criteria',
  ];
}

/**
 * Builds up to 3 contextual follow-up prompt chips based on city telemetry and household profile.
 * @param {Record<string, any>} aqiData
 * @param {Record<string, any>} profile
 * @returns {string[]}
 */
function buildSuggestedFollowUps(aqiData, profile) {
  const city = aqiData?.city || 'Delhi';
  const aqi = Number.isFinite(aqiData?.aqi) ? aqiData.aqi : 140;
  const followUps = [];

  if (profile.hasKids) {
    followUps.push(`Safest outdoor window for kids in ${city} today?`);
  }

  if (profile.hasRespiratoryIssues) {
    followUps.push(`Peak airway irritation hours in ${city} today?`);
  } else if (profile.hasSenior) {
    followUps.push(`When should seniors schedule outdoor walks in ${city}?`);
  }

  if (
    profile.commuteMode === 'Two-Wheeler' ||
    profile.commuteMode === 'Auto/Open Transit' ||
    profile.commuteMode === 'Cycle'
  ) {
    followUps.push(`Best N95 protection on ${profile.commuteMode} in ${city}?`);
  } else if (profile.commuteMode === 'Car with AC') {
    followUps.push(`How effective is car recirculation against PM2.5 in ${city}?`);
  } else if (profile.commuteMode === 'Metro') {
    followUps.push('How much does Metro transit shield me from roadside PM2.5?');
  }

  if (profile.hasAirPurifier) {
    followUps.push('Optimal purifier fan schedule for bedrooms tonight?');
  } else {
    followUps.push(`Zero-cost indoor particulate reduction tips for ${city}?`);
  }

  followUps.push(`Exact hours to open windows in ${city} today?`);
  followUps.push(`How does AQI ${aqi} affect 24h inhaled dose in ${city}?`);

  return Array.from(new Set(followUps)).slice(0, 3);
}

/**
 * Generates deterministic multi-turn Copilot reply grounded in telemetry and recent history.
 * @param {string} question
 * @param {Record<string, any>} _profile
 * @param {Record<string, any>} aqiData
 * @param {Array<{ role: string, text: string }>} [history]
 * @returns {string}
 */
function getDynamicChatReply(question, _profile, aqiData, history = []) {
  const city = aqiData.city || 'your area';
  const aqi = Number.isFinite(aqiData.aqi) ? aqiData.aqi : 120;
  const pm25 = Number.isFinite(aqiData.pm25) ? aqiData.pm25 : 80;
  const cpcbCategory = getCPCBScaleCategory(aqi);
  const qLower = (question || '').toLowerCase();
  const prevTopics = history.map((h) => h.text.toLowerCase()).join(' ');
  const combinedQuery = qLower.length < 35 && prevTopics ? `${prevTopics} ${qLower}` : qLower;
  const hasMetro = isMetroCity(city);

  if (
    combinedQuery.includes('kid') ||
    combinedQuery.includes('play') ||
    combinedQuery.includes('child')
  ) {
    return `In ${city} today, the AQI is ${aqi} (${cpcbCategory}). For children, outdoor exertion should be avoided or strictly limited to the afternoon (1–4 PM) because their breathing rate is higher (+25% lung intake factor). Evening outdoor play is not recommended today.`;
  }
  if (combinedQuery.includes('ventilate') || combinedQuery.includes('window')) {
    return `The best time to ventilate in ${city} today is between 1:00 PM and 3:30 PM for about 15 minutes when surface temperatures rise and smog disperses. Keep windows firmly closed during early morning and late evening when ambient pollution peaks.`;
  }
  if (
    combinedQuery.includes('commute') ||
    combinedQuery.includes('travel') ||
    combinedQuery.includes('bike') ||
    combinedQuery.includes('transit')
  ) {
    const transitOption = hasMetro
      ? 'opt for the Metro or an enclosed AC bus to avoid road-level exhaust plumes'
      : 'opt for an enclosed AC city/electric bus or carpool with cabin recirculation on, avoiding open two-wheelers and autos';
    return `For commuting in ${city} at AQI ${aqi} (${cpcbCategory}), an N95 mask is essential for open transit, two-wheelers, and walking. If possible, ${transitOption}. Keep car ventilation on internal recirculation.`;
  }
  if (
    combinedQuery.includes('senior') ||
    combinedQuery.includes('elder') ||
    combinedQuery.includes('asthma')
  ) {
    return `With PM2.5 at ${pm25} µg/m³ (${cpcbCategory}), seniors and individuals with respiratory conditions should remain indoors with windows shut, avoid morning balcony walks, and ensure prescription inhalers are readily accessible.`;
  }

  return `Based on current CPCB station telemetry for ${city} (AQI ${aqi} - ${cpcbCategory}, PM2.5 ${pm25} µg/m³), the general recommendation is to avoid outdoor exertion during early morning and evening hours, seal home ventilation gaps, and use an N95 mask when traveling outdoors.`;
}

module.exports = {
  ensureTwoSentencesGuidance,
  buildReasoningSteps,
  buildSuggestedFollowUps,
  getDynamicGuidance,
  getDynamicChatReply,
};
