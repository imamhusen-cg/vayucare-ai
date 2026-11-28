import { describe, it, expect, beforeEach } from 'vitest';
import {
  defaultProfile,
  loadSavedProfile,
  persistProfile,
  loadCachedAQI,
  saveCachedAQI,
  loadSavedChat,
  persistChat,
} from './storage';
import type { AQIData, ChatMessage } from '../types';

describe('LocalStorage State Persistence Utilities', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('persists and restores user profiles while recovering cleanly from invalid JSON', () => {
    expect(loadSavedProfile()).toEqual(defaultProfile);

    persistProfile({ ...defaultProfile, city: 'Mumbai', hasKids: true, hasMask: true });
    const restored = loadSavedProfile();
    expect(restored.city).toBe('Mumbai');
    expect(restored.hasKids).toBe(true);
    expect(restored.hasMask).toBe(true);

    localStorage.setItem('vayucare_profile', '{broken_json');
    expect(loadSavedProfile()).toEqual(defaultProfile);
  });

  it('stores and retrieves last-known AQI cache per city with cachedAt metadata', () => {
    const sample: AQIData = {
      status: 'live',
      city: 'Delhi',
      aqi: 215,
      pm25: 94,
      pm10: 146,
      no2: 42,
      o3: 19,
      co: 1.0,
      so2: 12,
      dominentPol: 'pm25',
      stationName: 'RK Puram',
      lastUpdated: '2026-11-28T12:00:00.000Z',
      source: 'CPCB',
      aqiCategory: 'Poor',
      isDemoData: false,
    };

    saveCachedAQI('Delhi', sample);
    const cached = loadCachedAQI('delhi');
    expect(cached).not.toBeNull();
    expect(cached?.aqi).toBe(215);
    expect(cached?.cachedAt).toBe('2026-11-28T12:00:00.000Z');
  });

  it('persists chat history capped at 20 messages', () => {
    const msgs: ChatMessage[] = Array.from({ length: 25 }, (_, i) => ({
      id: `m-${i}`,
      role: i % 2 === 0 ? 'user' : 'assistant',
      text: `Message ${i}`,
      timestamp: new Date(),
    }));

    persistChat(msgs);
    const restored = loadSavedChat();
    expect(restored).toHaveLength(20);
    expect(restored[0].text).toBe('Message 5');
  });
});
