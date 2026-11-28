// @ts-check
/** @type {import('axios').AxiosStatic} */
const axios = /** @type {never} */ (require('axios'));
const { redactSensitiveText } = require('./waqiHelpers');

const GEMINI_MODELS = [
  process.env.GEMINI_MODEL,
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-3.5-flash',
  'gemini-flash-latest',
].filter(Boolean);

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
 * Calls Google Gemini API sequentially across configured model fallbacks,
 * enforcing a single capped total latency deadline across all attempts.
 * @param {string} apiKey
 * @param {unknown[]} contents
 * @param {Record<string, unknown>} [generationConfig]
 * @param {number} [maxTotalMs]
 * @returns {Promise<{ response: { data: { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> } }, model: string }>}
 */
async function callGemini(apiKey, contents, generationConfig = {}, maxTotalMs = 18000) {
  let lastErr;
  const deadline = Date.now() + maxTotalMs;

  for (const model of GEMINI_MODELS) {
    const attemptJsonModes = generationConfig.responseMimeType ? [true, false] : [false];
    for (const withJsonMime of attemptJsonModes) {
      const remainingMs = deadline - Date.now();
      if (remainingMs < 1500) {
        throw lastErr || new Error('Gemini overall latency cap exceeded');
      }

      try {
        const cfg = { ...generationConfig };
        if (!withJsonMime) {
          delete cfg.responseMimeType;
        }
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
        const response = await axios.post(
          url,
          { contents, generationConfig: cfg },
          {
            timeout: remainingMs,
            headers: {
              'Content-Type': 'application/json',
              'x-goog-api-key': apiKey,
            },
          }
        );
        return { response, model };
      } catch (err) {
        lastErr = err;
        const status = err.response?.status;
        const errMsg = err.response?.data?.error?.message || err.message;
        console.warn(
          `Gemini model ${model} (jsonMime=${withJsonMime}) failed (${status}): ${redactSensitiveText(errMsg)}`
        );

        if (errMsg && /API_KEY_INVALID|API key not valid|key.*invalid/i.test(errMsg)) {
          throw new Error('Invalid Gemini API key', { cause: err });
        }

        if (status === 400 && withJsonMime) {
          continue;
        }
        break;
      }
    }
  }
  throw lastErr;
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

module.exports = {
  GEMINI_MODELS,
  isLikelyValidKey,
  callGemini,
  cleanAndParseJSON,
};
