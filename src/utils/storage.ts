import type { AQIData, ChatMessage, GuidanceResponse, UserProfile } from '../types';

export type ThemeMode = 'dark' | 'light';

const STORAGE_KEY = 'vayucare_profile';
const AQI_CACHE_PREFIX = 'vayucare_aqi_cache_v1:';
const STATION_CACHE_PREFIX = 'vayucare_station_cache_v1:';
const GUIDANCE_CACHE_PREFIX = 'vayucare_guidance_cache_v1:';
const CHAT_STORAGE_KEY = 'vayucare_chat_v1';
const THEME_STORAGE_KEY = 'vayucare_theme';

/**
 * Loads persisted theme preference ('dark' | 'light'), defaulting to 'dark'.
 */
export function loadSavedTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    return saved === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

/**
 * Persists theme preference into localStorage safely.
 */
export function persistTheme(theme: ThemeMode): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

function buildGuidanceCacheKey(city: string, profile: UserProfile): string {
  return `${GUIDANCE_CACHE_PREFIX}${city.trim().toLowerCase()}:${profile.commuteMode}:${
    profile.hasKids ? 1 : 0
  }${profile.hasSenior ? 1 : 0}${profile.hasRespiratoryIssues ? 1 : 0}${
    profile.hasAirPurifier ? 1 : 0
  }`;
}

/**
 * Reads cached structured guidance for the city & household flags (20 min TTL) for zero-flash loads.
 */
export function loadCachedGuidance(
  city: string,
  profile: UserProfile
): (GuidanceResponse & { cachedAqi?: number; cachedAtMs?: number }) | null {
  try {
    const raw = localStorage.getItem(buildGuidanceCacheKey(city, profile));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GuidanceResponse & {
      cachedAqi?: number;
      cachedAtMs?: number;
    };
    if (!parsed?.data?.routinePlanner) return null;
    if (typeof parsed.cachedAtMs === 'number' && Date.now() - parsed.cachedAtMs > 20 * 60 * 1000) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Saves structured guidance into localStorage for instant SWR reloads and city switching.
 */
export function saveCachedGuidance(
  city: string,
  profile: UserProfile,
  guidance: GuidanceResponse,
  aqi?: number
): void {
  try {
    localStorage.setItem(
      buildGuidanceCacheKey(city, profile),
      JSON.stringify({ ...guidance, cachedAqi: aqi, cachedAtMs: Date.now() })
    );
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

export const defaultProfile: UserProfile = {
  city: 'Delhi',
  hasKids: false,
  hasSenior: false,
  hasRespiratoryIssues: false,
  commuteMode: 'Car',
  hasAirPurifier: false,
};

/**
 * Loads saved user preferences from browser localStorage, falling back to `defaultProfile`.
 */
export function loadSavedProfile(): UserProfile {
  let urlCity: string | null = null;
  try {
    if (typeof window !== 'undefined' && window.location?.search) {
      const rawCity = new URLSearchParams(window.location.search).get('city');
      if (rawCity && rawCity.trim().length >= 2 && rawCity.trim().length <= 50) {
        urlCity = rawCity.trim().replace(/[^a-zA-Z0-9\s-]/g, '');
      }
    }
  } catch {
    urlCity = null;
  }

  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return urlCity ? { ...defaultProfile, city: urlCity } : defaultProfile;
    const parsed = JSON.parse(saved);
    if (!parsed || typeof parsed !== 'object') {
      return urlCity ? { ...defaultProfile, city: urlCity } : defaultProfile;
    }
    return {
      city:
        urlCity ||
        (typeof parsed.city === 'string' && parsed.city.trim() ? parsed.city : defaultProfile.city),
      hasKids: Boolean(parsed.hasKids),
      hasSenior: Boolean(parsed.hasSenior),
      hasRespiratoryIssues: Boolean(parsed.hasRespiratoryIssues),
      commuteMode:
        typeof parsed.commuteMode === 'string' && parsed.commuteMode
          ? parsed.commuteMode
          : defaultProfile.commuteMode,
      hasAirPurifier: Boolean(parsed.hasAirPurifier),
      hasMask: typeof parsed.hasMask === 'boolean' ? parsed.hasMask : undefined,
    };
  } catch {
    return defaultProfile;
  }
}

/**
 * Persists the user's household profile into localStorage safely.
 */
export function persistProfile(profile: UserProfile): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

/**
 * Reads the last-known city AQI snapshot from localStorage for instant SWR rendering.
 */
export function loadCachedAQI(city: string): AQIData | null {
  try {
    const raw = localStorage.getItem(`${AQI_CACHE_PREFIX}${city.trim().toLowerCase()}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AQIData;
    if (!parsed || typeof parsed.aqi !== 'number') return null;
    return {
      ...parsed,
      cachedAt: parsed.cachedAt || parsed.feedSyncedAt || parsed.lastUpdated,
    };
  } catch {
    return null;
  }
}

/**
 * Saves the latest city AQI telemetry into localStorage for subsequent instant loads.
 */
export function saveCachedAQI(city: string, data: AQIData): void {
  try {
    const toStore: AQIData = { ...data, cachedAt: undefined };
    localStorage.setItem(
      `${AQI_CACHE_PREFIX}${city.trim().toLowerCase()}`,
      JSON.stringify(toStore)
    );
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

/**
 * Reads cached station telemetry by numeric station UID for 0ms station selection.
 */
export function loadCachedStation(uid: number): AQIData | null {
  try {
    const raw = localStorage.getItem(`${STATION_CACHE_PREFIX}${uid}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AQIData;
    if (!parsed || typeof parsed.aqi !== 'number') return null;
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Saves station telemetry by numeric station UID into localStorage.
 */
export function saveCachedStation(uid: number, data: AQIData): void {
  try {
    localStorage.setItem(`${STATION_CACHE_PREFIX}${uid}`, JSON.stringify(data));
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

/**
 * Restores persisted Copilot conversation turns (capped at 20 messages).
 */
export function loadSavedChat(): ChatMessage[] {
  try {
    const raw = localStorage.getItem(CHAT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.slice(-20).map((m) => ({
      id: String(m.id || ''),
      role: m.role === 'user' ? 'user' : 'assistant',
      text: String(m.text || ''),
      timestamp: m.timestamp ? new Date(m.timestamp) : new Date(),
      followUps: Array.isArray(m.followUps) ? m.followUps.slice(0, 3) : undefined,
      source: typeof m.source === 'string' ? m.source : undefined,
      cityContext: typeof m.cityContext === 'string' ? m.cityContext : undefined,
    }));
  } catch {
    return [];
  }
}

/**
 * Persists Copilot conversation turns (capped at 20 messages).
 */
export function persistChat(messages: ChatMessage[]): void {
  try {
    localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(messages.slice(-20)));
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}
