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

function sanitizeQuery(str) {
  if (!str || typeof str !== 'string') return '';
  return str
    .replace(/[^a-zA-Z0-9\s,\-_]/g, '')
    .trim()
    .slice(0, 80);
}

function isValidToken(token) {
  return Boolean(token && token !== 'your_waqi_token_here');
}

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

function formatStationData(data, defaultCity = 'Unknown') {
  const aqi = typeof data.aqi === 'number' ? data.aqi : Number(data.aqi) || 0;
  const iaqi = data.iaqi || {};
  const getPol = (key) => iaqi[key]?.v ?? null;

  const { pm25, pm10, pm25Estimated, pm10Estimated } = enforceParticulatePhysics(
    aqi,
    getPol('pm25'),
    getPol('pm10')
  );

  let cityName = defaultCity;
  let stationName = defaultCity;

  if (data.city) {
    if (typeof data.city === 'object') {
      stationName = data.city.name || defaultCity;
      const parts = stationName.split(',');
      if (parts.length > 1) {
        cityName = parts[parts.length - 2]?.trim() || defaultCity;
      }
    } else {
      stationName = data.city;
      cityName = data.city;
    }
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
  sanitizeQuery,
  isValidToken,
  isIndianStation,
  formatStationData,
  getDemoFallbackData,
};
