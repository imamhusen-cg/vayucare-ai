// @ts-check
const { getCPCBScaleCategory, enforceParticulatePhysics } = require('./cpcb');

const FOREIGN_SLUGS = [
  'japan/',
  'malaysia/',
  'thailand/',
  'china/',
  'usa/',
  'uk/',
  'vietnam/',
  'indonesia/',
  'philippines/',
  'taiwan/',
  'korea/',
  'australia/',
  'canada/',
  'singapore/',
  'nepal/',
  'pakistan/',
  'bangladesh/',
  'sri-lanka/',
];

const FOREIGN_NAMES = [
  'japan',
  'malaysia',
  'thailand',
  'kanagawa',
  'kelantan',
  'prefecture',
  'hiratsuka',
  'china',
  'taiwan',
  'bangkok',
  'tokyo',
  'kuala lumpur',
  'vietnam',
  'jakarta',
  'manila',
  'singapore',
];

/**
 * Redacts potential API keys or query tokens before logging upstream errors.
 * @param {unknown} input
 * @returns {string}
 */
function redactSensitiveText(input) {
  if (!input) return 'Unknown error';
  return String(input)
    .replace(/([?&]token=)[^&\s]+/gi, '$1[REDACTED]')
    .replace(/AIza[0-9A-Za-z\-_]{12,}/g, '[REDACTED_KEY]');
}

/**
 * Sanitizes city/station search strings against injection or excessive length.
 * @param {unknown} str
 * @returns {string}
 */
function sanitizeQuery(str) {
  if (!str || typeof str !== 'string') return '';
  return str
    .replace(/[^a-zA-Z0-9\s,\-_]/g, '')
    .trim()
    .slice(0, 80);
}

/**
 * Validates that a configured WAQI token is non-empty and not a documentation placeholder.
 * @param {string | undefined} token
 * @returns {boolean}
 */
function isValidToken(token) {
  if (!token || typeof token !== 'string') return false;
  const trimmed = token.trim().slice(0, 128);
  if (trimmed.length < 10) return false;
  return !/your.{0,20}(token|key)|placeholder|dummy|sample/i.test(trimmed);
}

/**
 * Determines whether a WAQI monitoring station belongs to India.
 * @param {string | undefined} stationName
 * @param {string | undefined} stationUrl
 * @param {string | undefined} country
 * @returns {boolean}
 */
function isIndianStation(stationName, stationUrl, country) {
  const name = (stationName || '').toLowerCase();
  const url = (stationUrl || '').toLowerCase();
  const c = (country || '').toUpperCase();

  if (FOREIGN_SLUGS.some((slug) => url.startsWith(slug))) return false;
  if (FOREIGN_NAMES.some((term) => name.includes(term))) return false;

  if (c === 'IN') return true;
  if (url.startsWith('india/') || url.includes('/india/')) return true;
  if (name.endsWith(', india') || name.includes(', india') || name.includes(' india')) return true;

  return false;
}

/**
 * Filters raw WAQI search hits to unique Indian stations matching `queryLower`,
 * ranked by valid AQI presence and latest timestamp.
 * @param {unknown[]} rawList
 * @param {string} queryLower
 * @param {string} [fallbackCity]
 * @param {number} [limit]
 * @returns {Array<{ uid: number, name: string, aqi: number | string, time: string, city: string, url?: string }>}
 */
function filterAndRankIndianStations(rawList, queryLower, fallbackCity = '', limit = 15) {
  if (!Array.isArray(rawList)) return [];
  /** @type {Array<{ uid: number, name: string, aqi: number | string, time: string, city: string, url?: string }>} */
  const unique = [];
  const seenUids = new Set();

  for (const item of rawList) {
    const s =
      /** @type {{ uid?: number, aqi?: number | string, time?: { stime?: string }, station?: { name?: string, url?: string, country?: string } }} */ (
        item
      );
    if (!s || !s.uid || seenUids.has(s.uid) || !s.station?.name) continue;
    seenUids.add(s.uid);

    const nameLower = s.station.name.toLowerCase();
    const urlLower = (s.station.url || '').toLowerCase();
    if (!isIndianStation(s.station.name, s.station.url, s.station.country)) continue;
    if (queryLower && !nameLower.includes(queryLower) && !urlLower.includes(queryLower)) continue;

    const aqiNum = Number(s.aqi);
    unique.push({
      uid: s.uid,
      name: s.station.name,
      aqi: s.aqi === '-' || Number.isNaN(aqiNum) ? s.aqi || 'N/A' : aqiNum,
      time: s.time?.stime || '',
      city:
        s.station.name.split(',')[1]?.trim() ||
        s.station.name.split(',')[0]?.trim() ||
        fallbackCity,
      url: s.station?.url,
    });
  }

  unique.sort((a, b) => {
    const aValid = a.aqi !== 'N/A' && a.aqi !== '-' && !Number.isNaN(Number(a.aqi));
    const bValid = b.aqi !== 'N/A' && b.aqi !== '-' && !Number.isNaN(Number(b.aqi));
    if (aValid !== bValid) return aValid ? -1 : 1;
    return (b.time || '').localeCompare(a.time || '');
  });

  return unique.slice(0, limit);
}

const INDIAN_STATES = new Set([
  'andhra pradesh',
  'arunachal pradesh',
  'assam',
  'bihar',
  'chhattisgarh',
  'goa',
  'gujarat',
  'haryana',
  'himachal pradesh',
  'jharkhand',
  'karnataka',
  'kerala',
  'madhya pradesh',
  'maharashtra',
  'manipur',
  'meghalaya',
  'mizoram',
  'nagaland',
  'odisha',
  'orissa',
  'punjab',
  'rajasthan',
  'sikkim',
  'tamil nadu',
  'telangana',
  'tripura',
  'uttar pradesh',
  'uttarakhand',
  'west bengal',
  'jammu and kashmir',
  'ladakh',
  'puducherry',
  'chandigarh',
  'india',
]);

/**
 * Computes great-circle distance in km between two WGS84 coordinates.
 * @param {number} lat1
 * @param {number} lng1
 * @param {number} lat2
 * @param {number} lng2
 * @returns {number}
 */
function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
}

/**
 * Extracts city name from multi-part Indian WAQI station strings like "BTM, Bengaluru, Karnataka, India".
 * @param {string} stationName
 * @param {string} defaultCity
 * @returns {string}
 */
function extractCityFromStationName(stationName, defaultCity = 'Unknown') {
  const parts = String(stationName || '')
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  for (let i = parts.length - 1; i >= 0; i--) {
    if (!INDIAN_STATES.has(parts[i].toLowerCase())) {
      return parts[i];
    }
  }
  return parts[0] || defaultCity;
}

/**
 * Formats a raw WAQI feed object into VayuCare's normalized telemetry contract.
 * @param {Record<string, any>} data
 * @param {string} [defaultCity]
 * @param {{ userLat?: number, userLng?: number, resolvedCity?: string }} [geoContext]
 * @returns {Record<string, unknown>}
 */
function formatStationData(data, defaultCity = 'Unknown', geoContext = {}) {
  const aqi = typeof data.aqi === 'number' ? data.aqi : Number(data.aqi) || 0;
  const iaqi = data.iaqi || {};
  const getPol = (/** @type {string} */ key) => iaqi[key]?.v ?? null;

  const { pm25, pm10, pm25Estimated, pm10Estimated } = enforceParticulatePhysics(
    aqi,
    getPol('pm25'),
    getPol('pm10')
  );

  let cityName = geoContext.resolvedCity || defaultCity;
  let stationName = defaultCity;

  if (data.city) {
    if (typeof data.city === 'object') {
      stationName = data.city.name || defaultCity;
      if (!geoContext.resolvedCity) {
        cityName = extractCityFromStationName(stationName, defaultCity);
      }
    } else {
      stationName = data.city;
      if (!geoContext.resolvedCity) {
        cityName = data.city;
      }
    }
  }

  let stationDistanceKm;
  const stationGeo = Array.isArray(data.city?.geo) ? data.city.geo : null;
  if (
    typeof geoContext.userLat === 'number' &&
    typeof geoContext.userLng === 'number' &&
    stationGeo &&
    stationGeo.length >= 2 &&
    Number.isFinite(Number(stationGeo[0])) &&
    Number.isFinite(Number(stationGeo[1]))
  ) {
    stationDistanceKm = haversineKm(
      geoContext.userLat,
      geoContext.userLng,
      Number(stationGeo[0]),
      Number(stationGeo[1])
    );
  }

  const stationTime = data.time?.iso || data.time?.s || new Date().toISOString();

  return {
    status: 'live',
    city: cityName,
    aqi,
    pm25,
    pm10,
    pm25Estimated,
    pm10Estimated,
    stationUid: typeof data.idx === 'number' ? data.idx : undefined,
    ...(typeof stationDistanceKm === 'number' ? { stationDistanceKm } : {}),
    no2: getPol('no2'),
    o3: getPol('o3'),
    co: getPol('co'),
    so2: getPol('so2'),
    dominentPol: data.dominentpol || 'pm25',
    stationName,
    stationRecordedAt: stationTime,
    lastUpdated: stationTime,
    feedSyncedAt: new Date().toISOString(),
    source: 'CPCB / State Pollution Control Board (India)',
    aqiCategory: getCPCBScaleCategory(aqi),
    isDemoData: false,
  };
}

/**
 * Builds deterministic CPCB baseline telemetry when live WAQI feeds are unavailable.
 * @param {string} city
 * @param {string | null} [reason]
 * @returns {Record<string, unknown>}
 */
function getDemoFallbackData(city, reason = null) {
  const aqi = 168;
  const { pm25, pm10 } = enforceParticulatePhysics(aqi, null, null);
  const now = new Date().toISOString();
  return {
    status: 'fallback',
    city,
    aqi,
    pm25,
    pm10,
    pm25Estimated: true,
    pm10Estimated: true,
    no2: 45,
    o3: 21,
    co: 1.1,
    so2: 14,
    dominentPol: 'pm25',
    stationName: `${city}, India (CPCB Regional Sensor)`,
    stationRecordedAt: now,
    lastUpdated: now,
    feedSyncedAt: now,
    source: reason ? `Fallback Mode (${reason})` : 'CPCB India Baseline',
    aqiCategory: getCPCBScaleCategory(aqi),
    isDemoData: true,
    fallbackReason: reason,
  };
}

module.exports = {
  redactSensitiveText,
  sanitizeQuery,
  isValidToken,
  isIndianStation,
  filterAndRankIndianStations,
  haversineKm,
  extractCityFromStationName,
  formatStationData,
  getDemoFallbackData,
};
