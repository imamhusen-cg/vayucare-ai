// @ts-check
const https = require('https');
/** @type {import('axios').AxiosStatic} */
const axios = /** @type {never} */ (require('axios'));
const { redactSensitiveText } = require('./waqiHelpers');

const GEMINI_MODELS = Array.from(
  new Set(
    [
      process.env.GEMINI_MODEL,
      'gemini-3.5-flash-lite',
      'gemini-3.1-flash-lite',
      'gemini-3.5-flash',
      'gemini-flash-latest',
    ].filter(Boolean)
  )
);

// Reuse TLS sockets across sequential Gemini API calls to lower connection latency
const keepAliveAgent = new https.Agent({ keepAlive: true, maxSockets: 20 });

/** @type {Map<string, number>} Tracks temporary per-model cooldown expiry timestamps (ms) */
const modelCooldowns = new Map();

/**
 * Clears cached model cooldown state (primarily useful for deterministic unit testing).
 */
function clearModelCooldowns() {
  modelCooldowns.clear();
}

/**
 * Validates whether the configured Gemini API key looks authentic rather than a placeholder.
 * @param {string | undefined} key
 * @returns {boolean}
 */
function isLikelyValidKey(key) {
  if (!key || typeof key !== 'string') return false;
  const trimmed = key.trim().slice(0, 128);
  if (trimmed.length < 20) return false;
  if (/your.{0,24}key|actualkey|placeholder|dummy|sample/i.test(trimmed)) return false;
  return true;
}

/**
 * Calls Google Gemini API across configured model fallbacks with TLS keep-alive,
 * short cooldown skipping for unhealthy models, optional systemInstruction support,
 * and a capped overall latency deadline.
 * @param {string} apiKey
 * @param {unknown[]} contents
 * @param {Record<string, unknown>} [generationConfig]
 * @param {number} [maxTotalMs]
 * @param {{ systemInstruction?: string }} [options]
 * @returns {Promise<{ response: { data: { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> } }, model: string }>}
 */
async function callGemini(
  apiKey,
  contents,
  generationConfig = {},
  maxTotalMs = 15000,
  options = {}
) {
  let lastErr;
  const deadline = Date.now() + maxTotalMs;
  const now = Date.now();
  const hasSys = Boolean(options.systemInstruction && options.systemInstruction.trim());

  // Prefer models not currently in cooldown; keep cooled models at the tail as last resort
  const activeModels = GEMINI_MODELS.filter((m) => (modelCooldowns.get(m) || 0) <= now);
  const candidateModels = activeModels.length > 0 ? activeModels : GEMINI_MODELS;

  for (const model of candidateModels) {
    const attemptJsonModes = generationConfig.responseMimeType ? [true, false] : [false];
    for (const withJsonMime of attemptJsonModes) {
      let useSystemField = hasSys;
      for (let sysRetry = 0; sysRetry < (hasSys ? 2 : 1); sysRetry++) {
        const remainingMs = deadline - Date.now();
        if (remainingMs < 1500) {
          throw lastErr || new Error('Gemini overall latency cap exceeded');
        }

        try {
          const cfg = { ...generationConfig };
          if (!withJsonMime) {
            delete cfg.responseMimeType;
          }

          /** @type {Record<string, unknown>} */
          const body = { contents, generationConfig: cfg };
          if (useSystemField && options.systemInstruction) {
            body.systemInstruction = { parts: [{ text: options.systemInstruction }] };
          } else if (hasSys && !useSystemField && Array.isArray(contents) && contents.length > 0) {
            const first = /** @type {{ parts?: Array<{ text?: string }> }} */ (contents[0]);
            const firstText = first?.parts?.[0]?.text || '';
            body.contents = [{ parts: [{ text: `${options.systemInstruction}\n\n${firstText}` }] }];
          }

          const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
          const response = await axios.post(url, body, {
            timeout: Math.min(remainingMs, 8000),
            httpsAgent: keepAliveAgent,
            headers: {
              'Content-Type': 'application/json',
              'x-goog-api-key': apiKey,
            },
          });
          modelCooldowns.delete(model);
          return { response, model };
        } catch (err) {
          lastErr = err;
          const status = err.response?.status;
          const errMsg = err.response?.data?.error?.message || err.message;
          console.warn(
            `Gemini model ${model} (jsonMime=${withJsonMime}, sys=${useSystemField}) failed (${status}): ${redactSensitiveText(errMsg)}`
          );

          if (errMsg && /API_KEY_INVALID|API key not valid|key.*invalid/i.test(errMsg)) {
            throw new Error('Invalid Gemini API key', { cause: err });
          }

          // If a model rejects systemInstruction specifically with HTTP 400, inline it once
          if (
            status === 400 &&
            useSystemField &&
            /systemInstruction|system_instruction/i.test(String(errMsg))
          ) {
            useSystemField = false;
            continue;
          }

          if (status === 404) {
            modelCooldowns.set(model, Date.now() + 10 * 60 * 1000);
          } else if (status === 429 || (typeof status === 'number' && status >= 500)) {
            modelCooldowns.set(model, Date.now() + 45 * 1000);
          }

          if (status === 400 && withJsonMime) {
            break;
          }
          break;
        }
      }
      if (!lastErr || lastErr.response?.status !== 400) break;
    }
  }
  throw lastErr || new Error('All Gemini models failed');
}

/**
 * Strips markdown fences and parses JSON payloads returned by Gemini.
 * @param {string} rawText
 * @returns {Record<string, unknown>}
 */
function cleanAndParseJSON(rawText) {
  if (!rawText || typeof rawText !== 'string') throw new Error('Empty text');
  let cleaned = rawText
    .replace(/```json\s*/gi, '')
    .replace(/```\s*$/gi, '')
    .trim();
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace !== -1) {
    cleaned = cleaned.substring(firstBrace, lastBrace + 1);
  }
  return JSON.parse(cleaned);
}

/**
 * Validates that a free-form Copilot reply is non-empty, human-readable text rather than raw error JSON.
 * @param {unknown} text
 * @returns {boolean}
 */
function isValidCopilotReply(text) {
  if (typeof text !== 'string') return false;
  const trimmed = text.trim();
  if (trimmed.length < 12) return false;
  if (/^\{\s*"error"\s*:/.test(trimmed)) return false;
  return true;
}

module.exports = {
  GEMINI_MODELS,
  clearModelCooldowns,
  isLikelyValidKey,
  callGemini,
  cleanAndParseJSON,
  isValidCopilotReply,
};
