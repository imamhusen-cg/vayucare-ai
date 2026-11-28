// @ts-check
const express = require('express');
/** @type {import('axios').AxiosStatic} */
const axios = /** @type {never} */ (require('axios'));
const { BoundedTTLCache } = require('../utils/cpcb');
const {
  sanitizeQuery,
  isValidToken,
  isIndianStation,
  formatStationData,
  getDemoFallbackData,
} = require('../utils/waqiHelpers');

const router = express.Router();

const waqiClient = axios.create({
  baseURL: 'https://api.waqi.info',
  timeout: 8000,
});

// Cache live WAQI station & search responses for 3 minutes (CPCB updates hourly)
const aqiCache = new BoundedTTLCache(120, 3 * 60 * 1000);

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

  const cacheKey = `geo:${lat.toFixed(2)},${lng.toFixed(2)}`;
  const cached = aqiCache.get(cacheKey);
  if (cached) return res.json(cached);

  try {
    const response = await waqiClient.get(`/feed/geo:${lat};${lng}/`, { params: { token } });
    if (response.data?.status !== 'ok' || !response.data?.data) {
      throw new Error(response.data?.data || 'Failed to locate nearest air station');
    }

    const payload = formatStationData(response.data.data);
    aqiCache.set(cacheKey, payload);
    res.json(payload);
  } catch (err) {
    console.error('WAQI geo fetch error:', err.message);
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
    const unique = [];
    const seenUids = new Set();

    for (const s of rawList) {
      if (!s || !s.uid || seenUids.has(s.uid) || !s.station?.name) continue;
      seenUids.add(s.uid);

      const nameLower = s.station.name.toLowerCase();
      const urlLower = (s.station.url || '').toLowerCase();
      if (!isIndianStation(s.station.name, s.station.url, s.station.country)) continue;
      if (!nameLower.includes(queryLower) && !urlLower.includes(queryLower)) continue;

      const aqiNum = Number(s.aqi);
      unique.push({
        uid: s.uid,
        name: s.station.name,
        aqi: Number.isNaN(aqiNum) ? s.aqi || 'N/A' : aqiNum,
        time: s.time?.stime || '',
        city: s.station.name.split(',')[1]?.trim() || s.station.name.split(',')[0]?.trim() || q,
        url: s.station?.url,
      });
    }

    unique.sort((a, b) => {
      const aValid = a.aqi !== 'N/A' && !Number.isNaN(Number(a.aqi));
      const bValid = b.aqi !== 'N/A' && !Number.isNaN(Number(b.aqi));
      if (aValid !== bValid) return aValid ? -1 : 1;
      return (b.time || '').localeCompare(a.time || '');
    });

    const payload = { status: 'ok', data: unique.slice(0, 15) };
    aqiCache.set(cacheKey, payload);
    res.json(payload);
  } catch (err) {
    console.error('WAQI Indian search error:', err.message);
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
    console.error('WAQI station fetch error:', err.message);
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
    const searchRes = await waqiClient.get('/search/', { params: { keyword: city, token } });
    const rawList = searchRes.data?.data || [];
    const cityMatchedStations = rawList.filter((s) => {
      if (!s || !s.station) return false;
      const name = (s.station.name || '').toLowerCase();
      const url = (s.station.url || '').toLowerCase();
      return (
        isIndianStation(s.station.name, s.station.url, s.station.country) &&
        (name.includes(cityLower) || url.includes(cityLower))
      );
    });

    cityMatchedStations.sort((a, b) => {
      const aValid = a.aqi !== '-' && !Number.isNaN(Number(a.aqi));
      const bValid = b.aqi !== '-' && !Number.isNaN(Number(b.aqi));
      if (aValid !== bValid) return aValid ? -1 : 1;
      return (b.time?.stime || '').localeCompare(a.time?.stime || '');
    });

    const candidate = cityMatchedStations[0];
    if (candidate) {
      const feedRes = await waqiClient.get(`/feed/@${candidate.uid}/`, { params: { token } });
      if (feedRes.data?.status === 'ok') {
        const payload = formatStationData(feedRes.data.data, city);
        aqiCache.set(cacheKey, payload);
        return res.json(payload);
      }
    }

    const directRes = await waqiClient
      .get(`/feed/india/${encodeURIComponent(cityLower)}/`, { params: { token }, timeout: 5000 })
      .catch(() => null);

    if (directRes?.data?.status === 'ok') {
      const payload = formatStationData(directRes.data.data, city);
      aqiCache.set(cacheKey, payload);
      return res.json(payload);
    }

    throw new Error(`No active CPCB Indian monitoring station currently available for ${city}`);
  } catch (err) {
    console.error('AQI Indian fetch error for %s: %s', city, err.message);
    res.json(getDemoFallbackData(city, 'Live station feed temporarily unavailable'));
  }
});

module.exports = router;
