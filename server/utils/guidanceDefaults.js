// @ts-check
const { getCPCBScaleCategory, enforceParticulatePhysics, isMetroCity } = require('./cpcb');

/**
 * Maps numeric CPCB IND-AQI to structured alert level enum.
 * @param {number} aqi
 * @returns {'good' | 'satisfactory' | 'moderate' | 'poor' | 'veryPoor' | 'severe'}
 */
function mapAqiToAlertLevel(aqi) {
  if (aqi <= 50) return 'good';
  if (aqi <= 100) return 'satisfactory';
  if (aqi <= 200) return 'moderate';
  if (aqi <= 300) return 'poor';
  if (aqi <= 400) return 'veryPoor';
  return 'severe';
}

/**
 * Selects transit-aware deterministic commute advice based on Metro availability.
 * @param {string} commuteMode
 * @param {string} city
 * @param {number} aqi
 * @param {boolean} hasMetro
 * @returns {string}
 */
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

/**
 * Generates full structured 3-tab CPCB fallback guidance when Gemini is unavailable.
 * @param {Record<string, any>} profile
 * @param {Record<string, any>} aqiData
 * @param {string} [note]
 * @returns {{ status: string, source: string, data: Record<string, any> }}
 */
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
  const commuteAdvice = buildCommuteFallback(profile?.commuteMode, city, aqi, hasMetro);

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
            profile?.commuteMode === 'Two-Wheeler' || profile?.commuteMode === 'Auto/Open Transit'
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
            profile?.hasKids
              ? 'Keep children indoors; schedule creative play or reading instead of park visits'
              : 'Limit outdoor evening workouts',
            profile?.hasAirPurifier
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
        purifierAdvice: profile?.hasAirPurifier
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
            ? `Switch ${profile?.commuteMode || 'daily'} commute to Metro or shared electric bus`
            : `Switch ${profile?.commuteMode || 'daily'} commute to AC electric city bus or carpool with recirculation`,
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
        children: profile?.hasKids
          ? 'Children breathe more air per kg of body weight (+25% lung exposure factor). Keep play indoors during peak hours and ensure school commute masks fit snugly.'
          : null,
        seniors: profile?.hasSenior
          ? 'Senior citizens with cardiovascular conditions should take prescribed inhalers/medications proactively and avoid morning balcony walks.'
          : null,
        respiratory: profile?.hasRespiratoryIssues
          ? `Asthma/COPD alert: Current PM2.5 level of ${pm25} μg/m³ can trigger airway hyper-reactivity. Keep emergency bronchodilators within arm's reach.`
          : null,
      },
    },
  };
}

module.exports = {
  mapAqiToAlertLevel,
  buildCommuteFallback,
  getDynamicGuidance,
};
