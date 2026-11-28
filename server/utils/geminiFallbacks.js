// @ts-check
const { getCPCBScaleCategory, isMetroCity } = require('./cpcb');
const { getDynamicGuidance } = require('./guidanceDefaults');
const { computeDataFreshness } = require('./geminiPrompts');

const AIR_QUALITY_TOPIC_RE =
  /\b(aqi|pm2\.?5|pm10|no2|ozone|o3|so2|co|smog|pollut|air|breath|lung|asthma|copd|respirat|allerg|mask|n95|purifier|hepa|ventilat|window|door|outdoor|indoor|walk|run|jog|cycl|exercise|play|kid|child|senior|elder|commut|travel|metro|bus|car|auto|forecast|tomorrow|tonight|morning|afternoon|evening|hour|when|today|now|status|station|source|sensor|city|weather|inversion|safe|health|dose|cigarette|clean|dust|sweep|incense|plant)\b/i;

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
 * Generates deterministic reasoning steps explaining actual telemetry inputs, freshness, and household flags.
 * @param {Record<string, any>} profile
 * @param {Record<string, any>} aqiData
 * @returns {string[]}
 */
function buildReasoningSteps(profile, aqiData) {
  const city = aqiData.city || profile?.city || 'Selected area';
  const station = aqiData.stationName || `${city} station`;
  const freshness = computeDataFreshness(aqiData);
  const dataStateLabel = aqiData.isDemoData
    ? 'Simulated baseline (live station unavailable)'
    : 'Station reading';

  const telemetryStep =
    aqiData.aqi !== null && Number.isFinite(aqiData.aqi)
      ? `${dataStateLabel}: AQI ${aqiData.aqi} (${aqiData.aqiCategory || getCPCBScaleCategory(aqiData.aqi)}), PM2.5 ${aqiData.pm25 ?? 'not reported'} µg/m³${aqiData.pm25Estimated ? ' (est.)' : ''} at "${station}" (${freshness.summary})`
      : `Station telemetry unavailable for "${station}" — defaulting to cautious general guidance without fabricating metrics`;

  const vulnerableList = [];
  if (profile.hasKids) vulnerableList.push('Children (+25% lung intake factor)');
  if (profile.hasSenior) vulnerableList.push('Senior Citizens (cardiovascular sensitivity)');
  if (profile.hasRespiratoryIssues) vulnerableList.push('Asthma/COPD airway hyper-reactivity');
  vulnerableList.push(`Commute: ${profile.commuteMode || 'Car with AC'}`);
  if (profile.hasAirPurifier) vulnerableList.push('HEPA Purifier Active');

  return [
    telemetryStep,
    `Profile Matrix: ${vulnerableList.join(' • ')}`,
    'Standards Alignment: Grounded in Indian CPCB IND-AQI health criteria & general urban dispersion patterns (non-forecast)',
  ];
}

/**
 * Builds up to 3 contextual follow-up prompt chips based on city telemetry and household profile.
 * @param {Record<string, any>} aqiData
 * @param {Record<string, any>} profile
 * @returns {string[]}
 */
function buildSuggestedFollowUps(aqiData, profile) {
  const city = aqiData?.city || 'my area';
  const followUps = [];

  if (profile.hasKids) {
    followUps.push(`Can kids play outside in ${city} right now?`);
  }

  if (profile.hasRespiratoryIssues) {
    followUps.push(`What respiratory precautions apply at today's AQI in ${city}?`);
  } else if (profile.hasSenior) {
    followUps.push(`Are outdoor walks safe for seniors in ${city} right now?`);
  }

  if (
    profile.commuteMode === 'Two-Wheeler' ||
    profile.commuteMode === 'Auto/Open Transit' ||
    profile.commuteMode === 'Cycle'
  ) {
    followUps.push(`How should I protect my ${profile.commuteMode} commute in ${city}?`);
  } else if (profile.commuteMode === 'Car with AC') {
    followUps.push(`Does AC recirculation block PM2.5 in ${city} traffic?`);
  } else if (profile.commuteMode === 'Metro') {
    followUps.push(`Do I need a mask on outdoor platforms in ${city}?`);
  }

  if (profile.hasAirPurifier) {
    followUps.push('How should I run my HEPA purifier today?');
  } else {
    followUps.push(`Best low-cost ways to reduce indoor dust in ${city}?`);
  }

  followUps.push(`What are the latest pollutant levels in ${city}?`);
  followUps.push(`Should I open windows for ventilation in ${city}?`);

  return Array.from(new Set(followUps)).slice(0, 3);
}

/**
 * Builds an accurate, AQI-calibrated, honesty-first reply when live Gemini is unavailable
 * or returns invalid output. Distinguishes live readings, simulated fallbacks, stale data,
 * missing pollutants, forecasts, and off-topic questions.
 * @param {string} question
 * @param {Record<string, any>} profile
 * @param {Record<string, any>} aqiData
 * @param {Array<{ role: string, text: string }>} [history]
 * @returns {string}
 */
function getDynamicChatReply(question, profile, aqiData, history = []) {
  const city = aqiData?.city || profile?.city || 'your selected area';
  const aqi = Number.isFinite(aqiData?.aqi) ? Number(aqiData.aqi) : null;
  const pm25 = Number.isFinite(aqiData?.pm25) ? Number(aqiData.pm25) : null;
  const pm10 = Number.isFinite(aqiData?.pm10) ? Number(aqiData.pm10) : null;
  const cpcbCategory = aqi !== null ? getCPCBScaleCategory(aqi) : null;
  const freshness = computeDataFreshness(aqiData);
  const hasMetro = isMetroCity(city);

  const qRaw = (question || '').trim();
  const qLower = qRaw.toLowerCase();
  const prevTopics = history.map((h) => h.text.toLowerCase()).join(' ');
  const combinedQuery = qLower.length < 32 && prevTopics ? `${prevTopics} ${qLower}` : qLower;

  const caveats = [];
  if (aqi === null) {
    caveats.push('Current station AQI is unavailable right now');
  } else if (aqiData?.isDemoData) {
    caveats.push(
      `Showing simulated fallback baseline (${aqiData.fallbackReason || 'live station feed unavailable'}), not a live sensor reading`
    );
  } else if (freshness.isStale) {
    caveats.push(`Last station update was over 3 hours ago (${freshness.summary})`);
  }
  if (pm25 !== null && aqiData?.pm25Estimated) {
    caveats.push(`PM2.5 (${pm25} µg/m³) is estimated from AQI`);
  }
  const caveatLine = caveats.length > 0 ? `\n• **Data note:** ${caveats.join('; ')}.` : '';

  const stationGrounding =
    aqi !== null
      ? `Current reading for **${city}** (${aqiData.stationName || 'CPCB station'}): **AQI ${aqi} (${cpcbCategory})**${pm25 !== null ? `, PM2.5 ${pm25} µg/m³` : ''}${pm10 !== null ? `, PM10 ${pm10} µg/m³` : ''} (${freshness.summary}).`
      : `Live AQI and pollutant values for **${city}** are currently not reported (${freshness.summary}).`;

  // 1. Off-topic handling (allow single short follow-up like "why?" if history is air-related)
  const isTopicRelated =
    AIR_QUALITY_TOPIC_RE.test(qLower) ||
    (qLower.length < 25 && AIR_QUALITY_TOPIC_RE.test(prevTopics));
  if (!isTopicRelated && qLower.length > 0) {
    return `I'm VayuCare Copilot, focused on air quality, pollutant readings, and respiratory safety.\n\n• ${stationGrounding}${caveatLine}\n• Ask me about outdoor safety, kids/seniors, home ventilation, masks, or current pollutant levels in ${city}.`;
  }

  // 2. Missing telemetry guard
  if (aqi === null) {
    return `**Direct Answer:** Live AQI telemetry for **${city}** is currently unavailable, so I cannot cite a verified exposure score.\n\n• Check local CPCB/SAMEER station feeds or refresh telemetry.${caveatLine}\n• As a general precaution near heavy traffic or haze, choose enclosed transit and keep indoor ventilation filtered if possible.`;
  }

  // 3. Forecast / future AQI questions — distinguish current readings vs missing forecasts
  if (
    /\b(forecast|tomorrow|next week|predict|later|tonight|will it|improve|worse)\b/.test(qLower)
  ) {
    const patternNote =
      aqi > 100
        ? 'As a general urban diurnal pattern (not a forecast), midday solar warming (12–4 PM) typically disperses particulate pollution better than early morning or evening traffic hours.'
        : 'Conditions are currently favorable; keep checking synced station readings before strenuous outdoor sessions.';
    return `**Direct Answer:** VayuCare tracks current station telemetry only and does **not** provide numerical AQI or weather forecasts for tomorrow.\n\n• ${stationGrounding}${caveatLine}\n• ${patternNote}`;
  }

  // 4. Current readings / pollutants / source / timestamp query
  if (
    /\b(pollutant|pm2\.?5|pm10|no2|o3|ozone|co\b|so2|source|timestamp|updated|reading|current aqi|station)\b/.test(
      qLower
    )
  ) {
    const gases = [
      `NO2: ${aqiData.no2 !== null ? `${aqiData.no2} µg/m³` : 'Not reported'}`,
      `O3: ${aqiData.o3 !== null ? `${aqiData.o3} µg/m³` : 'Not reported'}`,
      `CO: ${aqiData.co !== null ? `${aqiData.co} mg/m³` : 'Not reported'}`,
      `SO2: ${aqiData.so2 !== null ? `${aqiData.so2} µg/m³` : 'Not reported'}`,
    ].join(' • ');
    return `**Direct Answer:** ${stationGrounding}\n\n• **Particulates:** PM2.5 ${pm25 !== null ? `${pm25} µg/m³` : 'Not reported'}, PM10 ${pm10 !== null ? `${pm10} µg/m³` : 'Not reported'}.\n• **Other Pollutants:** ${gases}.\n• **Source:** ${aqiData.source || 'Not reported'}.${caveatLine}`;
  }

  const isGoodOrSat = aqi <= 100;
  const isPoorPlus = aqi > 200;

  // 5. Kids / outdoor play / running / exercise
  if (
    /\b(kid|kids|child|children|play|school|run|jog|walk|exercise|outdoor|outside)\b/.test(
      combinedQuery
    )
  ) {
    const verdict =
      aqi <= 50
        ? `Yes — air quality in **${city}** is **Good (${aqi})**, so outdoor play and exercise are safe.`
        : aqi <= 100
          ? `Light-to-moderate outdoor activity is generally fine at **Satisfactory AQI (${aqi})**, though sensitive children should pace strenuous exertion.`
          : aqi <= 200
            ? `Keep outdoor sessions brief and away from busy roads at **Moderate AQI (${aqi})**; prefer the midday hours when urban dispersion usually improves.`
            : `Avoid outdoor play and heavy exertion right now at **${cpcbCategory} AQI (${aqi})** — fine particles penetrate deep into lungs.`;
    return `**Direct Answer:** ${verdict}\n\n• ${stationGrounding}${caveatLine}${isPoorPlus ? '\n• Move sports indoors; if children or asthma patients must travel outdoors, use a well-fitted N95 mask.' : ''}`;
  }

  // 6. Ventilation / opening windows / indoor air / purifier
  if (/\b(ventilat|window|door|open|purifier|hepa|indoor|dust)\b/.test(combinedQuery)) {
    const windowAdvice =
      aqi <= 50
        ? `Yes — at **Good AQI (${aqi})**, natural cross-ventilation is safe and beneficial.`
        : aqi <= 100
          ? `At **Satisfactory AQI (${aqi})**, brief natural cross-ventilation away from peak traffic is fine.`
          : aqi <= 200
            ? `At **Moderate AQI (${aqi})**, ventilate briefly (~15–30 min) during calmer midday hours rather than peak morning/evening rush.`
            : `Keep exterior doors and windows closed most of the day at **${cpcbCategory} AQI (${aqi})**; use short midday cross-ventilation only if indoor air feels stuffy.`;
    const homeTip = profile?.hasAirPurifier
      ? 'Run your HEPA purifier on Auto (Boost after cooking).'
      : 'Use wet-mopping and kitchen exhaust fans instead of dry sweeping or indoor incense to limit settled particles.';
    return `**Direct Answer:** ${windowAdvice}\n\n• ${stationGrounding}${caveatLine}\n• ${homeTip}`;
  }

  // 7. Commute / transit / mask / travel
  if (/\b(commute|travel|bike|cycle|car|metro|bus|auto|transit|mask|n95)\b/.test(combinedQuery)) {
    const maskAdvice = isGoodOrSat
      ? `An N95 mask isn't needed for healthy commuters at AQI ${aqi}${profile?.hasRespiratoryIssues ? ', though keeping one handy near dusty roads helps asthma sensitivities' : ''}.`
      : isPoorPlus
        ? `Wear a tightly fitted N95 mask for open transit or walking at **${cpcbCategory} AQI (${aqi})**.`
        : `At **Moderate AQI (${aqi})**, an N95 mask is helpful on open two-wheelers, cycles, or congested corridors.`;
    const transitAdvice = hasMetro
      ? 'Sealed Metro rail or closed AC cabin recirculation reduces roadside exhaust inhalation.'
      : 'Enclosed AC city/electric buses or carpools with recirculation on beat open roadside traffic draft.';
    return `**Direct Answer:** ${maskAdvice}\n\n• ${stationGrounding}${caveatLine}\n• **Transit note:** ${transitAdvice}`;
  }

  // 8. Seniors / asthma / COPD / symptoms
  if (/\b(senior|elder|asthma|copd|breath|heart|vulnerab|cough|wheez)\b/.test(combinedQuery)) {
    const care = isGoodOrSat
      ? `Air quality is **${cpcbCategory} (${aqi})**, posing minimal risk for most residents; keep rescue inhalers accessible as routine practice.`
      : `At **${cpcbCategory} AQI (${aqi})**, seniors and respiratory patients should skip peak traffic hours outdoors, monitor breathing symptoms, and keep prescribed inhalers close.`;
    return `**Direct Answer:** ${care}\n\n• ${stationGrounding}${caveatLine}\n• ${profile?.hasAirPurifier ? 'Keep bedroom HEPA filtration running cleanly.' : 'Keep roadside windows shut during heavy traffic hours and damp-mop dust.'}`;
  }

  // 9. General AQI question fallback
  const summaryAction =
    aqi <= 50
      ? 'Conditions are safe for normal outdoor activities and natural home ventilation.'
      : aqi <= 100
        ? 'Outdoor activities are generally safe; unusually sensitive individuals should avoid heavy roadside exertion.'
        : aqi <= 200
          ? 'Limit prolonged outdoor exertion near heavy traffic and prefer ventilated indoor or midday errands.'
          : 'Avoid strenuous outdoor activity, keep windows mostly shut, and wear a fitted N95 outdoors.';

  return `**Direct Answer:** ${stationGrounding} ${summaryAction}${caveatLine}`;
}

module.exports = {
  ensureTwoSentencesGuidance,
  buildReasoningSteps,
  buildSuggestedFollowUps,
  getDynamicGuidance,
  getDynamicChatReply,
};
