// @ts-check
const https = require('https');
const express = require('express');
/** @type {import('axios').AxiosStatic} */
const axios = /** @type {never} */ (require('axios'));
const { BoundedTTLCache } = require('../utils/cpcb');
const {
  redactSensitiveText,
  sanitizeQuery,
  isValidToken,
  isIndianStation,
  filterAndRankIndianStations,
  formatStationData,
  getDemoFallbackData,
} = require('../utils/waqiHelpers');

const router = express.Router();

const waqiAgent = new https.Agent({ keepAlive: true, maxSockets: 20 });

const waqiClient = axios.create({
  baseURL: 'https://api.waqi.info',
  timeout: 5500,
  httpsAgent: waqiAgent,
});

// Cache live WAQI station & search responses for 5 minutes (CPCB updates hourly)
const aqiCache = new BoundedTTLCache(120, 5 * 60 * 1000);
// Cache reverse-geocoded coordinates for 24 hours (coordinates don't change cities)
const geoCache = new BoundedTTLCache(300, 24 * 60 * 60 * 1000);

/**
 * Resolves the user's true city/town from GPS coordinates using multi-source geocoding
 * so nearby metro sensors don't overwrite local city names (e.g., Noida vs Delhi, Navi Mumbai vs Thane).
 * @param {number} lat
 * @param {number} lng
 * @returns {Promise<string | undefined>}
 */
async function reverseGeocodeCity(lat, lng) {
  const cacheKey = `rev:${lat.toFixed(2)},${lng.toFixed(2)}`;
  const cached = geoCache.get(cacheKey);
  if (cached) return cached;

  // Query BigDataCloud and OpenStreetMap Nominatim in parallel for maximum resilience and accuracy
  const bdcPromise = axios
    .get('https://api.bigdatacloud.net/data/reverse-geocode-client', {
      params: { latitude: lat, longitude: lng, localityLanguage: 'en' },
      timeout: 2200,
      httpsAgent: waqiAgent,
    })
    .then((res) => {
      const d = res.data;
      if (!d || typeof d !== 'object') return null;
      // In India, BDC locality is often the specific town/suburb (e.g. Noida, Navi Mumbai, Whitefield)
      // while city might be the district/tehsil (e.g. Dadri, Thane).
      const loc = typeof d.locality === 'string' && d.locality.trim() ? d.locality.trim() : '';
      const city = typeof d.city === 'string' && d.city.trim() ? d.city.trim() : '';
      const state =
        typeof d.principalSubdivision === 'string'
          ? d.principalSubdivision.trim().toLowerCase()
          : '';

      if (loc && loc.toLowerCase() !== state) return sanitizeQuery(loc);
      if (city && city.toLowerCase() !== state) return sanitizeQuery(city);
      return sanitizeQuery(city || loc);
    })
    .catch(() => null);

  const nominatimPromise = axios
    .get('https://nominatim.openstreetmap.org/reverse', {
      params: { format: 'json', lat, lon: lng, zoom: 14, addressdetails: 1 },
      headers: { 'User-Agent': 'VayuCare-AI/1.0 (https://vayucare-ai.vercel.app)' },
      timeout: 2200,
      httpsAgent: waqiAgent,
    })
    .then((res) => {
      const addr = res.data?.address;
      if (!addr || typeof addr !== 'object') return null;
      const resolved =
        addr.city ||
        addr.town ||
        addr.suburb ||
        addr.city_district ||
        addr.municipality ||
        addr.county;
      return typeof resolved === 'string' && resolved.trim() ? sanitizeQuery(resolved) : null;
    })
    .catch(() => null);

  try {
    const results = await Promise.allSettled([nominatimPromise, bdcPromise]);
    const nomResult = results[0].status === 'fulfilled' ? results[0].value : null;
    const bdcResult = results[1].status === 'fulfilled' ? results[1].value : null;

    const finalCity = nomResult || bdcResult;
    if (finalCity) {
      geoCache.set(cacheKey, finalCity);
      return finalCity;
    }
  } catch {
    // Fall back to WAQI station city extraction
  }
  return undefined;
}

// GET /api/aqi/geo?lat=:lat&lng=:lng — Fetch nearest monitoring station by GPS coordinates
router.get('/geo', async (req, res) => {
  const lat = parseFloat(String(req.query.lat || ''));
  const lng = parseFloat(String(req.query.lng || ''));
  const token = process.env.WAQI_API_TOKEN;

  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    return res
      .status(400)
      .json({ error: 'Valid latitude (-90..90) and longitude (-180..180) are required' });
  }

  if (!isValidToken(token)) {
    return res.json(getDemoFallbackData('Current Location'));
  }

  const cacheKey = `geo:${lat.toFixed(3)},${lng.toFixed(3)}`;
  const cached = aqiCache.get(cacheKey);
  if (cached) return res.json(cached);

  try {
    // Run WAQI geo feed and coordinate reverse-geocode in parallel for lowest round-trip latency
    const [geoFeedSettled, userCitySettled] = await Promise.allSettled([
      waqiClient.get(`/feed/geo:${lat};${lng}/`, { params: { token } }),
      reverseGeocodeCity(lat, lng),
    ]);

    if (geoFeedSettled.status !== 'fulfilled') {
      throw geoFeedSettled.reason;
    }

    const response = geoFeedSettled.value;
    if (response.data?.status !== 'ok' || !response.data?.data) {
      throw new Error(response.data?.data || 'Failed to locate nearest air station');
    }

    const stationData = response.data.data;
    const resolvedCity = userCitySettled.status === 'fulfilled' ? userCitySettled.value : undefined;

    const payload = formatStationData(stationData, resolvedCity || 'Current Location', {
      userLat: lat,
      userLng: lng,
      resolvedCity,
    });
    aqiCache.set(cacheKey, payload);
    res.json(payload);
  } catch (err) {
    console.error('WAQI geo fetch error:', redactSensitiveText(err?.message));
    res.json(getDemoFallbackData('Current Location', 'Live station feed temporarily unavailable'));
  }
});

// GET /api/aqi/search?q=:query — Searches strictly Indian stations matching the query
router.get('/search', async (req, res) => {
  const q = sanitizeQuery(req.query.q);
  const token = process.env.WAQI_API_TOKEN;

  if (!q || q.length < 2) {
    return res.json({ status: 'ok', data: [] });
  }

  if (!isValidToken(token)) {
    const sampleResults = [
      { uid: 8182, name: `${q} Central, India`, aqi: 125, time: new Date().toISOString(), city: q },
    ];
    return res.json({ status: 'demo', data: sampleResults });
  }

  const queryLower = q.toLowerCase();
  const cacheKey = `search:${queryLower}`;
  const cached = aqiCache.get(cacheKey);
  if (cached) return res.json(cached);

  try {
    const response = await waqiClient.get('/search/', { params: { keyword: q, token } });
    const rawList = response.data?.data || [];
    const ranked = filterAndRankIndianStations(rawList, queryLower, q, 15);

    const payload = { status: 'ok', data: ranked };
    aqiCache.set(cacheKey, payload);
    res.json(payload);
  } catch (err) {
    console.error('WAQI Indian search error:', redactSensitiveText(err?.message));
    res.json({
      status: 'error',
      data: [],
      message: 'Unable to search Indian air stations right now',
    });
  }
});

// GET /api/aqi/station?uid=:uid — Fetch exact station by UID with Indian verification
router.get('/station', async (req, res) => {
  const rawUid = typeof req.query.uid === 'string' ? req.query.uid.trim() : '';
  const token = process.env.WAQI_API_TOKEN;

  if (!/^\d+$/.test(rawUid)) {
    return res.status(400).json({ error: 'Valid numeric station UID is required' });
  }

  if (!isValidToken(token)) {
    return res.json(getDemoFallbackData(`Station #${rawUid}`));
  }

  const cacheKey = `station:${rawUid}`;
  const cached = aqiCache.get(cacheKey);
  if (cached) return res.json(cached);

  try {
    const response = await waqiClient.get(`/feed/@${rawUid}/`, { params: { token } });
    if (response.data?.status !== 'ok') {
      throw new Error(response.data?.data || 'Station feed error');
    }

    const data = response.data.data;
    const stName = typeof data.city === 'object' ? data.city?.name : data.city;
    const stUrl = typeof data.city === 'object' ? data.city?.url : '';
    if (!isIndianStation(stName, stUrl, 'IN')) {
      throw new Error('Selected station is not located in India');
    }

    const payload = formatStationData(data);
    aqiCache.set(cacheKey, payload);
    res.json(payload);
  } catch (err) {
    console.error('WAQI station fetch error:', redactSensitiveText(err?.message));
    res.json(
      getDemoFallbackData(`Station #${rawUid}`, 'Live station feed temporarily unavailable')
    );
  }
});

// GET /api/aqi/city?city=:city — Searches strictly for stations belonging to that specific city
router.get('/city', async (req, res) => {
  const city = sanitizeQuery(req.query.city) || 'Delhi';
  const token = process.env.WAQI_API_TOKEN;

  if (!isValidToken(token)) {
    return res.json(getDemoFallbackData(city));
  }

  const cityLower = city.toLowerCase();
  const cacheKey = `city:${cityLower}`;
  const cached = aqiCache.get(cacheKey);
  if (cached) return res.json(cached);

  try {
    // Query Indian search list and direct city endpoint in parallel to cut round-trip latency
    const [searchSettled, directSettled] = await Promise.allSettled([
      waqiClient.get('/search/', { params: { keyword: city, token } }),
      waqiClient.get(`/feed/india/${encodeURIComponent(cityLower)}/`, {
        params: { token },
        timeout: 4500,
      }),
    ]);

    const rawList =
      searchSettled.status === 'fulfilled' ? searchSettled.value.data?.data || [] : [];
    const cityMatchedStations = filterAndRankIndianStations(rawList, cityLower, city, 5);
    const candidate = cityMatchedStations[0];

    if (candidate) {
      try {
        const feedRes = await waqiClient.get(`/feed/@${candidate.uid}/`, {
          params: { token },
          timeout: 4500,
        });
        if (feedRes.data?.status === 'ok') {
          const payload = formatStationData(feedRes.data.data, city);
          aqiCache.set(cacheKey, payload);
          return res.json(payload);
        }
      } catch {
        // Fall through cleanly to already-fetched direct endpoint response
      }
    }

    if (directSettled.status === 'fulfilled' && directSettled.value?.data?.status === 'ok') {
      const payload = formatStationData(directSettled.value.data.data, city);
      aqiCache.set(cacheKey, payload);
      return res.json(payload);
    }

    throw new Error(`No active CPCB Indian monitoring station currently available for ${city}`);
  } catch (err) {
    console.error('AQI Indian fetch error for %s: %s', city, redactSensitiveText(err?.message));
    res.json(getDemoFallbackData(city, 'Live station feed temporarily unavailable'));
  }
});

module.exports = router;
