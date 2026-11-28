import type { AQIData, ChatMessage, UserProfile } from '../types';

const STORAGE_KEY = 'vayucare_profile';
const AQI_CACHE_PREFIX = 'vayucare_aqi_cache_v1:';
const CHAT_STORAGE_KEY = 'vayucare_chat_v1';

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
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return defaultProfile;
    const parsed = JSON.parse(saved);
    if (!parsed || typeof parsed !== 'object') return defaultProfile;
    return {
      city:
        typeof parsed.city === 'string' && parsed.city.trim() ? parsed.city : defaultProfile.city,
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
