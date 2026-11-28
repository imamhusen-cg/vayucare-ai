// @ts-check
const crypto = require('crypto');
const express = require('express');
/** @type {import('express-rate-limit').rateLimit} */
const rateLimit = /** @type {unknown} */ (require('express-rate-limit'));
const { BoundedTTLCache } = require('../utils/cpcb');
const { getDynamicAdvisory } = require('../utils/advisories');
const {
  isLikelyValidKey,
  callGemini,
  cleanAndParseJSON,
  isValidCopilotReply,
} = require('../utils/geminiClient');
const { redactSensitiveText } = require('../utils/waqiHelpers');
const {
  sanitizeString,
  sanitizeProfile,
  sanitizeAQIData,
  sanitizeHistory,
  buildGuidancePrompt,
  buildChatPayload,
  buildAdvisoryPrompt,
} = require('../utils/geminiPrompts');
const {
  ensureTwoSentencesGuidance,
  buildReasoningSteps,
  buildSuggestedFollowUps,
  getDynamicGuidance,
  getDynamicChatReply,
} = require('../utils/geminiFallbacks');

const router = express.Router();

// Dedicated tighter rate limiter for GenAI endpoints to protect Gemini quota
const geminiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many AI requests, please wait a minute before retrying.' },
});
router.use(geminiLimiter);

// Short-TTL caches for identical live Gemini responses (guidance, advisories, and Copilot chat)
const geminiCache = new BoundedTTLCache(80, 5 * 60 * 1000);
const chatCache = new BoundedTTLCache(120, 2 * 60 * 1000);

/**
 * Builds a deterministic hash key for Copilot cache hits across identical telemetry & turns.
 * @param {string} question
 * @param {Record<string, any>} profile
 * @param {Record<string, any>} aqiData
 * @param {Array<{ role: string, text: string }>} history
 * @returns {string}
 */
function buildChatCacheKey(question, profile, aqiData, history) {
  const fingerprint = JSON.stringify({
    q: question.toLowerCase().replace(/\s+/g, ' ').trim(),
    h: history,
    p: profile,
    a: {
      city: aqiData.city,
      station: aqiData.stationName,
      aqi: aqiData.aqi,
      pm25: aqiData.pm25,
      pm10: aqiData.pm10,
      status: aqiData.status,
      demo: aqiData.isDemoData,
    },
  });
  return `chat:${crypto.createHash('sha256').update(fingerprint).digest('hex').slice(0, 24)}`;
}

// POST /api/gemini/guidance — Full 3-tab structured guidance
router.post('/guidance', async (req, res) => {
  const apiKey = process.env.GEMINI_API_KEY;
  const profile = sanitizeProfile(req.body?.profile);
  const aqiData = sanitizeAQIData(req.body?.aqiData);

  if (!isLikelyValidKey(apiKey)) {
    return res.json(
      getDynamicGuidance(profile, aqiData, 'Local Telemetry Rules • Grounded in CPCB Data')
    );
  }

  const cacheKey = `guidance:${JSON.stringify({ profile, city: aqiData.city, aqi: aqiData.aqi, pm25: aqiData.pm25 })}`;
  const cached = geminiCache.get(cacheKey);
  if (cached) return res.json(cached);

  const prompt = buildGuidancePrompt(profile, aqiData);

  try {
    const { response, model } = await callGemini(
      apiKey,
      [{ parts: [{ text: prompt }] }],
      {
        temperature: 0.4,
        topP: 0.95,
        maxOutputTokens: 4096,
        responseMimeType: 'application/json',
      },
      18000
    );

    const text = response.data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) throw new Error('Empty Gemini response');

    let parsed = cleanAndParseJSON(text);
    parsed = ensureTwoSentencesGuidance(parsed, profile, aqiData);
    const payload = { status: 'ok', data: parsed, source: `Google Gemini (${model})` };
    geminiCache.set(cacheKey, payload);
    res.json(payload);
  } catch (err) {
    console.warn('Gemini guidance fallback triggered:', redactSensitiveText(err?.message));
    res.json(getDynamicGuidance(profile, aqiData, 'Local Telemetry Rules • Grounded in CPCB Data'));
  }
});

// POST /api/gemini/chat — Multi-turn copilot chat with grounded telemetry & fast TTL caching
router.post('/chat', async (req, res) => {
  const question = sanitizeString(req.body?.question || '', 500);
  if (!question) {
    return res.status(400).json({ error: 'Question is required' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  const profile = sanitizeProfile(req.body?.profile);
  const aqiData = sanitizeAQIData(req.body?.aqiData);
  const history = sanitizeHistory(req.body?.history);

  const reasoningSteps = buildReasoningSteps(profile, aqiData);
  const suggestedFollowUps = buildSuggestedFollowUps(aqiData, profile);

  if (!isLikelyValidKey(apiKey)) {
    return res.json({
      status: 'ok',
      reply: getDynamicChatReply(question, profile, aqiData, history),
      reasoningSteps,
      suggestedFollowUps,
      source: 'Local Telemetry Rules • Grounded in CPCB Data',
    });
  }

  const cacheKey = buildChatCacheKey(question, profile, aqiData, history);
  const cached = chatCache.get(cacheKey);
  if (cached) return res.json(cached);

  const { systemInstruction, userPrompt } = buildChatPayload(question, profile, aqiData, history);

  try {
    const { response, model } = await callGemini(
      apiKey,
      [{ parts: [{ text: userPrompt }] }],
      { temperature: 0.25, topP: 0.9, maxOutputTokens: 380 },
      10000,
      { systemInstruction }
    );

    const text = (response.data.candidates?.[0]?.content?.parts?.[0]?.text || '').trim();
    if (!isValidCopilotReply(text)) {
      return res.json({
        status: 'ok',
        reply: getDynamicChatReply(question, profile, aqiData, history),
        reasoningSteps,
        suggestedFollowUps,
        source: 'Local Telemetry Rules • Grounded in CPCB Data',
      });
    }

    const payload = {
      status: 'ok',
      reply: text,
      reasoningSteps,
      suggestedFollowUps,
      source: `Google Gemini (${model})`,
    };
    chatCache.set(cacheKey, payload);
    res.json(payload);
  } catch (err) {
    console.warn('Gemini chat fallback triggered:', redactSensitiveText(err?.message));
    res.json({
      status: 'ok',
      reply: getDynamicChatReply(question, profile, aqiData, history),
      reasoningSteps,
      suggestedFollowUps,
      source: 'Local Telemetry Rules • Grounded in CPCB Data',
    });
  }
});

// POST /api/gemini/advisory — Community WhatsApp bulletin
router.post('/advisory', async (req, res) => {
  const apiKey = process.env.GEMINI_API_KEY;
  const profile = sanitizeProfile(req.body?.profile);
  const aqiData = sanitizeAQIData(req.body?.aqiData);
  const rawAudience = sanitizeString(
    req.body?.audience || req.body?.profile?.targetAudience || 'rwa',
    20
  );
  /** @type {'rwa' | 'family' | 'school'} */
  const audience = rawAudience === 'family' || rawAudience === 'school' ? rawAudience : 'rwa';
  const language = req.body?.language === 'hi' ? 'hi' : 'en';

  if (!isLikelyValidKey(apiKey)) {
    return res.json({
      status: 'ok',
      advisory: getDynamicAdvisory(profile, aqiData, audience, language),
      source: 'Local Telemetry Rules • Grounded in CPCB Data',
    });
  }

  const cacheKey = `advisory:${aqiData.city}:${aqiData.aqi}:${audience}:${language}`;
  const cached = geminiCache.get(cacheKey);
  if (cached) return res.json(cached);

  const prompt = buildAdvisoryPrompt(aqiData, audience, language);

  try {
    const { response, model } = await callGemini(
      apiKey,
      [{ parts: [{ text: prompt }] }],
      {
        temperature: 0.35,
        maxOutputTokens: 800,
        responseMimeType: 'application/json',
      },
      15000
    );

    const text = response.data.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const parsed = cleanAndParseJSON(text);
    const advisory =
      typeof parsed?.advisory === 'string' && parsed.advisory.trim()
        ? parsed.advisory.trim()
        : getDynamicAdvisory(profile, aqiData, audience, language);
    const payload = {
      status: 'ok',
      advisory,
      source: `Google Gemini (${model})`,
    };
    geminiCache.set(cacheKey, payload);
    res.json(payload);
  } catch (err) {
    console.warn('Gemini advisory fallback triggered:', redactSensitiveText(err?.message));
    res.json({
      status: 'ok',
      advisory: getDynamicAdvisory(profile, aqiData, audience, language),
      source: 'Local Telemetry Rules • Grounded in CPCB Data',
    });
  }
});

module.exports = router;
