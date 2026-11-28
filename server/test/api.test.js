const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const app = require('../index');
const {
  getCPCBScaleCategory,
  aqiToCPCBPM25,
  enforceParticulatePhysics,
  isMetroCity,
  BoundedTTLCache,
} = require('../utils/cpcb');
const { getDynamicAdvisory } = require('../utils/advisories');
const {
  redactSensitiveText,
  isValidToken,
  isIndianStation,
  filterAndRankIndianStations,
  sanitizeQuery,
  formatStationData,
} = require('../utils/waqiHelpers');
const { isLikelyValidKey, cleanAndParseJSON } = require('../utils/geminiClient');
const { sanitizeProfile, sanitizeHistory } = require('../utils/geminiPrompts');
const { ensureTwoSentencesGuidance } = require('../utils/geminiFallbacks');

describe('Server CPCB Utilities & Cache', () => {
  test('BoundedTTLCache stores, refreshes LRU order, evicts oldest, and expires by TTL', async () => {
    const cache = new BoundedTTLCache(2, 60);
    cache.set('a', 1);
    cache.set('b', 2);
    assert.equal(cache.get('a'), 1); // refreshes 'a'
    cache.set('c', 3); // should evict 'b'
    assert.equal(cache.get('b'), undefined);
    assert.equal(cache.get('a'), 1);
    assert.equal(cache.get('c'), 3);

    await new Promise((r) => setTimeout(r, 80));
    assert.equal(cache.get('a'), undefined);
  });

  test('enforceParticulatePhysics enforces PM10 > PM2.5 and valid CPCB PM2.5', () => {
    const res = enforceParticulatePhysics(168, null, null);
    assert.equal(res.pm25, aqiToCPCBPM25(168));
    assert.ok(res.pm10 > res.pm25);
    assert.equal(getCPCBScaleCategory(168), 'Moderate');
    assert.equal(getCPCBScaleCategory(NaN), 'Moderate');
    assert.equal(isMetroCity('Delhi'), true);
    assert.equal(isMetroCity('Kota'), false);
  });

  test('getDynamicAdvisory formats English and Hindi bulletins for all audiences', () => {
    const aqi = { city: 'Delhi', aqi: 240, pm25: 102, stationName: 'Anand Vihar' };
    for (const audience of ['rwa', 'family', 'school']) {
      const en = getDynamicAdvisory({}, aqi, audience, 'en');
      const hi = getDynamicAdvisory({}, aqi, audience, 'hi');
      assert.ok(en.includes('Delhi') && en.includes('240'));
      assert.ok(hi.includes('Delhi') && hi.includes('240'));
    }
  });

  test('waqiHelpers validates Indian stations, sanitizes queries, and formats station telemetry', () => {
    assert.equal(sanitizeQuery('Delhi <script>'), 'Delhi script');
    assert.equal(isIndianStation('Anand Vihar, Delhi', 'india/delhi/anand-vihar', 'IN'), true);
    assert.equal(isIndianStation('Tokyo', 'japan/tokyo', 'JP'), false);

    const formatted = formatStationData(
      { aqi: 185, idx: 8182, city: { name: 'Pusa, Delhi, India' }, iaqi: { pm25: { v: 95 } } },
      'Delhi'
    );
    assert.equal(formatted.aqi, 185);
    assert.equal(formatted.stationUid, 8182);
    assert.ok(formatted.pm10 > formatted.pm25);
  });

  test('geminiClient and geminiPrompts validate keys, parse fenced JSON, and sanitize inputs', () => {
    assert.equal(isLikelyValidKey('your_api_key_here_123456'), false);
    assert.equal(isLikelyValidKey('AIzaSyB9xProdTokenValue1234567890'), true);
    assert.deepEqual(cleanAndParseJSON('```json\n{"ok":true}\n```'), { ok: true });

    const prof = sanitizeProfile({ city: '<b>Pune</b>', commuteMode: 'InvalidMode', hasKids: 1 });
    assert.equal(prof.city, 'bPune/b');
    assert.equal(prof.commuteMode, 'Car with AC');
    assert.equal(
      sanitizeHistory([
        { role: 'system', text: 'skip' },
        { role: 'user', text: 'hi' },
      ]).length,
      1
    );
  });

  test('redactSensitiveText, isValidToken, filterAndRankIndianStations, and guidance schema hardening', () => {
    assert.equal(
      redactSensitiveText('Failed GET https://api.waqi.info/search/?token=secret123&keyword=delhi'),
      'Failed GET https://api.waqi.info/search/?token=[REDACTED]&keyword=delhi'
    );
    assert.equal(
      redactSensitiveText('Error with AIzaSyAbCdEf1234567890'),
      'Error with [REDACTED_KEY]'
    );
    assert.equal(isValidToken('   '), false);
    assert.equal(isValidToken('your_waqi_token_here'), false);
    assert.equal(isValidToken('waqi_real_token_12345'), true);

    const ranked = filterAndRankIndianStations(
      [
        {
          uid: 1,
          aqi: '-',
          time: { stime: '2026-11-28 10:00' },
          station: { name: 'Tokyo, Japan', url: 'japan/tokyo', country: 'JP' },
        },
        {
          uid: 2,
          aqi: 'N/A',
          time: { stime: '2026-11-28 11:00' },
          station: { name: 'Anand Vihar, Delhi', url: 'india/delhi/anand-vihar', country: 'IN' },
        },
        {
          uid: 3,
          aqi: '195',
          time: { stime: '2026-11-28 12:00' },
          station: { name: 'RK Puram, Delhi', url: 'india/delhi/rk-puram', country: 'IN' },
        },
      ],
      'delhi',
      'Delhi'
    );
    assert.equal(ranked.length, 2);
    assert.equal(ranked[0].uid, 3);

    // Partial/malformed Gemini guidance JSON must be safely backfilled without runtime holes
    const repaired = ensureTwoSentencesGuidance(
      { summary: {}, indoorAQ: { windowStrategy: 'open' }, sustainableAlternatives: [] },
      { city: 'Kota', hasKids: true, commuteMode: 'Cycle', hasAirPurifier: false },
      { city: 'Kota', aqi: 230, pm25: 99, pm10: 150 }
    );
    assert.ok(repaired.summary.headline.includes('Kota'));
    assert.ok(repaired.indoorAQ.windowStrategy.length > 25);
    assert.ok(
      Array.isArray(repaired.indoorAQ.zeroCostTips) && repaired.indoorAQ.zeroCostTips.length > 0
    );
    assert.ok(Array.isArray(repaired.routinePlanner.morning.actions));
    assert.ok(repaired.sustainableAlternatives.length > 0);
    assert.ok(repaired.vulnerableGroupAlerts.children);
    assert.equal(repaired.vulnerableGroupAlerts.seniors, null);
  });
});

describe('VayuCare API Server Test Suite', () => {
  let server;
  let baseUrl;
  let origWaqi;
  let origGemini;

  before(async () => {
    origWaqi = process.env.WAQI_API_TOKEN;
    origGemini = process.env.GEMINI_API_KEY;
    // Use deterministic offline/fallback mode during automated API contract tests
    delete process.env.WAQI_API_TOKEN;
    delete process.env.GEMINI_API_KEY;

    await new Promise((resolve) => {
      server = app.listen(0, () => {
        const port = server.address().port;
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  after(async () => {
    if (origWaqi !== undefined) process.env.WAQI_API_TOKEN = origWaqi;
    if (origGemini !== undefined) process.env.GEMINI_API_KEY = origGemini;
    await new Promise((resolve) => server.close(resolve));
  });

  test('GET /api/health responds with status ok and security headers', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(res.headers.get('x-frame-options'), 'DENY');
    assert.ok(res.headers.get('referrer-policy'));
    const body = await res.json();
    assert.equal(body.status, 'ok');
    assert.ok(body.timestamp);
  });

  test('GET /api/aqi/city returns structured CPCB air telemetry', async () => {
    const res = await fetch(`${baseUrl}/api/aqi/city?city=Delhi`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.city, 'Delhi');
    assert.equal(typeof body.aqi, 'number');
    assert.equal(typeof body.pm25, 'number');
    assert.equal(typeof body.pm10, 'number');
    assert.ok(body.pm10 > body.pm25, 'Physical constraint: PM10 > PM2.5');
    assert.ok(body.aqiCategory);
  });

  test('GET /api/aqi/search returns station array and empty for short queries', async () => {
    const shortRes = await fetch(`${baseUrl}/api/aqi/search?q=d`);
    assert.equal(shortRes.status, 200);
    const shortBody = await shortRes.json();
    assert.deepEqual(shortBody.data, []);

    const res = await fetch(`${baseUrl}/api/aqi/search?q=delhi`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.ok(Array.isArray(body.data));
    assert.ok(body.data.length > 0);
  });

  test('GET /api/aqi/station validates numeric UID and returns fallback for valid UID', async () => {
    const badRes = await fetch(`${baseUrl}/api/aqi/station?uid=../etc`);
    assert.equal(badRes.status, 400);

    const okRes = await fetch(`${baseUrl}/api/aqi/station?uid=8182`);
    assert.equal(okRes.status, 200);
    const body = await okRes.json();
    assert.ok(body.stationName.includes('8182'));
  });

  test('GET /api/aqi/geo validates coordinate bounds and returns telemetry for valid coords', async () => {
    const badRes = await fetch(`${baseUrl}/api/aqi/geo?lat=190&lng=77`);
    assert.equal(badRes.status, 400);

    const nanRes = await fetch(`${baseUrl}/api/aqi/geo?lat=abc&lng=77`);
    assert.equal(nanRes.status, 400);

    const okRes = await fetch(`${baseUrl}/api/aqi/geo?lat=28.61&lng=77.20`);
    assert.equal(okRes.status, 200);
    const body = await okRes.json();
    assert.equal(typeof body.aqi, 'number');
  });

  test('POST /api/gemini/guidance returns full structured 3-tab guidance including low AQI=0', async () => {
    const res = await fetch(`${baseUrl}/api/gemini/guidance`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        profile: { city: 'Kota', hasKids: true, commuteMode: 'Cycle', hasAirPurifier: false },
        aqiData: { city: 'Kota', aqi: 0, pm25: 10, pm10: 20 },
      }),
    });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, 'ok');
    assert.equal(body.data.summary.alertLevel, 'good');
    assert.ok(body.data.routinePlanner.morning.recommendation);
    assert.ok(body.data.indoorAQ.windowStrategy);
    assert.ok(Array.isArray(body.data.sustainableAlternatives));
    assert.ok(body.data.vulnerableGroupAlerts.children);
    assert.equal(body.data.vulnerableGroupAlerts.seniors, null);
  });

  test('POST /api/gemini/chat returns grounded reply, reasoningSteps, and supports multi-turn history', async () => {
    const res = await fetch(`${baseUrl}/api/gemini/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        question: 'What about evening hours?',
        history: [
          { role: 'user', text: 'Can kids play outside today?' },
          { role: 'assistant', text: 'Limit outdoor play for kids to midday.' },
        ],
        profile: { city: 'Delhi', hasKids: true, commuteMode: 'Metro', hasAirPurifier: true },
        aqiData: { city: 'Delhi', aqi: 240, pm25: 102, pm10: 158 },
      }),
    });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, 'ok');
    assert.ok(body.reply.includes('Delhi'));
    assert.match(body.reply.toLowerCase(), /child|kid/);
    assert.ok(Array.isArray(body.reasoningSteps) && body.reasoningSteps.length > 0);
    assert.ok(Array.isArray(body.suggestedFollowUps) && body.suggestedFollowUps.length === 3);
  });

  test('POST /api/gemini/advisory returns Hindi & English community bulletins', async () => {
    const res = await fetch(`${baseUrl}/api/gemini/advisory`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        profile: { city: 'Mumbai' },
        aqiData: { city: 'Mumbai', aqi: 135, pm25: 71, stationName: 'BKC' },
        audience: 'school',
        language: 'hi',
      }),
    });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, 'ok');
    assert.ok(body.advisory.includes('Mumbai'));
    assert.ok(body.advisory.includes('विद्यालय'));
  });

  test('POST malformed JSON returns 400 Invalid JSON request body', async () => {
    const res = await fetch(`${baseUrl}/api/gemini/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{invalid-json',
    });
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.equal(body.error, 'Invalid JSON request body');
  });

  test('GET /api/unknown returns 404 not found error', async () => {
    const res = await fetch(`${baseUrl}/api/nonexistent-endpoint`);
    assert.equal(res.status, 404);
    const body = await res.json();
    assert.equal(body.error, 'Not found');
  });
});
