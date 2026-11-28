// @ts-check
const { getCPCBScaleCategory, enforceParticulatePhysics, isMetroCity } = require('./cpcb');

function isShortOrStub(val) {
  return typeof val !== 'string' || val.trim().length < 25;
}

/**
 * Enforces that every guidance card returns two concise, actionable sentences
 * rather than single-word stubs.
 */
function ensureTwoSentencesGuidance(parsed, profile, aqiData) {
  if (!parsed || typeof parsed !== 'object') return parsed;
  const city = aqiData?.city || 'your area';
  const aqi = Number.isFinite(aqiData?.aqi) ? aqiData.aqi : 120;
  const isSevere = aqi > 200;

  if (!parsed.indoorAQ) parsed.indoorAQ = {};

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

  if (!parsed.routinePlanner) parsed.routinePlanner = {};
  const periodFallbacks = {
    morning: `Ground-level thermal inversion traps peak morning vehicular emissions close to street level in ${city}. Avoid outdoor cardio or balcony walks, and ensure an N95 mask is worn for any necessary morning transit.`,
    afternoon: `Midday solar warming expands the atmospheric boundary layer, resulting in the day's lowest particulate concentration in ${city}. This 12:00 PM – 4:00 PM window is your safest opportunity to batch outdoor errands, brief walks, or room ventilation.`,
    evening: `Sunset cool-down collapses the atmospheric mixing layer while evening commuter traffic surges across ${city}. Keep home windows shut tight, stay indoors, and run bedroom air filtration ahead of bedtime.`,
  };

  for (const period of ['morning', 'afternoon', 'evening']) {
    if (
      parsed.routinePlanner[period] &&
      isShortOrStub(parsed.routinePlanner[period].recommendation)
    ) {
      parsed.routinePlanner[period].recommendation = periodFallbacks[period];
    }
  }

  if (isShortOrStub(parsed.routinePlanner.commuteAdvice)) {
    parsed.routinePlanner.commuteAdvice = `For your daily commute via ${profile.commuteMode || 'road transit'} in ${city}, keep vehicle windows up and set cabin air conditioning to 100% recirculation mode. If using two-wheelers, auto-rickshaws, or walking, a tightly sealed N95 particulate respirator is essential to prevent deep lung deposition.`;
  }

  if (isShortOrStub(parsed.routinePlanner.errandBundling)) {
    parsed.routinePlanner.errandBundling =
      'Batch all grocery purchases, pharmacy visits, and outdoor tasks into a single 35-minute errand run between 1:00 PM and 3:30 PM. Grouping errands during this midday trough substantially lowers cumulative PM2.5 airway exposure compared to fragmented trips.';
  }

  return parsed;
}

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

function mapAqiToAlertLevel(aqi) {
  if (aqi <= 50) return 'good';
  if (aqi <= 100) return 'satisfactory';
  if (aqi <= 200) return 'moderate';
  if (aqi <= 300) return 'poor';
  if (aqi <= 400) return 'veryPoor';
  return 'severe';
}

function buildCommuteFallback(commuteMode, city, aqi, hasMetro) {
  if (commuteMode === 'Two-Wheeler' || commuteMode === 'Auto/Open Transit') {
    return hasMetro
      ? `Riding open transport/two-wheeler in ${city} at AQI ${aqi} places you directly in street-level exhaust plumes. Switching to sealed Metro transit or carpooling with AC recirculation significantly cuts personal exposure.`
      : `Riding open transport in ${city} at AQI ${aqi} exposes you directly to roadside exhaust. Opt for an enclosed AC electric/city bus or carpool with cabin air recirculation on.`;
  }
  if (commuteMode === 'Metro' || commuteMode === 'Metro/Public Transit') {
    return hasMetro
      ? `Public transit in ${city} via Metro reduces exposure compared to open road transit today. Wear an N95 mask on outdoor platforms.`
      : `In ${city}, opt for enclosed AC city/electric buses with air filtration rather than open autos or two-wheelers.`;
  }
  if (commuteMode === 'Cycle') {
    return `Strenuous cycling in ${city} at AQI ${aqi} sharply elevates your breathing rate and particulate inhalation. Postpone long cycling routes until air clears.`;
  }
  if (commuteMode === 'Work From Home') {
    return 'Working from home eliminates roadside transit exposure completely today. Maintain clean indoor air.';
  }
  return 'For car commutes, keep windows closed and maintain cabin air on recirculation mode to meaningfully reduce ambient particulate intake.';
}

function getDynamicGuidance(profile, aqiData, note = '') {
  const city = aqiData?.city || profile?.city || 'Your City';
  const rawAqi = Number(aqiData?.aqi);
  const aqi = Number.isFinite(rawAqi) ? rawAqi : 120;
  const rawPm25 = aqiData?.pm25 != null ? Number(aqiData.pm25) : null;
  const rawPm10 = aqiData?.pm10 != null ? Number(aqiData.pm10) : null;
  const { pm25, pm10 } = enforceParticulatePhysics(aqi, rawPm25, rawPm10);
  const whoRatio = Math.max(1, pm25 / 15).toFixed(1);
  const hasMetro = isMetroCity(city);

  const alertLevel = mapAqiToAlertLevel(aqi);
  const cpcbCategory = getCPCBScaleCategory(aqi);
  const isSevere = aqi > 200;
  const commuteAdvice = buildCommuteFallback(profile.commuteMode, city, aqi, hasMetro);

  return {
    status: 'ok',
    source: note || 'Local Telemetry Rules • Grounded in CPCB Data',
    data: {
      summary: {
        alertLevel,
        headline: `${city} Air Quality is currently ${cpcbCategory} (${aqi} AQI)`,
        mainRisk: `PM2.5 is at ${pm25} μg/m³ (${whoRatio}× WHO 24h safe threshold). PM10 is ${pm10} μg/m³. ${
          isSevere
            ? 'High risk of acute lung irritation and smog-induced inflammation.'
            : 'Moderate particulate level; sensitive family members should take precautions.'
        }`,
      },
      routinePlanner: {
        morning: {
          timeWindow: '6:00 AM – 9:00 AM',
          recommendation: isSevere
            ? 'Dense morning thermal inversion traps pollutants. Cancel all outdoor running or cycling.'
            : 'Morning air has moderate particulate concentration. Light outdoor walking is acceptable.',
          actions: [
            isSevere
              ? 'Replace morning outdoor walk with indoor stretching or yoga'
              : 'Perform morning exercises in a well-ventilated area',
            isSevere
              ? 'Wear an N95 mask if stepping out for school drops or essential errands'
              : 'Hydrate with warm water and ginger tea',
            'Keep main balcony doors closed until thermal smog disperses',
          ],
          maskRequired: isSevere,
          outdoorSafe: !isSevere,
        },
        afternoon: {
          timeWindow: '12:00 PM – 4:00 PM',
          recommendation:
            'Solar heating elevates boundary layer. This is the safest window for essential outdoor movement.',
          actions: [
            'Batch all groceries, deliveries, and outdoor errands into this midday window',
            profile.commuteMode === 'Two-Wheeler' || profile.commuteMode === 'Auto/Open Transit'
              ? 'Wear tight-fitting N95 mask while riding to prevent fine particulate inhalation'
              : 'Keep vehicle cabin air recirculation ON',
            'Brief 15-minute cross-ventilation is optimal during this window if outdoor AQI is under 150',
          ],
          maskRequired: aqi > 100,
          outdoorSafe: aqi <= 150,
        },
        evening: {
          timeWindow: '5:00 PM – 9:00 PM',
          recommendation:
            'Rush hour traffic emissions combine with cooling evening air, causing ground-level PM2.5 to spike.',
          actions: [
            profile.hasKids
              ? 'Keep children indoors; schedule creative play or reading instead of park visits'
              : 'Limit outdoor evening workouts',
            profile.hasAirPurifier
              ? 'Turn air purifier to High/Boost mode at sunset'
              : 'Wet mop living spaces to trap settling dust particles',
            'Ensure kitchen exhaust is running during dinner preparation',
          ],
          maskRequired: isSevere,
          outdoorSafe: false,
        },
        commuteAdvice,
        errandBundling:
          'Combine grocery shopping and pharmacy runs into a single 30-minute block between 1:00 PM and 3:30 PM to minimize cumulative airway exposure.',
      },
      indoorAQ: {
        windowStrategy: isSevere
          ? 'Closed firmly throughout the day. Only open for 10 minutes between 1:30 PM – 2:30 PM if indoor air feels stale.'
          : 'Can be opened for 30–45 minutes around 1:00 PM – 3:00 PM when atmospheric mixing height is at its peak.',
        purifierAdvice: profile.hasAirPurifier
          ? 'Run your HEPA purifier continuously on Auto in bedrooms. Increase to Turbo speed during cooking and after dusk.'
          : 'No purifier equipped: Wet mop floors twice daily with a damp microfiber cloth to prevent particulate re-suspension.',
        zeroCostTips: [
          'Wet-mop hard floors twice daily to bind settled PM2.5 rather than dry sweeping which aerosolizes dust',
          'Place damp towels rolled at the base of exterior doors facing main roads to block incoming draft',
          'Avoid agarbatti (incense) and dhoop indoors today, which release high concentrations of fine soot and benzene',
        ],
        kitchenTips: [
          'Always turn on the kitchen chimney or exhaust fan 1 minute before lighting the gas stove',
          'Use lids on frying pans to trap oil droplets and volatile organic compounds',
          'Cross-ventilate the kitchen toward the utility balcony rather than into living areas',
        ],
        plantSuggestions: [
          'Snake Plant / Sansevieria (Botanical greenery & humidity comfort; note: mechanical HEPA filtration handles PM2.5)',
          'Areca Palm (Gentle indoor humidity support alongside damp-mopping for particulate control)',
          'Spider Plant (Low-maintenance indoor foliage to complement active ventilation hygiene)',
        ],
      },
      sustainableAlternatives: [
        {
          action: hasMetro
            ? `Switch ${profile.commuteMode} commute to Metro or shared electric bus`
            : `Switch ${profile.commuteMode} commute to AC electric city bus or carpool with recirculation`,
          category: 'transport',
          healthImpact:
            'Substantially lowers personal PM2.5 inhalation compared to open roadside transit during peak rush hour',
          envImpact:
            'Helps curb vehicle tailpipe CO2 and NOx emissions across shared urban corridors',
          difficulty: 'easy',
          urgency: 'today',
        },
        {
          action: 'Shift outdoor cardio into 30-minute indoor bodyweight or yoga routine',
          category: 'lifestyle',
          healthImpact: `Avoids deep exercise-induced inhalation of ambient PM2.5 (${pm25} μg/m³) into lower airways`,
          envImpact: 'Zero-emission lifestyle adaptation that reduces peak-hour road congestion',
          difficulty: 'easy',
          urgency: 'today',
        },
        {
          action: 'Seal door and window perimeter gaps with weather-stripping foam',
          category: 'indoor',
          healthImpact:
            'Significantly curbs overnight infiltration of outdoor smog into sleeping areas',
          envImpact:
            'Improves home thermal insulation and lowers auxiliary room heating energy demand',
          difficulty: 'medium',
          urgency: 'this-week',
        },
      ],
      vulnerableGroupAlerts: {
        children: profile.hasKids
          ? 'Children breathe more air per kg of body weight (+25% lung exposure factor). Keep play indoors during peak hours and ensure school commute masks fit snugly.'
          : null,
        seniors: profile.hasSenior
          ? 'Senior citizens with cardiovascular conditions should take prescribed inhalers/medications proactively and avoid morning balcony walks.'
          : null,
        respiratory: profile.hasRespiratoryIssues
          ? `Asthma/COPD alert: Current PM2.5 level of ${pm25} μg/m³ can trigger airway hyper-reactivity. Keep emergency bronchodilators within arm's reach.`
          : null,
      },
    },
  };
}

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
